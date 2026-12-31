import { normalizeSpotifyTrackUrl, isSpotifyImageUrl, isSpotifyPlaylistId, isSpotifyTrackId } from "./url";
import { isPkceVerifier, statesMatch } from "./pkce";
import { isSpotifyClientId, parseSpotifyTokens, type SpotifyTokens } from "./tokens";

const TOKEN_KEY = "open-string:spotify-tokens";
const SPOTIFY_EVENT = "open-string-spotify";
export const SPOTIFY_STATUS_KEY = "open-string:spotify-status";
const VERIFIER_KEY = "open-string:pkce-verifier";
const STATE_KEY = "open-string:pkce-state";
const SCOPES = [
  "user-read-currently-playing",
  "user-read-playback-state",
  "user-read-recently-played",
  "playlist-read-private",
  "playlist-read-collaborative",
].join(" ");

export type SpotifyTrack = {
  id: string;
  name: string;
  artist: string;
  image: string;
  url: string;
};

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function readTokens(): SpotifyTokens | null {
  return parseSpotifyTokens(localStorage.getItem(TOKEN_KEY));
}

function writeTokens(tokens: SpotifyTokens) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
  window.dispatchEvent(new Event(SPOTIFY_EVENT));
}

function clearPkce() {
  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
}

export function subscribeSpotify(onChange: () => void) {
  window.addEventListener(SPOTIFY_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SPOTIFY_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function spotifyStatus(): string {
  return sessionStorage.getItem(SPOTIFY_STATUS_KEY) ?? "";
}

export function setSpotifyStatus(message: string) {
  sessionStorage.setItem(SPOTIFY_STATUS_KEY, message.slice(0, 240));
  window.dispatchEvent(new Event(SPOTIFY_EVENT));
}

export function spotifyConnected(): boolean {
  return readTokens() != null;
}

export function disconnectSpotify() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(SPOTIFY_STATUS_KEY);
  clearPkce();
  window.dispatchEvent(new Event(SPOTIFY_EVENT));
}

export function redirectUri(): string {
  return `${window.location.origin}/`;
}

export async function beginSpotifyLogin(clientId: string): Promise<void> {
  if (!isSpotifyClientId(clientId)) {
    throw new Error("Paste the Client ID from your Spotify app first.");
  }
  const bytes = new Uint8Array(64);
  crypto.getRandomValues(bytes);
  const verifier = base64url(bytes);
  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  const state = base64url(stateBytes);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(digest));
  const url = new URL("https://accounts.spotify.com/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", SCOPES);
  window.location.assign(url.toString());
}

async function postToken(body: Record<string, string>) {
  const response = await fetch("/api/spotify-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await response.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !json.access_token) {
    throw new Error(json.error || "Spotify did not return a token. Check the Client ID and redirect URI.");
  }
  return json;
}

export async function completeSpotifyLogin(code: string, clientId: string, state: string | null): Promise<void> {
  const expected = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  try {
    if (!verifier || !isPkceVerifier(verifier) || !statesMatch(expected, state)) {
      throw new Error("This Spotify login didn't match the one Open String started. Connect again.");
    }
    if (!isSpotifyClientId(clientId) || !code || code.length > 512) {
      throw new Error("The Spotify login details were incomplete.");
    }
    const json = await postToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      client_id: clientId,
      code_verifier: verifier,
    });
    const previous = readTokens();
    const refreshToken = json.refresh_token || previous?.refreshToken || "";
    if (!refreshToken) {
      throw new Error("Spotify did not return a token. Check the Client ID and redirect URI.");
    }
    writeTokens({
      accessToken: json.access_token!,
      refreshToken,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    });
  } finally {
    clearPkce();
  }
}

async function accessToken(clientId: string): Promise<string> {
  const tokens = readTokens();
  if (!tokens) throw new Error("Connect Spotify first.");
  if (tokens.expiresAt > Date.now() + 15_000) return tokens.accessToken;
  const json = await postToken({
    grant_type: "refresh_token",
    refresh_token: tokens.refreshToken,
    client_id: clientId,
  });
  const next: SpotifyTokens = {
    accessToken: json.access_token!,
    refreshToken: json.refresh_token ?? tokens.refreshToken,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  writeTokens(next);
  return next.accessToken;
}

async function api(clientId: string, path: string): Promise<Response> {
  const token = await accessToken(clientId);
  return fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

function safeImage(url: string | undefined): string {
  return url && isSpotifyImageUrl(url) ? url : "";
}

function trackFrom(item: {
  id?: string;
  name?: string;
  artists?: Array<{ name?: string }>;
  album?: { images?: Array<{ url?: string }> };
  external_urls?: { spotify?: string };
} | null): SpotifyTrack | null {
  if (!item?.id || !item.name || !isSpotifyTrackId(item.id)) return null;
  const linked = item.external_urls?.spotify ? normalizeSpotifyTrackUrl(item.external_urls.spotify) : null;
  return {
    id: item.id,
    name: item.name.slice(0, 200),
    artist: item.artists?.map((artist) => artist.name).filter(Boolean).join(", ").slice(0, 200) || "Unknown artist",
    image: safeImage(item.album?.images?.[0]?.url),
    url: linked ?? `https://open.spotify.com/track/${item.id}`,
  };
}

export async function currentlyPlaying(clientId: string): Promise<SpotifyTrack | null> {
  const response = await api(clientId, "/me/player/currently-playing");
  if (response.status === 204) return null;
  if (!response.ok) throw new Error("Couldn't read what's playing.");
  const json = (await response.json()) as { item?: Parameters<typeof trackFrom>[0] };
  return trackFrom(json.item ?? null);
}

export async function recentlyPlayed(clientId: string): Promise<SpotifyTrack[]> {
  const response = await api(clientId, "/me/player/recently-played?limit=10");
  if (!response.ok) throw new Error("Couldn't read recently played tracks.");
  const json = (await response.json()) as { items?: Array<{ track?: Parameters<typeof trackFrom>[0] }> };
  return (json.items ?? []).map((item) => trackFrom(item.track ?? null)).filter((track): track is SpotifyTrack => track != null);
}

export async function myPlaylists(clientId: string): Promise<Array<{ id: string; name: string; image: string }>> {
  const response = await api(clientId, "/me/playlists?limit=20");
  if (!response.ok) throw new Error("Couldn't read your playlists.");
  const json = (await response.json()) as {
    items?: Array<{ id?: string; name?: string; images?: Array<{ url?: string }> }>;
  };
  return (json.items ?? [])
    .filter((item) => item.id && item.name && isSpotifyPlaylistId(item.id))
    .map((item) => ({ id: item.id!, name: item.name!.slice(0, 120), image: safeImage(item.images?.[0]?.url) }));
}

export async function playlistTracks(clientId: string, playlistId: string): Promise<SpotifyTrack[]> {
  if (!isSpotifyPlaylistId(playlistId)) throw new Error("Couldn't open that playlist.");
  const response = await api(clientId, `/playlists/${playlistId}/tracks?limit=30`);
  if (!response.ok) throw new Error("Couldn't open that playlist.");
  const json = (await response.json()) as { items?: Array<{ track?: Parameters<typeof trackFrom>[0] }> };
  return (json.items ?? []).map((item) => trackFrom(item.track ?? null)).filter((track): track is SpotifyTrack => track != null);
}

export async function lookupOembed(input: string): Promise<{ title: string; artist: string; thumbnail: string }> {
  const url = normalizeSpotifyTrackUrl(input);
  if (!url) throw new Error("Paste a Spotify track link, like https://open.spotify.com/track/…");
  const response = await fetch(`/api/spotify-oembed?url=${encodeURIComponent(url)}`);
  const json = (await response.json()) as { title?: string; artist?: string; thumbnail?: string; error?: string };
  if (!response.ok) throw new Error(json.error || "That link didn't resolve.");
  return {
    title: json.title ?? "",
    artist: json.artist ?? "",
    thumbnail: json.thumbnail && isSpotifyImageUrl(json.thumbnail) ? json.thumbnail : "",
  };
}
