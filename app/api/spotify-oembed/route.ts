import { connection } from "next/server";
import { fetchLocked, parseJsonObject } from "@/lib/http";
import { MAX_SPOTIFY_URL } from "@/lib/limits";
import { isSpotifyImageUrl, normalizeSpotifyTrackUrl } from "@/lib/spotify/url";

const OEMBED_HOSTS = ["open.spotify.com"] as const;

export async function GET(request: Request) {
  await connection();
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  if (raw.length > MAX_SPOTIFY_URL) {
    return Response.json({ error: "Paste a Spotify track link." }, { status: 400 });
  }
  const trackUrl = normalizeSpotifyTrackUrl(raw);
  if (!trackUrl) {
    return Response.json({ error: "Paste a Spotify track link." }, { status: 400 });
  }

  try {
    const upstream = await fetchLocked(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`,
      {
        allowHosts: OEMBED_HOSTS,
        headers: { Accept: "application/json" },
      },
    );
    if (!upstream.ok) {
      return Response.json({ error: "Spotify couldn't read that link." }, { status: 404 });
    }
    const data = parseJsonObject(upstream.text);
    if (!data) {
      return Response.json({ error: "Spotify couldn't read that link." }, { status: 404 });
    }
    const title = typeof data.title === "string" ? data.title.slice(0, 200) : "";
    const thumbnailRaw = typeof data.thumbnail_url === "string" ? data.thumbnail_url : "";
    const thumbnail = isSpotifyImageUrl(thumbnailRaw) ? thumbnailRaw : "";
    const artistFromOembed = typeof data.author_name === "string" ? data.author_name.trim().slice(0, 200) : "";
    const artist = artistFromOembed || (await artistFromTrackPage(trackUrl));
    return Response.json(
      { title, artist, thumbnail },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } },
    );
  } catch {
    return Response.json({ error: "Spotify couldn't read that link." }, { status: 502 });
  }
}

/** Spotify's public oEmbed title often omits the artist; the track page's description still has it. */
async function artistFromTrackPage(trackUrl: string): Promise<string> {
  try {
    const page = await fetchLocked(trackUrl, {
      allowHosts: OEMBED_HOSTS,
      headers: { "User-Agent": "OpenString/1.0", Accept: "text/html" },
      maxBytes: 400_000,
    });
    if (!page.ok) return "";
    const match = page.text.match(/property="og:description" content="([^"]{1,300})"/);
    if (!match) return "";
    const decoded = match[1].replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"');
    return decoded.split("·")[0]?.trim().slice(0, 200) ?? "";
  } catch {
    return "";
  }
}
