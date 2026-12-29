import { connection } from "next/server";

const TOKEN_URL = "https://accounts.spotify.com/api/token";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json()) as Record<string, unknown>;
  const grant = body.grant_type;
  const clientId = typeof body.client_id === "string" ? body.client_id : "";
  if (!/^[A-Za-z0-9]{16,64}$/.test(clientId)) {
    return Response.json({ error: "Enter a Spotify Client ID from the developer dashboard." }, { status: 400 });
  }

  const params = new URLSearchParams();
  params.set("client_id", clientId);

  if (grant === "authorization_code") {
    const code = typeof body.code === "string" ? body.code : "";
    const verifier = typeof body.code_verifier === "string" ? body.code_verifier : "";
    const redirect = typeof body.redirect_uri === "string" ? body.redirect_uri : "";
    if (!tokenish(code, 16, 512) || !tokenish(verifier, 40, 160) || !safeRedirect(redirect)) {
      return Response.json({ error: "The Spotify login details were incomplete." }, { status: 400 });
    }
    params.set("grant_type", "authorization_code");
    params.set("code", code);
    params.set("redirect_uri", redirect);
    params.set("code_verifier", verifier);
  } else if (grant === "refresh_token") {
    const refresh = typeof body.refresh_token === "string" ? body.refresh_token : "";
    if (!tokenish(refresh, 20, 512)) {
      return Response.json({ error: "Spotify session expired. Connect again." }, { status: 400 });
    }
    params.set("grant_type", "refresh_token");
    params.set("refresh_token", refresh);
  } else {
    return Response.json({ error: "Unsupported Spotify grant." }, { status: 400 });
  }

  const upstream = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  });
  const json = (await upstream.json()) as { error_description?: string; error?: string };
  if (!upstream.ok) {
    return Response.json(
      { error: json.error_description || json.error || "Spotify rejected the token request." },
      { status: upstream.status },
    );
  }
  return Response.json(json);
}

function tokenish(value: string, min: number, max: number): boolean {
  return value.length >= min && value.length <= max && /^[A-Za-z0-9\-._~+/]+=*$/.test(value);
}

function safeRedirect(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (url.protocol === "https:") return true;
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}
