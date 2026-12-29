import { formatChord, type Quality } from "./chord";
import {
  type Mode,
  mod12,
  spellDegree,
  tonicLetter,
  tonicName,
} from "./pitch";

export const SHAPE_IDS = ["G", "C", "D", "E", "A", "B"] as const;
export type ShapeId = (typeof SHAPE_IDS)[number];

type Family = {
  id: ShapeId;
  pc: number;
  label: string;
  /** I–IV–V (or i–iv–V) fall on open cowboy grips. */
  openCadence: Record<Mode, boolean>;
  ease: Record<Mode, number>;
};

export const SHAPE_FAMILIES: readonly Family[] = [
  { id: "G", pc: 7, label: "G shapes", openCadence: { major: true, minor: false }, ease: { major: 5, minor: 1 } },
  { id: "C", pc: 0, label: "C shapes", openCadence: { major: false, minor: false }, ease: { major: 4, minor: 1 } },
  { id: "D", pc: 2, label: "D shapes", openCadence: { major: true, minor: false }, ease: { major: 5, minor: 3 } },
  { id: "E", pc: 4, label: "E shapes", openCadence: { major: false, minor: false }, ease: { major: 3, minor: 5 } },
  { id: "A", pc: 9, label: "A shapes", openCadence: { major: true, minor: true }, ease: { major: 4, minor: 5 } },
  { id: "B", pc: 11, label: "Bm shapes", openCadence: { major: false, minor: false }, ease: { major: 1, minor: 3 } },
];

const MINOR_LABEL: Partial<Record<ShapeId, string>> = {
  E: "Em shapes",
  A: "Am shapes",
  D: "Dm shapes",
  B: "Bm shapes",
  G: "Gm shapes",
};

/** Major keeps the five open families. Minor uses Em, Am, Dm, Bm, and Gm — not a relabeled major key. */
export function familiesFor(mode: Mode): Family[] {
  if (mode === "major") return SHAPE_FAMILIES.filter((family) => family.id !== "B").map((family) => ({ ...family }));
  const order: ShapeId[] = ["E", "A", "D", "B", "G"];
  return order.map((id) => {
    const family = familyById(id);
    return { ...family, label: MINOR_LABEL[id] ?? family.label };
  });
}

export function familyById(id: ShapeId): Family {
  const family = SHAPE_FAMILIES.find((item) => item.id === id);
  if (!family) throw new Error(`Unknown shape family ${id}`);
  return family;
}

/**
 * Capo fret that makes `shapePc` shapes sound as `songPc`,
 * after a uniform tuning offset (half-step down is -1).
 */
export function capoFret(songPc: number, shapePc: number, tuningOffset = 0): number {
  return mod12(songPc - shapePc - tuningOffset);
}

export function shapeScore(capo: number, family: Family, mode: Mode): number {
  const high = capo > 7 ? 50 : capo >= 7 ? 12 : 0;
  const cadence = family.openCadence[mode] ? 0 : 22;
  const noCapo = capo === 0 ? -8 : 0;
  return capo * 10 + high + cadence + noCapo - family.ease[mode];
}

export type CapoOption = {
  shapeId: ShapeId;
  label: string;
  capo: number;
  score: number;
};

export type CapoStyle = "beginner" | "open" | "movement" | "jazzy" | "nocapo";

export function capoOptions(
  songPc: number,
  mode: Mode,
  tuningOffset = 0,
): CapoOption[] {
  return familiesFor(mode)
    .map((family) => {
      const capo = capoFret(songPc, family.pc, tuningOffset);
      return {
        shapeId: family.id,
        label: family.label,
        capo,
        score: shapeScore(capo, family, mode),
      };
    })
    .sort((a, b) => a.score - b.score || a.capo - b.capo || b.shapeId.localeCompare(a.shapeId));
}

export type RankedCapo = CapoOption & { reason: string };

export function recommendCapo(
  songPc: number,
  mode: Mode,
  style: CapoStyle,
  tuningOffset = 0,
  currentCapo = 0,
): RankedCapo[] {
  const families = new Map(familiesFor(mode).map((family) => [family.id, family]));
  const ranked = capoOptions(songPc, mode, tuningOffset)
    .map((option) => {
      const family = families.get(option.shapeId)!;
      let score = option.score;
      if (style === "open") score += family.openCadence[mode] ? -18 : 8;
      if (style === "movement") score = Math.abs(option.capo - currentCapo) * 12 + option.score * 0.15;
      if (style === "jazzy") score += option.capo >= 2 && option.capo <= 5 ? -14 : 6;
      if (style === "nocapo") score = option.capo === 0 ? -80 : option.capo * 8 + 30;
      return { ...option, score, reason: capoReason(style, option, family, mode) };
    })
    .sort((a, b) => a.score - b.score || a.capo - b.capo);
  return ranked;
}

function capoReason(style: CapoStyle, option: CapoOption, family: Family, mode: Mode): string {
  if (style === "nocapo" && option.capo === 0) return "Concert key, no capo.";
  if (style === "nocapo") return `No family sits at the nut. Closest easy shape is capo ${option.capo}.`;
  if (style === "movement") return `Capo ${option.capo} keeps the hand near where it already is.`;
  if (style === "jazzy") return "Mid-neck, with room for sevenths and color.";
  if (style === "open" && family.openCadence[mode]) return "Open chords on the I, IV, and V.";
  if (style === "open") return "As many open strings as this key allows.";
  if (option.capo === 0) return "No capo, and the cowboy chords already fit.";
  if (option.capo <= 4) return "Low capo and an easy shape family.";
  return "Playable, though the capo sits higher.";
}

export function bestCapo(songPc: number, mode: Mode, tuningOffset = 0): CapoOption {
  return capoOptions(songPc, mode, tuningOffset)[0];
}

export function activeShapePlan(
  songPc: number,
  mode: Mode,
  shapeId: ShapeId | "auto",
  style: CapoStyle = "beginner",
  tuningOffset = 0,
): RankedCapo {
  const ranked = recommendCapo(songPc, mode, style, tuningOffset);
  if (shapeId === "auto") return ranked[0];
  return ranked.find((option) => option.shapeId === shapeId) ?? ranked[0];
}

export type DegreeSpec = {
  roman: string;
  rootInterval: number;
  degreeIndex: number;
  quality: Quality;
  bassInterval: number | null;
  bassDegreeIndex: number | null;
};

export const MAJOR_DEGREES: DegreeSpec[] = [
  { roman: "I", rootInterval: 0, degreeIndex: 0, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "ii", rootInterval: 2, degreeIndex: 1, quality: "min", bassInterval: null, bassDegreeIndex: null },
  { roman: "iii", rootInterval: 4, degreeIndex: 2, quality: "min", bassInterval: null, bassDegreeIndex: null },
  { roman: "IV", rootInterval: 5, degreeIndex: 3, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "V", rootInterval: 7, degreeIndex: 4, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "vi", rootInterval: 9, degreeIndex: 5, quality: "min", bassInterval: null, bassDegreeIndex: null },
  { roman: "V/3", rootInterval: 7, degreeIndex: 4, quality: "maj", bassInterval: 11, bassDegreeIndex: 6 },
  { roman: "IV/1", rootInterval: 5, degreeIndex: 3, quality: "maj", bassInterval: 0, bassDegreeIndex: 0 },
];

export const MINOR_DEGREES: DegreeSpec[] = [
  { roman: "i", rootInterval: 0, degreeIndex: 0, quality: "min", bassInterval: null, bassDegreeIndex: null },
  { roman: "ii°", rootInterval: 2, degreeIndex: 1, quality: "dim", bassInterval: null, bassDegreeIndex: null },
  { roman: "III", rootInterval: 3, degreeIndex: 2, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "iv", rootInterval: 5, degreeIndex: 3, quality: "min", bassInterval: null, bassDegreeIndex: null },
  { roman: "V", rootInterval: 7, degreeIndex: 4, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "VI", rootInterval: 8, degreeIndex: 5, quality: "maj", bassInterval: null, bassDegreeIndex: null },
  { roman: "vii°", rootInterval: 11, degreeIndex: 6, quality: "dim", bassInterval: null, bassDegreeIndex: null },
  { roman: "V/3", rootInterval: 7, degreeIndex: 4, quality: "maj", bassInterval: 11, bassDegreeIndex: 6 },
  { roman: "iv/1", rootInterval: 5, degreeIndex: 3, quality: "min", bassInterval: 0, bassDegreeIndex: 0 },
];

export function degreesFor(mode: Mode): DegreeSpec[] {
  return mode === "major" ? MAJOR_DEGREES : MINOR_DEGREES;
}

export function degreeSymbol(tonicPc: number, mode: Mode, degree: DegreeSpec): string {
  const letter = tonicLetter(mode, tonicPc);
  const root = spellDegree(letter, tonicPc, degree.degreeIndex, degree.rootInterval);
  const quality = degree.quality;
  if (degree.bassInterval == null || degree.bassDegreeIndex == null) {
    return formatChord(root, quality, null);
  }
  const bass = spellDegree(letter, tonicPc, degree.bassDegreeIndex, degree.bassInterval);
  return formatChord(root, quality, bass);
}

export type PaletteChord = {
  roman: string;
  played: string;
  sounding: string;
  playedPc: number;
  soundingPc: number;
};

export function withSevenths(degree: DegreeSpec, mode: Mode): DegreeSpec {
  const dominant = degree.roman === "V" || degree.roman.startsWith("V/");
  let quality = degree.quality;
  if (dominant && quality === "maj") quality = "7";
  else if (quality === "maj") quality = "maj7";
  else if (quality === "min") quality = "m7";
  else if (quality === "dim") quality = "m7b5";
  if (mode === "major" && degree.roman === "vii°") quality = "m7b5";
  return { ...degree, quality };
}

export function performanceLine(sounding: string, shapeLabel: string, capo: number): string {
  const shape = shapeLabel.replace(/ shapes$/, "");
  return `Sounds ${sounding} · Play ${shape} shape · Capo ${capo}`;
}

export function diatonicPalette(input: {
  songPc: number;
  mode: Mode;
  shapePc: number;
  capo: number;
  tuningOffset: number;
  sevenths?: boolean;
}): PaletteChord[] {
  return degreesFor(input.mode).map((spec) => {
    const degree = input.sevenths ? withSevenths(spec, input.mode) : spec;
    const played = degreeSymbol(input.shapePc, input.mode, degree);
    const sounding = degreeSymbol(
      mod12(input.shapePc + input.capo + input.tuningOffset),
      input.mode,
      degree,
    );
    return {
      roman: degree.roman,
      played,
      sounding,
      playedPc: mod12(input.shapePc + degree.rootInterval),
      soundingPc: mod12(input.shapePc + input.capo + input.tuningOffset + degree.rootInterval),
    };
  });
}

export function shapeKeyName(shapeId: ShapeId, mode: Mode): string {
  return `${tonicName(mode, familyById(shapeId).pc)} ${mode === "major" ? "shapes" : "minor shapes"}`;
}
