import { describe, expect, it } from "vitest";
import {
  activeShapePlan,
  capoFret,
  diatonicPalette,
  familiesFor,
  performanceLine,
  recommendCapo,
  withSevenths,
  MINOR_DEGREES,
} from "../lib/music/capo";
import { parseChordSymbol, transposeChordSymbol } from "../lib/music/chord";
import { mod12, scaleNotes, spellPcInKey, tonicName } from "../lib/music/pitch";

const MAJOR = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MINOR = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];

describe("key-aware spelling", () => {
  it("names all 12 major and 12 minor keys without mixing sharps and flats", () => {
    for (let pc = 0; pc < 12; pc += 1) {
      expect(tonicName("major", pc)).toBe(MAJOR[pc]);
      expect(tonicName("minor", pc)).toBe(MINOR[pc]);
      for (const mode of ["major", "minor"] as const) {
        const notes = scaleNotes(mode, pc);
        const sharp = notes.some((note) => note.includes("#"));
        const flat = notes.some((note) => note.includes("b"));
        expect(sharp && flat, `${mode} ${pc} ${notes.join(" ")}`).toBe(false);
      }
    }
  });

  it("transposes a chord into every key across all 12 semitones", () => {
    for (let steps = 0; steps < 12; steps += 1) {
      for (let destination = 0; destination < 12; destination += 1) {
        const symbol = transposeChordSymbol("C", steps, "major", destination);
        const parsed = parseChordSymbol(symbol);
        expect(parsed?.rootPc).toBe(mod12(steps));
        expect(symbol.startsWith(spellPcInKey(mod12(steps), "major", destination))).toBe(true);
      }
    }
  });
});

describe("capo plans", () => {
  it("sounds the concert tonic for every key and every shape family", () => {
    for (const mode of ["major", "minor"] as const) {
      for (let songPc = 0; songPc < 12; songPc += 1) {
        for (const family of familiesFor(mode)) {
          const capo = capoFret(songPc, family.pc);
          const palette = diatonicPalette({
            songPc,
            mode,
            shapePc: family.pc,
            capo,
            tuningOffset: 0,
          });
          const sounded = parseChordSymbol(palette[0]?.sounding ?? "");
          const played = parseChordSymbol(palette[0]?.played ?? "");
          expect(sounded?.rootPc).toBe(songPc);
          expect(sounded?.quality).toBe(mode === "minor" ? "min" : "maj");
          expect(played?.rootPc).toBe(family.pc);
          expect(played?.quality).toBe(mode === "minor" ? "min" : "maj");
        }
      }
    }
  });

  it("recommends a beginner capo and can refuse the capo", () => {
    expect(recommendCapo(10, "major", "beginner")[0]).toMatchObject({ shapeId: "A", capo: 1 });
    expect(recommendCapo(0, "major", "nocapo")[0]).toMatchObject({ shapeId: "C", capo: 0 });
    expect(activeShapePlan(7, "major", "auto").label).toBe("G shapes");
    expect(familiesFor("minor").map((family) => family.label)).toEqual([
      "Em shapes",
      "Am shapes",
      "Dm shapes",
      "Bm shapes",
      "Gm shapes",
    ]);
  });

  it("speaks the concert chord, the shape, and the capo in one line", () => {
    expect(performanceLine("Bb", "G shapes", 3)).toBe("Sounds Bb · Play G shape · Capo 3");
  });

  it("turns the minor leading tone into a half-diminished seventh", () => {
    const seventh = withSevenths(MINOR_DEGREES.find((degree) => degree.roman === "vii°")!, "minor");
    expect(seventh.quality).toBe("m7b5");
    const palette = diatonicPalette({
      songPc: 9,
      mode: "minor",
      shapePc: 9,
      capo: 0,
      tuningOffset: 0,
      sevenths: true,
    });
    expect(palette.find((chord) => chord.roman === "i")?.played).toBe("Am7");
    expect(palette.find((chord) => chord.roman === "vii°")?.played).toBe("G#m7b5");
  });
});
