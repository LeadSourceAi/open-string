import { activeShapePlan, degreeSymbol, degreesFor, familyById, type CapoStyle, type ShapeId } from "./capo";
import { parseChordSymbol, transposeChordSymbol, type Quality } from "./chord";
import { type Mode, mod12 } from "./pitch";
import { featuredVoicing } from "./vibe-palette";
import { TUNINGS, tuningById, uniformOffset, type Tuning, type TuningId } from "./tunings";
import { primaryStandardVoicing, type Voicing } from "./voicing";

export type TuningKeyChord = {
  roman: string;
  fingered: string;
  sounding: string;
  voicing: Voicing;
};

export type TuningKeyPlan = {
  tuningId: TuningId;
  name: string;
  capo: number;
  badge: string;
  native: boolean;
  score: number;
  /** Another honest way, e.g. "Also Capo 5 · D shapes". */
  alternate: string | null;
  chords: TuningKeyChord[];
};

type Home = {
  pc: number;
  label: string;
  ease: number;
  native?: boolean;
};

const HOMES: Partial<Record<TuningId, Home[]>> = {
  "drop-d": [
    { pc: 7, label: "G shapes", ease: 5 },
    { pc: 2, label: "D shapes", ease: 5 },
  ],
  "double-drop-d": [
    { pc: 7, label: "G shapes", ease: 5 },
    { pc: 2, label: "D shapes", ease: 5 },
  ],
  dadgad: [
    { pc: 7, label: "G shapes", ease: 4 },
    { pc: 2, label: "D shapes", ease: 4 },
  ],
  "open-d": [{ pc: 2, label: "open D", ease: 6, native: true }],
  "open-g": [{ pc: 7, label: "open G", ease: 6, native: true }],
  "open-e": [{ pc: 4, label: "open E", ease: 6, native: true }],
  "open-c": [{ pc: 0, label: "open C", ease: 6, native: true }],
  facgce: [{ pc: 5, label: "F shapes", ease: 5 }],
  daeace: [{ pc: 2, label: "D shapes", ease: 4 }],
};

function capoScore(capo: number, ease: number): number {
  const high = capo > 7 ? 50 : capo >= 7 ? 12 : 0;
  const noCapo = capo === 0 ? -20 : 0;
  return capo * 10 + high + noCapo - ease * 3;
}

function shape(
  id: string,
  symbol: string,
  frets: number[],
  fingers?: number[],
  barreFret?: number,
): Voicing {
  return {
    id,
    symbol,
    frets,
    fingers: fingers ?? frets.map((fret) => (fret > 0 ? 1 : 0)),
    barre: barreFret != null && barreFret > 0 ? { fret: barreFret, from: 0, to: 5 } : undefined,
    vibes: ["open"],
    hint: "",
  };
}

function majorBarre(prefix: string, symbol: string, fret: number): Voicing {
  if (fret === 0) return shape(`${prefix}-0`, symbol, [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]);
  return shape(`${prefix}-${fret}`, symbol, Array(6).fill(fret), [1, 1, 1, 1, 1, 1], fret);
}

/** Open D and Open E: the major 3rd lives on the G/F# string. */
function minorOpenDE(prefix: string, symbol: string, fret: number): Voicing {
  if (fret <= 0) {
    return shape(`${prefix}-m0`, symbol, [0, 0, 3, -1, 0, 3], [0, 0, 1, 0, 0, 2]);
  }
  return shape(`${prefix}-m${fret}`, symbol, [fret, fret, fret, fret - 1, fret, fret], [2, 3, 4, 1, 3, 2]);
}

function dimOpenDE(prefix: string, symbol: string, fret: number): Voicing {
  return shape(
    `${prefix}-dim${fret}`,
    symbol,
    [fret, fret - 1, fret, fret - 1, fret - 1, fret],
    [2, 1, 3, 1, 1, 4],
  );
}

/** Open C: the major 3rd is the high E string, fifths are the G strings. */
function minorOpenC(prefix: string, symbol: string, fret: number): Voicing {
  if (fret <= 0) return shape(`${prefix}-m0`, symbol, [0, 8, 3, 0, 0, -1], [0, 3, 1, 0, 0, 0]);
  return shape(`${prefix}-m${fret}`, symbol, [fret, fret, fret, fret, fret, fret - 1], [2, 2, 2, 2, 2, 1]);
}

function dimOpenC(prefix: string, symbol: string, fret: number): Voicing {
  return shape(
    `${prefix}-dim${fret}`,
    symbol,
    [fret, fret - 1, fret, fret - 1, fret, fret - 1],
    [2, 1, 3, 1, 4, 1],
  );
}

const LIBRARY: Record<string, Record<string, number[]>> = {
  "drop-d": {
    G: [5, -1, 0, 0, 0, 3],
    Gadd9: [5, -1, 0, 2, 0, 3],
    D: [0, 0, 0, 2, 3, 2],
    D5: [0, 0, 0, 2, 3, -1],
    Dsus2: [0, 0, 0, 2, 3, 0],
    Dadd4: [0, 0, 0, 0, 3, 2],
    A: [-1, 0, 2, 2, 2, 0],
    Asus2: [-1, 0, 2, 2, 0, 0],
    Em: [2, 2, 2, 0, 0, 0],
    C: [-1, 3, 2, 0, 1, 0],
    Am: [-1, 0, 2, 2, 1, 0],
    Bm: [-1, 2, 4, 4, 3, 2],
    "F#m": [4, 4, 4, 2, 2, 2],
  },
  "double-drop-d": {
    G: [5, -1, 0, 0, 0, 0],
    D: [0, 0, 0, 2, 3, 4],
    D5: [0, 0, 0, 2, 3, -1],
    Dsus2: [0, 0, 0, 2, 3, 2],
    A: [-1, 0, 2, 2, 2, 2],
    Em7: [2, 2, 2, 0, 0, 0],
    Em: [-1, -1, 2, 0, 0, -1],
    Am: [-1, 0, -1, 5, 5, -1],
    Bm: [-1, 2, 0, -1, 0, 0],
    C: [-1, 3, -1, 0, -1, 2],
    "F#m": [4, 4, 4, 2, 2, 4],
  },
  dadgad: {
    G: [5, 2, 0, 0, 2, 0],
    Gsus2: [5, 5, 0, 0, 0, 0],
    Dsus4: [0, 0, 0, 0, 0, 0],
    D5: [0, 0, 0, -1, 0, 0],
    D: [0, 0, 0, -1, 0, 4],
    Cadd9: [-1, 3, 2, 0, 3, 0],
    C: [-1, 3, -1, 0, -1, 2],
    A7sus4: [7, 0, 2, 0, 0, 0],
    A: [-1, 0, 2, 6, 0, 2],
    Am: [-1, 0, -1, 5, 0, -1],
    Bm: [-1, 2, 0, -1, -1, 0],
    Em: [-1, -1, 2, 0, -1, 2],
    "F#m": [4, 4, -1, 2, 4, 4],
  },
  "open-g": {
    "G/D": [0, 0, 0, 0, 0, 0],
    G: [5, 0, 0, 0, 0, 0],
    A: [7, 2, 2, 2, 2, 2],
    "C/G": [5, 5, 5, 5, 5, 5],
    "D/A": [7, 7, 7, 7, 7, 7],
    Em: [2, 0, 2, 0, 0, 2],
    "Gm/D": [0, 3, 0, 0, -1, 0],
    Gm: [5, 3, 0, 0, -1, 0],
    Am: [-1, -1, -1, 2, 1, 2],
    Bm: [-1, 4, 4, 4, 3, 4],
  },
  facgce: {
    Fmaj9: [0, 0, 0, 0, 0, 0],
    F: [0, 0, 0, -1, 0, -1],
    C: [-1, -1, 0, 0, 0, 0],
    Am7: [-1, 0, 0, 0, 0, 0],
    G: [2, 2, 2, 0, -1, 3],
    Gm: [2, 1, -1, 0, -1, -1],
    Bb: [5, 5, -1, -1, 5, -1],
    Dm: [-1, 5, -1, -1, 5, 5],
  },
  daeace: {
    Dmaj7sus2: [0, 0, 0, 0, 0, 0],
    G: [-1, -1, 3, 2, -1, 3],
    A: [-1, 0, 0, 0, 0, 0],
    Em: [-1, -1, 0, -1, 3, 3],
    Bm: [-1, -1, -1, 2, 1, 2],
    C: [-1, 3, 0, -1, -1, 0],
    "F#m7": [4, 0, 0, 0, 0, 2],
  },
};

function libraryVoicing(tuningId: string, symbol: string): Voicing | null {
  const frets = LIBRARY[tuningId]?.[symbol];
  if (!frets) return null;
  return shape(`${tuningId}-${symbol}`, symbol, frets);
}

function openFamilyVoicing(
  tuningId: "open-d" | "open-e" | "open-c",
  interval: number,
  quality: Quality,
  symbol: string,
): Voicing | null {
  if (interval < 0 || interval > 12) return null;
  if (tuningId === "open-c") {
    if (quality === "maj") return majorBarre("open-c", symbol, interval);
    if (quality === "min") return minorOpenC("open-c", symbol, interval);
    if (quality === "dim" && interval > 0) return dimOpenC("open-c", symbol, interval);
    return null;
  }
  const prefix = tuningId;
  if (quality === "maj") return majorBarre(prefix, symbol, interval);
  if (quality === "min") return minorOpenDE(prefix, symbol, interval);
  if (quality === "dim" && interval > 0) return dimOpenDE(prefix, symbol, interval);
  return null;
}

function sameRootFallback(tuningId: string, symbol: string): Voicing | null {
  const parsed = parseChordSymbol(symbol);
  const table = LIBRARY[tuningId];
  if (!parsed || !table) return null;
  const entry = Object.entries(table).find(([name]) => parseChordSymbol(name)?.rootPc === parsed.rootPc);
  if (!entry) return null;
  return shape(`${tuningId}-${entry[0]}`, entry[0], entry[1]);
}

function voicingFor(tuningId: TuningId, symbol: string, interval: number, quality: Quality): Voicing | null {
  if (tuningId === "open-d" || tuningId === "open-e" || tuningId === "open-c") {
    return openFamilyVoicing(tuningId, interval, quality, symbol);
  }
  return (
    libraryVoicing(tuningId, symbol) ??
    sameRootFallback(tuningId, symbol) ??
    (tuningId === "standard" || tuningId === "half-step" ? primaryStandardVoicing(symbol) : null)
  );
}

function chooseHome(tuningId: TuningId, songPc: number): { home: Home; capo: number; alternate: string | null } | null {
  const homes = HOMES[tuningId];
  if (!homes?.length) return null;
  const ranked = homes
    .map((home) => ({ home, capo: mod12(songPc - home.pc), score: capoScore(mod12(songPc - home.pc), home.ease) }))
    .sort((a, b) => a.score - b.score || a.capo - b.capo);
  const best = ranked[0];
  const other = ranked.find((item) => item.home.pc !== best.home.pc && item.capo <= 7);
  return {
    home: best.home,
    capo: best.capo,
    alternate: other ? `Also Capo ${other.capo} · ${other.home.label}` : null,
  };
}

function pushChord(
  chords: TuningKeyChord[],
  roman: string,
  fingered: string,
  voicing: Voicing,
  capo: number,
  mode: Mode,
  songPc: number,
) {
  chords.push({
    roman,
    fingered,
    sounding: transposeChordSymbol(fingered, capo, mode, songPc),
    voicing: { ...voicing, symbol: fingered },
  });
}

function standardPlan(
  songPc: number,
  mode: Mode,
  offset: number,
  shapeId: ShapeId | "auto" = "auto",
  style: CapoStyle = "beginner",
): TuningKeyPlan {
  const tuningId: TuningId = offset === 0 ? "standard" : "half-step";
  const tuning = tuningById(tuningId);
  // Same pick as the Wheel tab, so both tabs give the same answer for Standard.
  const choice = activeShapePlan(songPc, mode, shapeId, style, offset);
  const shapePc = familyById(choice.shapeId).pc;
  const main = degreesFor(mode).filter((degree) => degree.bassInterval == null);
  const chords: TuningKeyChord[] = [];
  for (const degree of main) {
    const fingered = degreeSymbol(shapePc, mode, degree);
    const grip = primaryStandardVoicing(fingered);
    if (!grip) continue;
    pushChord(chords, degree.roman, grip.symbol, grip, choice.capo + offset, mode, songPc);
  }
  for (const degree of main) {
    if (!["I", "IV", "V", "vi", "i", "iv"].includes(degree.roman)) continue;
    const straight = degreeSymbol(shapePc, mode, degree);
    const lush = featuredVoicing(straight, "open");
    if (!lush || lush.symbol === straight || chords.some((chord) => chord.fingered === lush.symbol)) continue;
    pushChord(chords, "Color", lush.symbol, lush, choice.capo + offset, mode, songPc);
  }
  return {
    tuningId,
    name: tuning.name,
    capo: choice.capo,
    badge: `${tuning.name} · Capo ${choice.capo} · ${choice.label}`,
    native: false,
    score: capoScore(choice.capo, 5) + (offset === 0 ? 0 : 2),
    alternate: null,
    chords,
  };
}

function tuningPlan(tuning: Tuning, songPc: number, mode: Mode): TuningKeyPlan | null {
  const tuningId = tuning.id as TuningId;
  if (!TUNINGS.some((item) => item.id === tuning.id)) return null;
  const chosen = chooseHome(tuningId, songPc);
  if (!chosen) return null;
  const main = degreesFor(mode).filter((degree) => degree.bassInterval == null);
  const chords: TuningKeyChord[] = [];
  const used = new Set<string>();
  for (const degree of main) {
    const fingered = degreeSymbol(chosen.home.pc, mode, degree);
    const grip = voicingFor(tuningId, fingered, degree.rootInterval, degree.quality);
    if (!grip) continue;
    used.add(fingered);
    used.add(grip.symbol);
    pushChord(chords, degree.roman, grip.symbol, grip, chosen.capo, mode, songPc);
  }
  for (const extra of tuning.chords) {
    if (used.has(extra.symbol) || chords.length >= main.length + 3) continue;
    if (chords.some((chord) => chord.fingered === extra.symbol)) continue;
    used.add(extra.symbol);
    pushChord(chords, "Color", extra.symbol, extra, chosen.capo, mode, songPc);
  }
  const native = chosen.capo === 0 && chosen.home.native === true;
  return {
    tuningId,
    name: tuning.name,
    capo: chosen.capo,
    badge: `${tuning.name} · Capo ${chosen.capo}${chosen.home.label ? ` · ${chosen.home.label}` : ""}${native ? " (native!)" : ""}`,
    native,
    score: capoScore(chosen.capo, chosen.home.ease),
    alternate: chosen.alternate,
    chords,
  };
}

export function plansForKey(
  songPc: number,
  mode: Mode,
  shapeId: ShapeId | "auto" = "auto",
  style: CapoStyle = "beginner",
): TuningKeyPlan[] {
  const plans: TuningKeyPlan[] = [
    standardPlan(songPc, mode, 0, shapeId, style),
    standardPlan(songPc, mode, -1, shapeId, style),
  ];
  for (const tuning of TUNINGS) {
    if (uniformOffset(tuning) != null) continue;
    const plan = tuningPlan(tuning, songPc, mode);
    if (plan) plans.push(plan);
  }
  return plans.sort((a, b) => a.score - b.score || a.capo - b.capo || a.name.localeCompare(b.name));
}

export function planById(plans: TuningKeyPlan[], id: TuningId): TuningKeyPlan | undefined {
  return plans.find((plan) => plan.tuningId === id);
}
