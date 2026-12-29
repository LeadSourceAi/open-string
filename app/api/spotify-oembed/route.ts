import { connection } from "next/server";
import { normalizeSpotifyTrackUrl } from "@/lib/spotify/url";

export async function GET(request: Request) {
  await connection();
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  const trackUrl = normalizeSpotifyTrackUrl(raw);
  if (!trackUrl) {
    return Response.json({ error: "Paste a Spotify track link." }, { status: 400 });
  }
  const upstream = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`, {
    headers: { Accept: "application/json" },
  });
  if (!upstream.ok) {
    return Response.json({ error: "Spotify couldn't read that link." }, { status: 404 });
  }
  const data = (await upstream.json()) as {
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  };
  const artist = data.author_name?.trim() || (await artistFromTrackPage(trackUrl));
  return Response.json({
    title: data.title ?? "",
    artist,
    thumbnail: data.thumbnail_url ?? "",
  });
}

/** Spotify's public oEmbed title often omits the artist; the track page's description still has it. */
async function artistFromTrackPage(trackUrl: string): Promise<string> {
  try {
    const page = await fetch(trackUrl, {
      headers: { "User-Agent": "OpenString/1.0", Accept: "text/html" },
    });
    if (!page.ok) return "";
    const html = await page.text();
    const match = html.match(/property="og:description" content="([^"]+)"/);
    if (!match) return "";
    const decoded = match[1].replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"');
    return decoded.split("·")[0]?.trim() ?? "";
  } catch {
    return "";
  }
}
