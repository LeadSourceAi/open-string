import { connection } from "next/server";
import { fetchLocked, parseJsonObject } from "@/lib/http";
import { MAX_TOKEN_BODY } from "@/lib/limits";
import { isPkceVerifier } from "@/lib/spotify/pkce";
import { isAllowedRedirectUri, requestOrigin } from "@/lib/spotify/redirect";
import { isSpotifyClientId } from "@/lib/spotify/tokens";

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const TOKEN_HOSTS = ["accounts.spotify.com"] as const;

export async function POST(request: Request) {
  await connection();
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return Response.json({ error: "The Spotify login details were incomplete." }, { status: 415 });
  }

  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    return Response.json({ error: "The Spotify login details were incomplete." }, { status: 400 });
  }
  if (!rawBody || rawBody.length > MAX_TOKEN_BODY) {
    return Response.json({ error: "The Spotify login details were incomplete." }, { status: 400 });
  }

  const parsed = parseJsonObject(rawBody);
  if (!parsed) {
    return Response.json({ error: "The Spotify login details were incomplete." }, { status: 400 });
  }

  const grant = parsed.grant_type;
  const clientId = typeof parsed.client_id === "string" ? parsed.client_id : "";
  if (!isSpotifyClientId(clientId)) {
    return Response.json({ error: "Enter a Spotify Client ID from the developer dashboard." }, { status: 400 });
  }

  const params = new URLSearchParams();
  params.set("client_id", clientId);

  if (grant === "authorization_code") {
    const code = typeof parsed.code === "string" ? parsed.code : "";
    const verifier = typeof parsed.code_verifier === "string" ? parsed.code_verifier : "";
    const redirect = typeof parsed.redirect_uri === "string" ? parsed.redirect_uri : "";
    if (!tokenish(code, 16, 512) || !isPkceVerifier(verifier) || !isAllowedRedirectUri(redirect, requestOrigin(request))) {
      return Response.json({ error: "The Spotify login details were incomplete." }, { status: 400 });
    }
    params.set("grant_type", "authorization_code");
    params.set("code", code);
    params.set("redirect_uri", redirect);
    params.set("code_verifier", verifier);
  } else if (grant === "refresh_token") {
    const refresh = typeof parsed.refresh_token === "string" ? parsed.refresh_token : "";
    if (!tokenish(refresh, 20, 512)) {
      return Response.json({ error: "Spotify session expired. Connect again." }, { status: 400 });
    }
    params.set("grant_type", "refresh_token");
    params.set("refresh_token", refresh);
  } else {
    return Response.json({ error: "Unsupported Spotify grant." }, { status: 400 });
  }

  try {
    const upstream = await fetchLocked(TOKEN_URL, {
      allowHosts: TOKEN_HOSTS,
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: params,
      followRedirects: false,
    });
    const json = parseJsonObject(upstream.text) ?? {};
    if (!upstream.ok) {
      return Response.json({ error: "Spotify rejected the token request." }, { status: 400 });
    }
    const access = typeof json.access_token === "string" ? json.access_token : "";
    const refresh = typeof json.refresh_token === "string" ? json.refresh_token : undefined;
    const expires = typeof json.expires_in === "number" ? json.expires_in : Number(json.expires_in);
    if (!access) {
      return Response.json({ error: "Spotify did not return a token. Check the Client ID and redirect URI." }, { status: 502 });
    }
    return Response.json(
      {
        access_token: access,
        refresh_token: refresh,
        expires_in: Number.isFinite(expires) ? expires : 3600,
        token_type: "Bearer",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Spotify did not return a token. Check the Client ID and redirect URI." }, { status: 502 });
  }
}

function tokenish(value: string, min: number, max: number): boolean {
  return value.length >= min && value.length <= max && /^[A-Za-z0-9\-._~+/]+=*$/.test(value);
}
