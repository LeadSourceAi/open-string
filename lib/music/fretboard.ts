import { analyzeChord, rankInterpretations, symbolFromAnalysis } from "./analyze";
import { formatChord, type Quality } from "./chord";
import { FLAT_NAMES, type Mode, mod12, pcOf, soundingMidis } from "./pitch";
import type { Barre, Voicing } from "./voicing";

/** Guitar spelling: Bb and Eb, not A# and D#. Matches “capo 3 sounds G C F Bb D G”. */
export const GUITAR_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;

const TONES: Record<Quality, { required: number[]; optional: number[] }> = {
  maj: { required: [0, 4], optional: [7] },
  min: { required: [0, 3], optional: [7] },
  dim: { required: [0, 3, 6], optional: [] },
  aug: { required: [0, 4, 8], optional: [] },
  "5": { required: [0, 7], optional: [] },
  sus2: { required: [0, 2, 7], optional: [] },
  sus4: { required: [0, 5, 7], optional: [] },
  "7sus4": { required: [0, 5, 10], optional: [7] },
  "7": { required: [0, 4, 10], optional: [7] },
  maj7: { required: [0, 4, 11], optional: [7] },
  m7: { required: [0, 3, 10], optional: [7] },
  m7b5: { required: [0, 3, 6, 10], optional: [] },
  dim7: { required: [0, 3, 6, 9], optional: [] },
  add9: { required: [0, 4, 2], optional: [7] },
  madd9: { required: [0, 3, 2], optional: [7] },
  add4: { required: [0, 4, 5], optional: [7, 2] },
  "6": { required: [0, 4, 7, 9], optional: [] },
  "6/9": { required: [0, 4, 7, 9, 2], optional: [] },
  "9": { required: [0, 4, 10, 2], optional: [7] },
  maj9: { required: [0, 4, 11, 2], optional: [7] },
  m9: { required: [0, 3, 10, 2], optional: [7] },
  maj7sus2: { required: [0, 2, 11], optional: [7] },
};

const INTERVAL_NAMES = ["1", "b2", "2", "b3", "3", "4", "b5", "5", "#5", "6", "b7", "7"];

export type Difficulty = "Easy" | "Moderate" | "Stretch";

export function pitchNames(midi: readonly number[], flats = false): string[] {
  const names = flats ? FLAT_NAMES : GUITAR_NAMES;
  return midi.map((note) => names[pcOf(note)]);
}

/** “Standard · capo 3 → sounds G C F Bb D G”. Capo 0 names the open strings only. */
export function capoEffectLine(name: string, midi: readonly number[], capo: number, flats = false): string {
  const tuned = pitchNames(midi, flats).join(" ");
  if (capo <= 0) return `${name} · ${tuned}`;
  const sounded = pitchNames(
    midi.map((note) => note + capo),
    flats,
  ).join(" ");
  return `${name} · capo ${capo} → sounds ${sounded}`;
}

export function intervalLabel(notePc: number, rootPc: number): string {
  return INTERVAL_NAMES[mod12(notePc - rootPc)];
}

export type VoicingGoal = "easiest" | "open" | "fingerpicking" | "strumming" | "leading" | "jazz";

export function goalScore(frets: readonly number[], goal: VoicingGoal, previous?: readonly number[]): number {
  const base = difficultyOf(frets).score;
  const opens = frets.filter((fret) => fret === 0).length;
  const sounding = frets.filter((fret) => fret >= 0).length;
  const fretted = frets.filter((fret) => fret > 0);
  const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
  if (goal === "open") return base - opens * 5;
  if (goal === "fingerpicking") return span * 6 + Math.abs(sounding - 4) * 3 + base * 0.2;
  if (goal === "strumming") return (6 - sounding) * 8 + base * 0.3;
  if (goal === "jazz") return base + (opens >= 4 ? 8 : 0) + (span <= 2 ? -4 : 0);
  if (goal === "leading" && previous && previous.length === frets.length) {
    let motion = 0;
    frets.forEach((fret, index) => {
      const prior = previous[index] ?? -1;
      if (fret < 0 || prior < 0) motion += 2;
      else motion += Math.abs(fret - prior);
    });
    return motion * 4 + base * 0.15;
  }
  return base;
}

export function difficultyOf(frets: readonly number[]): { score: number; label: Difficulty } {
  const fretted = frets.filter((fret) => fret > 0);
  const opens = frets.filter((fret) => fret === 0).length;
  const mutes = frets.filter((fret) => fret < 0).length;
  if (fretted.length === 0) return { score: Math.max(0, 4 - opens), label: "Easy" };
  const span = Math.max(...fretted) - Math.min(...fretted);
  const position = Math.min(...fretted);
  const barre = detectBarre(frets);
  const sounding = frets.filter((fret) => fret >= 0).length;
  const score =
    span * 6 +
    Math.max(0, position - 1) * 2 +
    mutes * 6 -
    opens -
    sounding +
    (barre ? 8 : 0);
  const label: Difficulty = score <= 10 ? "Easy" : score <= 22 ? "Moderate" : "Stretch";
  return { score, label };
}

export function ringsOpen(frets: readonly number[], ringStrings: readonly number[]): boolean {
  return ringStrings.every((index) => frets[index] === 0);
}

export type SearchArgs = {
  openMidi: readonly number[];
  capo?: number;
  rootPc: number;
  quality: Quality;
  bassPc?: number;
  /** String indexes that must stay open (fret 0), low string first. */
  ringOpen?: readonly number[];
  limit?: number;
  maxSpan?: number;
};

/**
 * Every returned grip sounds as the requested chord on these exact string pitches.
 * Frets are relative to the capo: 0 is the capo (or the nut when capo is 0).
 */
export function searchVoicings(args: SearchArgs): Voicing[] {
  const capo = args.capo ?? 0;
  const bassPc = args.bassPc ?? args.rootPc;
  const limit = args.limit ?? 8;
  const maxSpan = args.maxSpan ?? 4;
  const tones = TONES[args.quality];
  if (!tones || args.openMidi.length < 6) return [];
  const allowed = new Set([...tones.required, ...tones.optional].map((interval) => mod12(args.rootPc + interval)));
  const ring = new Set(args.ringOpen ?? []);
  const options = args.openMidi.slice(0, 6).map((midi, index) => {
    const openPc = mod12(midi + capo);
    const frets: number[] = [];
    for (let fret = 0; fret <= 12; fret += 1) {
      if (allowed.has(mod12(openPc + fret))) frets.push(fret);
    }
    if (ring.has(index)) return frets.includes(0) ? [0] : [];
    return [-1, ...frets];
  });
  if (options.some((choices) => choices.length === 0)) return [];

  const found: Voicing[] = [];
  const frets = [-1, -1, -1, -1, -1, -1];

  function visit(index: number, minFret: number, maxFret: number) {
    if (index === 6) {
      const voicing = accept(frets, args, capo, bassPc, tones, maxSpan);
      if (voicing) found.push(voicing);
      return;
    }
    for (const fret of options[index]!) {
      let nextMin = minFret;
      let nextMax = maxFret;
      if (fret > 0) {
        nextMin = Math.min(minFret, fret);
        nextMax = Math.max(maxFret, fret);
        if (nextMax - nextMin > maxSpan) continue;
      }
      frets[index] = fret;
      visit(index + 1, nextMin, nextMax);
    }
  }

  visit(0, 99, 0);
  found.sort((a, b) => difficultyOf(a.frets).score - difficultyOf(b.frets).score);
  const seen = new Set<string>();
  const unique: Voicing[] = [];
  for (const voicing of found) {
    const key = voicing.frets.join(".");
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(voicing);
    if (unique.length >= limit) break;
  }
  return unique;
}

function accept(
  frets: readonly number[],
  args: SearchArgs,
  capo: number,
  bassPc: number,
  tones: { required: number[]; optional: number[] },
  maxSpan: number,
): Voicing | null {
  const sounding = frets.filter((fret) => fret >= 0);
  if (sounding.length < 3) return null;
  const fretted = frets.filter((fret) => fret > 0);
  if (fretted.length > 0 && Math.max(...fretted) - Math.min(...fretted) > maxSpan) return null;
  const midis = soundingMidis(args.openMidi, frets, capo).filter((midi): midi is number => midi != null);
  const bass = pcOf(Math.min(...midis));
  if (bass !== mod12(bassPc)) return null;
  const intervals = new Set(midis.map((midi) => mod12(pcOf(midi) - args.rootPc)));
  if (!tones.required.every((interval) => intervals.has(interval))) return null;
  const analyzed = analyzeChord(midis);
  if (!analyzed || analyzed.rootPc !== mod12(args.rootPc) || analyzed.quality !== args.quality) return null;
  if (analyzed.bassPc !== mod12(bassPc)) return null;
  const laid = layFingers(frets);
  const hard = difficultyOf(frets);
  const rootName = GUITAR_NAMES[mod12(args.rootPc)];
  const bassName = mod12(bassPc) === mod12(args.rootPc) ? null : GUITAR_NAMES[mod12(bassPc)];
  return {
    id: `search-${args.quality}-${frets.join(".")}`,
    symbol: formatChord(rootName, args.quality, bassName),
    frets: [...frets],
    fingers: laid.fingers,
    barre: laid.barre,
    vibes: vibeTags(frets, args.quality),
    hint: hard.label === "Easy" ? "Easy grip on these strings" : `${hard.label} grip · span ${spanOf(frets)}`,
  };
}

function vibeTags(frets: readonly number[], quality: Quality): Array<"open" | "jazzy"> {
  const tags: Array<"open" | "jazzy"> = [];
  const fretted = frets.filter((fret) => fret > 0);
  const max = fretted.length ? Math.max(...fretted) : 0;
  if (frets.some((fret) => fret === 0) && max <= 5) tags.push("open");
  if (quality !== "maj" && quality !== "min" && quality !== "5") tags.push("jazzy");
  return tags;
}

function spanOf(frets: readonly number[]): number {
  const fretted = frets.filter((fret) => fret > 0);
  if (fretted.length === 0) return 0;
  return Math.max(...fretted) - Math.min(...fretted);
}

export function detectBarre(frets: readonly number[]): Barre | undefined {
  const used = frets.filter((fret) => fret > 0);
  if (used.length < 2) return undefined;
  const fret = Math.min(...used);
  const at: number[] = [];
  frets.forEach((value, index) => {
    if (value === fret) at.push(index);
  });
  if (at.length < 2) return undefined;
  const from = at[0]!;
  const to = at[at.length - 1]!;
  for (let index = from; index <= to; index += 1) {
    if (frets[index]! < fret) return undefined;
  }
  if (to - from < 2 && at.length < 3) return undefined;
  return { fret, from, to };
}

export function layFingers(frets: readonly number[]): { fingers: number[]; barre?: Barre } {
  const barre = detectBarre(frets);
  const fingers = frets.map(() => 0);
  if (barre) {
    for (let index = barre.from; index <= barre.to; index += 1) {
      if (frets[index] === barre.fret) fingers[index] = 1;
    }
  }
  const higher = [...new Set(frets.filter((fret, index) => fret > 0 && fingers[index] === 0))].sort((a, b) => a - b);
  const fingerFor = new Map<number, number>();
  higher.forEach((fret, index) => fingerFor.set(fret, Math.min(4, index + (barre ? 2 : 1))));
  frets.forEach((fret, index) => {
    if (fret > 0 && fingers[index] === 0) fingers[index] = fingerFor.get(fret) ?? 0;
  });
  return { fingers, barre };
}

export type NamedChord = {
  symbol: string;
  rootPc: number;
  quality: Quality;
  bassPc: number;
};

/** Chord names you are actually playing, best match first. */
export function identifyFrets(
  openMidi: readonly number[],
  frets: readonly number[],
  capo = 0,
  mode: Mode = "major",
  tonicPc = 0,
): NamedChord[] {
  const midis = soundingMidis(openMidi, frets, capo).filter((midi): midi is number => midi != null);
  return rankInterpretations(midis).slice(0, 4).map((item) => ({
    symbol: symbolFromAnalysis(item, mode, tonicPc),
    rootPc: item.rootPc,
    quality: item.quality,
    bassPc: item.bassPc,
  }));
}
