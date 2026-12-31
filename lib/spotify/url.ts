import { MAX_SPOTIFY_URL } from "../limits";

const TRACK_ID = /^[A-Za-z0-9]{16,32}$/;
const INTL_PREFIX = /^intl-[a-z]{2}$/i;

/** Accepts open.spotify.com track links and spotify:track: URIs. */
export function normalizeSpotifyTrackUrl(input: string): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_SPOTIFY_URL) return null;

  const uri = /^spotify:track:([A-Za-z0-9]+)$/.exec(trimmed);
  if (uri) {
    return TRACK_ID.test(uri[1]) ? `https://open.spotify.com/track/${uri[1]}` : null;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== "open.spotify.com") return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== "443") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    let index = 0;
    if (parts[0] && INTL_PREFIX.test(parts[0])) index = 1;
    if (parts[index] !== "track" || !parts[index + 1] || parts.length !== index + 2) return null;
    const id = parts[index + 1];
    if (!TRACK_ID.test(id)) return null;
    return `https://open.spotify.com/track/${id}`;
  } catch {
    return null;
  }
}

export function isSpotifyImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    return (
      url.hostname === "i.scdn.co" ||
      url.hostname === "mosaic.scdn.co" ||
      url.hostname === "image-cdn-ak.spotifycdn.com" ||
      url.hostname === "image-cdn-fa.spotifycdn.com" ||
      url.hostname.endsWith(".scdn.co") ||
      url.hostname.endsWith(".spotifycdn.com")
    );
  } catch {
    return false;
  }
}

export function isSpotifyPlaylistId(value: string): boolean {
  return /^[A-Za-z0-9]{16,32}$/.test(value);
}

export function isSpotifyTrackId(value: string): boolean {
  return TRACK_ID.test(value);
}
