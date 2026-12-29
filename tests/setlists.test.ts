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
    expect(studio.savedSongs).toHaveLength(1);
    expect(studio.savedSongs[0]?.title).toBe("Grace");
  });

  it("drops a removed Sets tab without touching saved songs", () => {
    const studio = parseStudio(
      JSON.stringify({
        tab: "sets",
        theme: "light",
        walkthroughSeen: true,
        setlists: [{ id: "friday", name: "Friday", items: [] }],
        savedSongs: [{ id: "s", title: "Kept", sheet: "D A" }],
      }),
    );
    expect(studio.tab).toBe("wheel");
    expect(studio.theme).toBe("light");
    expect(studio.savedSongs.map((song) => song.title)).toEqual(["Kept"]);
    expect("setlists" in studio).toBe(false);
  });
});
