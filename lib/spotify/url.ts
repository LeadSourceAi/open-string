/** Accepts open.spotify.com track links and spotify:track: URIs. */
export function normalizeSpotifyTrackUrl(input: string): string | null {
  const trimmed = input.trim();
  const uri = /^spotify:track:([A-Za-z0-9]+)$/.exec(trimmed);
  if (uri) return `https://open.spotify.com/track/${uri[1]}`;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.hostname !== "open.spotify.com") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const trackIndex = parts.indexOf("track");
    if (trackIndex < 0 || !parts[trackIndex + 1]) return null;
    const id = parts[trackIndex + 1];
    if (!/^[A-Za-z0-9]+$/.test(id)) return null;
    return `https://open.spotify.com/track/${id}`;
  } catch {
    return null;
  }
}
