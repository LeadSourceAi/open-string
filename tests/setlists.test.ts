import { describe, expect, it } from "vitest";
import { parseStudio } from "../lib/studio";

describe("studio persistence", () => {
  it("keeps an older studio and fills the new fields", () => {
    const studio = parseStudio(
      JSON.stringify({
        tab: "wheel",
        songPc: 7,
        mode: "major",
        shapeId: "G",
        vibe: "open",
        savedSongs: [{ id: "s", title: "Grace", sheet: "G C" }],
      }),
    );
    expect(studio.songPc).toBe(7);
    expect(studio.vibe).toBe("open");
    expect(studio.theme).toBe("system");
    expect(studio.walkthroughSeen).toBe(false);
    expect("savedSongs" in studio).toBe(false);
  });

  it("drops removed tabs without crashing on leftover song data", () => {
    const studio = parseStudio(
      JSON.stringify({
        tab: "songs",
        theme: "light",
        walkthroughSeen: true,
        setlists: [{ id: "friday", name: "Friday", items: [] }],
        savedSongs: [{ id: "s", title: "Kept", sheet: "D A" }],
      }),
    );
    expect(studio.tab).toBe("wheel");
    expect(studio.theme).toBe("light");
    expect("setlists" in studio).toBe(false);
    expect("savedSongs" in studio).toBe(false);
  });
});
