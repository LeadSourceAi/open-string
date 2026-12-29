import { describe, expect, it } from "vitest";
import { analyzeChord, symbolFromAnalysis } from "../lib/music/analyze";
import {
  bestCapo,
  capoFret,
  capoOptions,
  diatonicPalette,
  familyById,
} from "../lib/music/capo";
import { parseChordSymbol, transposeChordSymbol } from "../lib/music/chord";
import {
  centsBetween,
  keyName,
  midiLabel,
  midiToFreq,
  scaleNotes,
  soundingMidis,
  STANDARD_MIDI,
  tonicName,
} from "../lib/music/pitch";
import { stringDeltas, TUNINGS, uniformOffset } from "../lib/music/tunings";
import {
  barreVoicing,
  primaryStandardVoicing,
  STANDARD_VOICINGS,
  voicingMatches,
} from "../lib/music/voicing";

describe("frequencies and spelling", () => {
  it("tunes A4 to 440 and E2 near 82.41 Hz", () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6);
    expect(midiToFreq(40)).toBeCloseTo(82.4069, 3);
    expect(midiLabel(40, false)).toBe("E2");
    expect(midiLabel(69, false)).toBe("A4");
    expect(midiLabel(39, true)).toBe("Eb2");
    expect(midiLabel(63, true)).toBe("Eb4");
  });

  it("spells traditional key signatures", () => {
    expect(scaleNotes("major", 10)).toEqual(["Bb", "C", "D", "Eb", "F", "G", "A"]);
    expect(scaleNotes("major", 6)).toEqual(["F#", "G#", "A#", "B", "C#", "D#", "E#"]);
    expect(scaleNotes("major", 1)).toEqual(["Db", "Eb", "F", "Gb", "Ab", "Bb", "C"]);
    expect(scaleNotes("minor", 1)).toEqual(["C#", "D#", "E", "F#", "G#", "A", "B"]);
    expect(tonicName("minor", 3)).toBe("Eb");
    expect(keyName("major", 8)).toBe("Ab major");
  });

  it("measures cents", () => {
    expect(centsBetween(440, 440)).toBeCloseTo(0, 6);
    expect(centsBetween(440 * 2 ** (3 / 1200), 440)).toBeCloseTo(3, 4);
    expect(centsBetween(440 * 2 ** (-10 / 1200), 440)).toBeCloseTo(-10, 4);
  });
});

describe("capo calculator", () => {
  it("matches the Bb major shape examples", () => {
    expect(capoFret(10, familyById("G").pc)).toBe(3);
    expect(capoFret(10, familyById("A").pc)).toBe(1);
    expect(capoFret(10, familyById("E").pc)).toBe(6);
    expect(capoFret(10, familyById("D").pc)).toBe(8);
    const labels = capoOptions(10, "major").map((option) => `${option.capo}:${option.shapeId}`);
    expect(labels).toContain("3:G");
    expect(labels).toContain("1:A");
    expect(labels).toContain("6:E");
    expect(labels).toContain("8:D");
  });

  it("picks comfortable shape families", () => {
    expect(bestCapo(10, "major").shapeId).toBe("A");
    expect(bestCapo(10, "major").capo).toBe(1);
    expect(bestCapo(0, "major").shapeId).toBe("C");
    expect(bestCapo(0, "major").capo).toBe(0);
    expect(bestCapo(7, "major").shapeId).toBe("G");
    expect(bestCapo(11, "major")).toMatchObject({ shapeId: "A", capo: 2 });
    expect(bestCapo(3, "major")).toMatchObject({ shapeId: "D", capo: 1 });
    expect(bestCapo(6, "minor")).toMatchObject({ shapeId: "E", capo: 2 });
    expect(bestCapo(9, "minor")).toMatchObject({ shapeId: "A", capo: 0 });
  });

  it("adds a fret when the guitar is tuned down a half step", () => {
    expect(capoFret(10, familyById("G").pc, -1)).toBe(4);
    const palette = diatonicPalette({
      songPc: 10,
      mode: "major",
      shapePc: 7,
      capo: 4,
      tuningOffset: -1,
    });
    expect(palette.map((chord) => chord.sounding)).toEqual([
      "Bb",
      "Cm",
      "Dm",
      "Eb",
      "F",
      "Gm",
      "F/A",
      "Eb/Bb",
    ]);
  });

  it("builds the Bb / G-shapes palette", () => {
    const palette = diatonicPalette({
      songPc: 10,
      mode: "major",
      shapePc: 7,
      capo: 3,
      tuningOffset: 0,
    });
    expect(palette.map((chord) => chord.played)).toEqual([
      "G",
      "Am",
      "Bm",
      "C",
      "D",
      "Em",
      "D/F#",
      "C/G",
    ]);
    expect(palette.map((chord) => chord.sounding)).toEqual([
      "Bb",
      "Cm",
      "Dm",
      "Eb",
      "F",
      "Gm",
      "F/A",
      "Eb/Bb",
    ]);
  });

  it("spells F# major V/3 as C#/E# and A minor V/3 as E/G#", () => {
    const sharp = diatonicPalette({
      songPc: 6,
      mode: "major",
      shapePc: 6,
      capo: 0,
      tuningOffset: 0,
    });
    expect(sharp.find((chord) => chord.roman === "V/3")?.played).toBe("C#/E#");
    const minor = diatonicPalette({
      songPc: 9,
      mode: "minor",
      shapePc: 9,
      capo: 0,
      tuningOffset: 0,
    });
    expect(minor.map((chord) => chord.played)).toEqual([
      "Am",
      "Bdim",
      "C",
      "Dm",
      "E",
      "F",
      "G#dim",
      "E/G#",
      "Dm/A",
    ]);
  });
});

describe("chord symbols", () => {
  it("parses extensions, slash chords, and 6/9", () => {
    expect(parseChordSymbol("C#m7")).toMatchObject({ rootPc: 1, quality: "m7", bassPc: null });
    expect(parseChordSymbol("Bb/D")).toMatchObject({ rootPc: 10, quality: "maj", bassPc: 2 });
    expect(parseChordSymbol("Dadd4")?.quality).toBe("add4");
    expect(parseChordSymbol("Cadd11")?.quality).toBe("add4");
    expect(parseChordSymbol("A6/9")?.quality).toBe("6/9");
    expect(parseChordSymbol("F#sus2")?.quality).toBe("sus2");
    expect(parseChordSymbol("N.C.")).toBeNull();
    expect(parseChordSymbol("H")).toBeNull();
  });

  it("transposes into the destination key's spelling", () => {
    expect(transposeChordSymbol("C#m7", 1, "major", 2)).toBe("Dm7");
    expect(transposeChordSymbol("Bb", 2, "major", 0)).toBe("C");
    expect(transposeChordSymbol("F/A", 2, "major", 7)).toBe("G/B");
    expect(transposeChordSymbol("D/F#", 3, "major", 10)).toBe("F/A");
  });
});

describe("voicings", () => {
  it("analyzes every standard grip as its declared symbol", () => {
    for (const voicing of STANDARD_VOICINGS) {
      expect(voicingMatches(STANDARD_MIDI, voicing), voicing.id).toBe(true);
    }
  });

  it("analyzes every alternate-tuning grip in that tuning", () => {
    for (const tuning of TUNINGS) {
      for (const voicing of tuning.chords) {
        expect(voicingMatches(tuning.midi, voicing), `${tuning.id} ${voicing.symbol}`).toBe(true);
      }
    }
  });

  it("builds accurate barre chords for every root", () => {
    for (let pc = 0; pc < 12; pc += 1) {
      for (const quality of ["maj", "min", "7", "m7", "maj7"] as const) {
        const voicing = barreVoicing(pc, quality);
        expect(voicing, `${quality} ${pc}`).not.toBeNull();
        expect(voicingMatches(STANDARD_MIDI, voicing!)).toBe(true);
      }
    }
    expect(primaryStandardVoicing("F")?.frets[0]).toBeGreaterThan(0);
    expect(primaryStandardVoicing("Bm")?.frets).toEqual([-1, 2, 4, 4, 3, 2]);
    expect(primaryStandardVoicing("G")?.frets).toEqual([3, 2, 0, 0, 0, 3]);
    expect(primaryStandardVoicing("D/F#")?.frets).toEqual([2, 0, 0, 2, 3, 2]);
    expect(primaryStandardVoicing("C/G")?.frets).toEqual([3, 3, 2, 0, 1, 0]);
  });

  it("sounds a G shape at capo 3 as Bb, including half-step down at capo 4", () => {
    const shape = primaryStandardVoicing("G");
    expect(shape).not.toBeNull();
    const standard = soundingMidis(STANDARD_MIDI, shape!.frets, 3).filter(
      (midi): midi is number => midi != null,
    );
    expect(analyzeChord(standard)).toMatchObject({ rootPc: 10, quality: "maj", bassPc: 10 });
    const half = TUNINGS.find((tuning) => tuning.id === "half-step")!;
    const dropped = soundingMidis(half.midi, shape!.frets, 4).filter(
      (midi): midi is number => midi != null,
    );
    expect(analyzeChord(dropped)).toMatchObject({ rootPc: 10, quality: "maj", bassPc: 10 });
    expect(symbolFromAnalysis(analyzeChord(dropped)!, "major", 10)).toBe("Bb");
  });
});

describe("tunings", () => {
  it("records semitone movement from standard", () => {
    const drop = TUNINGS.find((tuning) => tuning.id === "drop-d")!;
    expect(stringDeltas(drop)).toEqual([-2, 0, 0, 0, 0, 0]);
    expect(uniformOffset(drop)).toBeNull();
    const half = TUNINGS.find((tuning) => tuning.id === "half-step")!;
    expect(uniformOffset(half)).toBe(-1);
    expect(half.midi.map((midi) => midiLabel(midi, true))).toEqual([
      "Eb2",
      "Ab2",
      "Db3",
      "Gb3",
      "Bb3",
      "Eb4",
    ]);
    const openE = TUNINGS.find((tuning) => tuning.id === "open-e")!;
    expect(analyzeChord(openE.midi)).toMatchObject({ rootPc: 4, quality: "maj" });
  });
});
