import { formatChord, type Quality } from "./chord";
import { type Mode, mod12, pcOf, spellPcInKey } from "./pitch";

type Template = {
  quality: Quality;
  required: number[];
  optional: number[];
};

/**
 * More specific templates are listed first only for readability.
 * Selection uses the required-tone count, then whether the bass is the root.
 * Any pitch class that is neither required nor optional rejects the template,
 * so a G6 is not also reported as a plain G.
 */
const TEMPLATES: Template[] = [
  { quality: "maj9", required: [0, 4, 11, 2], optional: [7] },
  { quality: "m9", required: [0, 3, 10, 2], optional: [7] },
  { quality: "9", required: [0, 4, 10, 2], optional: [7] },
  { quality: "6/9", required: [0, 4, 7, 9, 2], optional: [] },
  { quality: "maj7sus2", required: [0, 2, 11], optional: [7] },
  { quality: "m7b5", required: [0, 3, 6, 10], optional: [] },
  { quality: "dim7", required: [0, 3, 6, 9], optional: [] },
  { quality: "7sus4", required: [0, 5, 10], optional: [7] },
  { quality: "maj7", required: [0, 4, 11], optional: [7] },
  { quality: "m7", required: [0, 3, 10], optional: [7] },
  { quality: "7", required: [0, 4, 10], optional: [7] },
  { quality: "add4", required: [0, 4, 5], optional: [7, 2] },
  { quality: "6", required: [0, 4, 7, 9], optional: [] },
  { quality: "add9", required: [0, 4, 2], optional: [7] },
  { quality: "madd9", required: [0, 3, 2], optional: [7] },
  { quality: "dim", required: [0, 3, 6], optional: [] },
  { quality: "aug", required: [0, 4, 8], optional: [] },
  { quality: "sus2", required: [0, 2, 7], optional: [] },
  { quality: "sus4", required: [0, 5, 7], optional: [] },
  { quality: "min", required: [0, 3], optional: [7] },
  { quality: "maj", required: [0, 4], optional: [7] },
  { quality: "5", required: [0, 7], optional: [] },
];

export type AnalyzedChord = {
  rootPc: number;
  quality: Quality;
  bassPc: number;
};

function matches(intervals: Set<number>, template: Template): boolean {
  for (const interval of template.required) {
    if (!intervals.has(interval)) return false;
  }
  for (const interval of intervals) {
    if (interval === 0) continue;
    if (!template.required.includes(interval) && !template.optional.includes(interval)) {
      return false;
    }
  }
  return true;
}

export function rankInterpretations(midis: readonly number[]): Array<AnalyzedChord & { score: number }> {
  if (midis.length === 0) return [];
  const bassPc = pcOf(Math.min(...midis));
  const pcs = [...new Set(midis.map(pcOf))];
  const found: Array<AnalyzedChord & { score: number }> = [];

  for (const rootPc of pcs) {
    const intervals = new Set(pcs.map((pc) => mod12(pc - rootPc)));
    for (const template of TEMPLATES) {
      if (!matches(intervals, template)) continue;
      // Bass-in-the-root outweighs one extra color tone, so Am is not renamed C6
      // and Em is not renamed G6. A real G6 still wins when G is the lowest note.
      const score = template.required.length * 10 + (rootPc === bassPc ? 25 : 0);
      found.push({ rootPc, quality: template.quality, bassPc, score });
    }
  }

  found.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  return found.filter((item) => {
    const key = `${item.rootPc}:${item.quality}:${item.bassPc}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function analyzeChord(midis: readonly number[]): AnalyzedChord | null {
  const best = rankInterpretations(midis)[0];
  if (!best) return null;
  return { rootPc: best.rootPc, quality: best.quality, bassPc: best.bassPc };
}

export function symbolFromAnalysis(
  chord: AnalyzedChord,
  mode: Mode,
  tonicPc: number,
): string {
  const rootName = spellPcInKey(chord.rootPc, mode, tonicPc);
  const bassPc = chord.bassPc;
  const bassName =
    bassPc === chord.rootPc ? null : spellPcInKey(bassPc, mode, tonicPc);
  return formatChord(rootName, chord.quality, bassName);
}
