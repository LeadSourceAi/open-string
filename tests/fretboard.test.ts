import { describe, expect, it } from "vitest";
import { STANDARD_MIDI } from "../lib/music/pitch";
import { TUNINGS } from "../lib/music/tunings";
import {
  capoEffectLine,
  difficultyOf,
  identifyFrets,
  ringsOpen,
  searchVoicings,
} from "../lib/music/fretboard";

const dropD = TUNINGS.find((tuning) => tuning.id === "drop-d")!;
const openD = TUNINGS.find((tuning) => tuning.id === "open-d")!;

describe("tuning-aware fretboard", () => {
  it("finds the cowboy G from standard string pitches and ranks it easy", () => {
    const grips = searchVoicings({ openMidi: STANDARD_MIDI, rootPc: 7, quality: "maj", bassPc: 7 });
    const cowboy = grips.find((grip) => grip.frets.join(".") === "3.2.0.0.0.3");
    expect(cowboy).toBeTruthy();
    expect(grips[0]?.frets.join(".")).toBe("3.2.0.0.0.3");
    expect(difficultyOf(cowboy!.frets).label).toBe("Easy");
  });

  it("keeps the low D ringing in Drop D and rejects fretted basses", () => {
    const grips = searchVoicings({
      openMidi: dropD.midi,
      rootPc: 2,
      quality: "maj",
      bassPc: 2,
      ringOpen: [0],
      limit: 16,
    });
    expect(grips.length).toBeGreaterThan(0);
    expect(grips.every((grip) => ringsOpen(grip.frets, [0]))).toBe(true);
    expect(grips.some((grip) => grip.frets.join(".") === "0.0.0.2.3.2")).toBe(true);
    expect(grips.some((grip) => grip.frets[0] > 0)).toBe(false);
  });

  it("names an open DADF#AD strum as D", () => {
    const names = identifyFrets(openD.midi, [0, 0, 0, 0, 0, 0]);
    expect(names[0]).toMatchObject({ rootPc: 2, quality: "maj", bassPc: 2 });
    expect(names[0]?.symbol).toBe("D");
  });

  it("reads E and a slash chord from frets in the active tuning", () => {
    expect(identifyFrets(STANDARD_MIDI, [0, 2, 2, 1, 0, 0])[0]).toMatchObject({
      rootPc: 4,
      quality: "maj",
      bassPc: 4,
    });
    const slash = identifyFrets(STANDARD_MIDI, [2, 0, 0, 2, 3, 2]);
    expect(slash[0]).toMatchObject({ rootPc: 2, quality: "maj", bassPc: 6 });
    expect(slash[0]?.symbol).toBe("D/F#");
  });

  it("says what a capo does to standard tuning", () => {
    expect(capoEffectLine("Standard", STANDARD_MIDI, 0, false)).toBe("Standard · E A D G B E");
    expect(capoEffectLine("Standard", STANDARD_MIDI, 3, false)).toBe(
      "Standard · capo 3 → sounds G C F Bb D G",
    );
  });

  it("sorts a barre as harder than an open grip", () => {
    expect(difficultyOf([0, 2, 2, 1, 0, 0]).score).toBeLessThan(difficultyOf([1, 3, 3, 2, 1, 1]).score);
    expect(difficultyOf([1, 3, 3, 2, 1, 1]).label).not.toBe("Easy");
  });
});
