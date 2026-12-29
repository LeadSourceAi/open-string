import { describe, expect, it } from "vitest";
import { analyzeChord } from "../lib/music/analyze";
import { parseChordSymbol, slashCaption } from "../lib/music/chord";
import { soundingMidis } from "../lib/music/pitch";
import { planById, plansForKey } from "../lib/music/tuning-key";
import { tuningById } from "../lib/music/tunings";
import { featuredVoicing, voicingsForDegree, voicingsForVibe } from "../lib/music/vibe-palette";

function expectSounding(midi: readonly number[], frets: number[], capo: number, symbol: string) {
  const notes = soundingMidis(midi, frets, capo).filter((note): note is number => note != null);
  const analyzed = analyzeChord(notes);
  const parsed = parseChordSymbol(symbol);
  expect(analyzed, symbol).not.toBeNull();
  expect(analyzed?.rootPc, symbol).toBe(parsed?.rootPc);
  expect(analyzed?.quality, symbol).toBe(parsed?.quality);
  expect(analyzed?.bassPc, `${symbol} bass`).toBe(parsed?.bassPc ?? parsed?.rootPc);
}

describe("slash captions", () => {
  it("explains the bass note in plain language", () => {
    expect(slashCaption("A/C#")).toBe("A chord · C# bass");
    expect(slashCaption("G/C")).toBe("G chord · C bass");
    expect(slashCaption("D/F#")).toBe("D chord · F# bass");
    expect(slashCaption("C/G")).toBe("C chord · G bass");
    expect(slashCaption("G")).toBeNull();
    expect(slashCaption("Em7")).toBeNull();
  });
});

describe("vibe palette", () => {
  it("swaps cowboy chords for open and jazzy colors", () => {
    expect(featuredVoicing("D", "open")?.symbol).toBe("Dadd4");
    expect(featuredVoicing("Em", "open")?.symbol).toBe("Em7");
    expect(featuredVoicing("G", "open")?.symbol).toBe("Gadd9");
    expect(featuredVoicing("C", "open")?.symbol).toBe("Cadd9");
    expect(featuredVoicing("Em", "jazzy")?.symbol).toBe("Em9");
    expect(featuredVoicing("G", "jazzy")?.symbol).toBe("Gmaj7");
    expect(featuredVoicing("D", "jazzy")?.symbol).toBe("Dmaj7");
    expect(featuredVoicing("A", "jazzy")?.symbol).toBe("A6/9");
    expect(featuredVoicing("D", "open")?.symbol).not.toBe(featuredVoicing("D", "jazzy")?.symbol);
  });

  it("lists plain, open, and jazzy grips together for All", () => {
    const symbols = voicingsForVibe("G", "all").map((voicing) => voicing.symbol);
    expect(symbols).toContain("G");
    expect(symbols).toContain("Gadd9");
    expect(symbols).toContain("Gmaj7");
    expect(voicingsForDegree("D").length).toBeGreaterThan(2);
    expect(featuredVoicing("D/F#", "open")?.symbol).toBe("D/F#");
  });
});

describe("key of G across tunings", () => {
  const plans = plansForKey(7, "major");

  it("recommends the capos for each tuning", () => {
    expect(plans).toHaveLength(11);
    expect(planById(plans, "open-g")).toMatchObject({ capo: 0, native: true });
    expect(planById(plans, "open-d")?.capo).toBe(5);
    expect(planById(plans, "open-e")?.capo).toBe(3);
    expect(planById(plans, "open-c")?.capo).toBe(7);
    expect(planById(plans, "half-step")?.capo).toBe(1);
    expect(planById(plans, "drop-d")?.capo).toBe(0);
    expect(planById(plans, "facgce")?.capo).toBe(2);
    expect(planById(plans, "standard")?.capo).toBe(0);
    expect(planById(plans, "dadgad")?.alternate).toMatch(/Capo 5/);
    expect(plans[0].score).toBeLessThanOrEqual(plans[1].score);
  });

  it("voices I through vi in every tuning at the recommended capo", () => {
    for (const plan of plans) {
      const tuning = tuningById(plan.tuningId);
      const degrees = plan.chords.filter((chord) => chord.roman !== "Color");
      expect(degrees.map((chord) => chord.roman), plan.tuningId).toEqual(
        expect.arrayContaining(["I", "ii", "iii", "IV", "V", "vi"]),
      );
      for (const chord of plan.chords) {
        expectSounding(tuning.midi, chord.voicing.frets, plan.capo, chord.sounding);
      }
    }
  });
});
