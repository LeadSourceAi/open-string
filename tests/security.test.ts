import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseHelperHistory } from "../lib/helper-history";
import { readShare, sharePath } from "../lib/share";
import { CONTENT_SECURITY_POLICY } from "../lib/security-headers";
import { parseStudio } from "../lib/studio";
import { parseCustomTunings } from "../lib/music/tunings";

describe("share links", () => {
  it("round-trips a normal share and ignores junk", () => {
    const pathName = sharePath({
      songPc: 7,
      mode: "major",
      capo: 3,
      tuningId: "drop-d",
      shapeId: "G",
    });
    expect(readShare(pathName)).toMatchObject({
      songPc: 7,
      mode: "major",
      capo: 3,
      tuningId: "drop-d",
      shapeId: "G",
    });
  });

  it("opens old song share links without using the song parts", () => {
    const parsed = readShare("?key=7&mode=major&title=Wonderwall&chords=Em%20G%20D&tuning=standard");
    expect(parsed).toMatchObject({ songPc: 7, mode: "major", tuningId: "standard" });
    expect(parsed).not.toHaveProperty("chords");
    expect(parsed).not.toHaveProperty("title");
  });

  it("caps size, drops scripty ids, and survives prototype-like keys", () => {
    expect(readShare(`?title=${"A".repeat(4000)}`)).toBeNull();
    const parsed = readShare("?tuning=__proto__&shape=G&title=%3Cscript%3Ealert(1)%3C/script%3E&chords=G");
    expect(parsed?.tuningId).toBeUndefined();
    expect(parsed?.shapeId).toBe("G");
    expect(readShare("?notes=40.45.50.55.59.64")?.notes).toEqual([40, 45, 50, 55, 59, 64]);
    expect(readShare("?notes=1.2.3")?.notes).toBeNull();
  });
});

describe("storage parsing", () => {
  it("returns defaults for corrupt studio data and ignores leftover song fields", () => {
    expect(parseStudio("{nope")).toEqual(parseStudio(null));
    expect(parseStudio("[]").tab).toBe("wheel");
    const huge = parseStudio(
      JSON.stringify({
        tab: "songs",
        savedSongs: [{ id: "s", title: "T".repeat(400), sheet: "G".repeat(50_000), artist: "A" }],
        customTunings: [{ id: "x", name: "Mine", midi: [40, 45, 50, 55, 59, 64] }],
        spotifyClientId: "<script>",
      }),
    );
    expect(huge.tab).toBe("wheel");
    expect("savedSongs" in huge).toBe(false);
    expect("spotifyClientId" in huge).toBe(false);
    expect(huge.customTunings).toHaveLength(1);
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
});

describe("security headers", () => {
  it("keeps the static host CSP free of Spotify and inline with the app policy", () => {
    const vercel = JSON.parse(readFileSync(path.join(process.cwd(), "vercel.json"), "utf8")) as {
      headers: Array<{ headers: Array<{ key: string; value: string }> }>;
    };
    const csp = vercel.headers[0]?.headers.find((header) => header.key === "Content-Security-Policy")?.value;
    expect(csp).toBe(CONTENT_SECURITY_POLICY);
    expect(csp).not.toMatch(/spotify/i);
    const permissions = vercel.headers[0]?.headers.find((header) => header.key === "Permissions-Policy")?.value;
    expect(permissions).toContain("microphone=(self)");
    const keys = vercel.headers[0]?.headers.map((header) => header.key) ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        "Content-Security-Policy",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
        "X-Frame-Options",
        "Strict-Transport-Security",
      ]),
    );
  });
});
