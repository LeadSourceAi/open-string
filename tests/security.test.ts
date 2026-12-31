import { describe, expect, it } from "vitest";
import { parseHelperHistory } from "../lib/helper-history";
import { readShare, sharePath } from "../lib/share";
import { parseStudio } from "../lib/studio";
import { statesMatch, isPkceVerifier } from "../lib/spotify/pkce";
import { isAllowedRedirectUri } from "../lib/spotify/redirect";
import { parseSpotifyTokens } from "../lib/spotify/tokens";
import { isSpotifyImageUrl, isSpotifyPlaylistId, normalizeSpotifyTrackUrl } from "../lib/spotify/url";
import { parseCustomTunings } from "../lib/music/tunings";

describe("Spotify URL allow-list", () => {
  it("accepts genuine track links and URIs", () => {
    expect(normalizeSpotifyTrackUrl("https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b")).toBe(
      "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
    );
    expect(normalizeSpotifyTrackUrl("https://open.spotify.com/intl-de/track/0VjIjW4GlUZAMYd2vXMi3b?si=abc")).toBe(
      "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
    );
    expect(normalizeSpotifyTrackUrl("spotify:track:0VjIjW4GlUZAMYd2vXMi3b")).toBe(
      "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
    );
  });

  it("rejects other hosts, albums, credentials, and oversized input", () => {
    expect(normalizeSpotifyTrackUrl("https://evil.example/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl("https://open.spotify.com.evil.example/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl("http://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl("https://open.spotify.com/album/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl("https://user:pass@open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl("https://open.spotify.com/foo/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
    expect(normalizeSpotifyTrackUrl(`https://open.spotify.com/track/${"a".repeat(400)}`)).toBeNull();
    expect(normalizeSpotifyTrackUrl("https://127.0.0.1/track/0VjIjW4GlUZAMYd2vXMi3b")).toBeNull();
  });

  it("only trusts Spotify image CDNs and playlist ids", () => {
    expect(isSpotifyImageUrl("https://i.scdn.co/image/ab67616d0000b273")).toBe(true);
    expect(isSpotifyImageUrl("https://evil.example/image.png")).toBe(false);
    expect(isSpotifyImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSpotifyPlaylistId("37i9dQZF1DXcBWIGoYBM5M")).toBe(true);
    expect(isSpotifyPlaylistId("../me")).toBe(false);
  });
});

describe("share links", () => {
  it("round-trips a normal share and ignores junk", () => {
    const path = sharePath({
      songPc: 7,
      mode: "major",
      capo: 3,
      tuningId: "drop-d",
      shapeId: "G",
      chords: "G C D",
      title: "Test",
    });
    expect(readShare(path)).toMatchObject({
      songPc: 7,
      mode: "major",
      capo: 3,
      tuningId: "drop-d",
      shapeId: "G",
      chords: "G C D",
      title: "Test",
    });
  });

  it("caps size, drops scripty ids, and survives prototype-like keys", () => {
    expect(readShare(`?title=${"A".repeat(4000)}`)).toBeNull();
    const parsed = readShare("?tuning=__proto__&shape=G&title=%3Cscript%3Ealert(1)%3C/script%3E&chords=G");
    expect(parsed?.tuningId).toBeUndefined();
    expect(parsed?.title).toBe("<script>alert(1)</script>");
    expect(parsed?.chords).toBe("G");
    expect(readShare("?notes=40.45.50.55.59.64")?.notes).toEqual([40, 45, 50, 55, 59, 64]);
    expect(readShare("?notes=1.2.3")?.notes).toBeNull();
  });
});

describe("storage parsing", () => {
  it("returns defaults for corrupt studio data and caps saved songs", () => {
    expect(parseStudio("{nope")).toEqual(parseStudio(null));
    expect(parseStudio("[]").tab).toBe("wheel");
    const huge = parseStudio(
      JSON.stringify({
        savedSongs: [{ id: "s", title: "T".repeat(400), sheet: "G".repeat(50_000), artist: "A" }],
        customTunings: [{ id: "x", name: "Mine", midi: [40, 45, 50, 55, 59, 64] }],
        spotifyClientId: "<script>",
      }),
    );
    expect(huge.savedSongs[0]?.title).toHaveLength(120);
    expect(huge.savedSongs[0]?.sheet.length).toBe(20_000);
    expect(huge.spotifyClientId).toBe("");
    expect(parseCustomTunings([{ id: "../x", name: "Bad", midi: [40, 45, 50, 55, 59, 64] }])).toEqual([]);
  });

  it("parses helper history defensively", () => {
    expect(parseHelperHistory("nope")).toEqual([]);
    expect(parseHelperHistory(JSON.stringify({ role: "user" }))).toEqual([]);
    const messages = parseHelperHistory(
      JSON.stringify([
        { id: "1", role: "user", text: "Capo 3" },
        { id: "2", role: "admin", text: "nope" },
        { id: "3", role: "helper", text: "H".repeat(5000) },
      ]),
    );
    expect(messages).toHaveLength(2);
    expect(messages[1]?.text).toHaveLength(2000);
  });

  it("rejects malformed Spotify tokens", () => {
    expect(parseSpotifyTokens(null)).toBeNull();
    expect(parseSpotifyTokens("{")).toBeNull();
    expect(parseSpotifyTokens(JSON.stringify({ accessToken: "short", refreshToken: "also-short", expiresAt: 1 }))).toBeNull();
    expect(
      parseSpotifyTokens(
        JSON.stringify({
          accessToken: "a".repeat(24),
          refreshToken: "b".repeat(24),
          expiresAt: Date.now() + 1000,
        }),
      ),
    ).toMatchObject({ accessToken: "a".repeat(24) });
  });
});

describe("PKCE state and redirect URI", () => {
  it("accepts only an exact state match", () => {
    expect(statesMatch("abcdefghijklmnop", "abcdefghijklmnop")).toBe(true);
    expect(statesMatch("abcdefghijklmnop", "abcdefghijklmnoq")).toBe(false);
    expect(statesMatch("abcdefghijklmnop", null)).toBe(false);
    expect(statesMatch("short", "short")).toBe(false);
    expect(isPkceVerifier("a".repeat(43))).toBe(true);
    expect(isPkceVerifier("bad verifier")).toBe(false);
  });

  it("allows only this app's redirect URI", () => {
    expect(isAllowedRedirectUri("https://open-string-lake.vercel.app/", "https://open-string-lake.vercel.app")).toBe(true);
    expect(isAllowedRedirectUri("https://evil.example/", "https://open-string-lake.vercel.app")).toBe(false);
    expect(isAllowedRedirectUri("https://open-string-lake.vercel.app/steal", "https://open-string-lake.vercel.app")).toBe(
      false,
    );
    expect(isAllowedRedirectUri("http://localhost:3000/", "http://localhost:3000")).toBe(true);
    expect(isAllowedRedirectUri("https://localhost:3000/", "https://open-string-lake.vercel.app")).toBe(false);
  });
});
