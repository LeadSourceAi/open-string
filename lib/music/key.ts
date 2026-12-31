import type { ParsedChord } from "./chord";
import { keyName, type Mode, mod12 } from "./pitch";

export type DetectedKey = {
  pc: number;
  mode: Mode;
  score: number;
};

export type KeyRead = DetectedKey & {
  confidence: "Low" | "Fair" | "High";
  note: string;
};

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

/** Guess a key from chord symbols the player typed. */
export function describeKey(chords: ParsedChord[]): KeyRead {
  if (chords.length === 0) {
    return {
      pc: 0,
      mode: "major",
      score: 0,
      confidence: "Low",
      note: "Type a few chords and the key is guessed from them.",
    };
  }
  const ranked: DetectedKey[] = [];
  for (let pc = 0; pc < 12; pc += 1) {
    for (const mode of ["major", "minor"] as const) {
      ranked.push({ pc, mode, score: scoreKey(pc, mode, chords) });
    }
  }
  ranked.sort((a, b) => b.score - a.score);
  const best = ranked[0] ?? { pc: 0, mode: "major" as const, score: 0 };
  const gap = best.score - (ranked[1]?.score ?? best.score);
  const confidence = chords.length < 3 || gap < 2 ? "Low" : gap < 5 ? "Fair" : "High";
  const name = keyName(best.mode, best.pc);
  const note =
    confidence === "High"
      ? `The chords point clearly at ${name}.`
      : confidence === "Fair"
        ? `${name} is a likely fit.`
        : "More than one key fits.";
  return { ...best, confidence, note };
}

export function scoreKey(pc: number, mode: Mode, chords: ParsedChord[]): number {
  const scale = mode === "major" ? MAJOR_SCALE : MINOR_SCALE;
  let score = 0;
  chords.forEach((chord, index) => {
    const rel = mod12(chord.rootPc - pc);
    if (scale.includes(rel)) score += 2;
    else if (mode === "minor" && rel === 11) score += 2;
    else score -= 2;
    if (rel === 0 && mode === "major" && chord.quality === "maj") score += 3;
    if (rel === 0 && mode === "minor" && (chord.quality === "min" || chord.quality === "m7")) score += 3;
    if (index === 0 && rel === 0) score += 3;
    if (index === chords.length - 1 && rel === 0) score += 2;
  });
  return score;
}
