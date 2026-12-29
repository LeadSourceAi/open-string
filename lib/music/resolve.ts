import { analyzeChord, symbolFromAnalysis } from "./analyze";
import { parseChordSymbol, type Quality } from "./chord";
import { difficultyOf, ringsOpen, searchVoicings } from "./fretboard";
import { type Mode, soundingMidis } from "./pitch";
import { type Tuning, uniformOffset } from "./tunings";
import {
  alternativesFor,
  primaryStandardVoicing,
  standardCandidates,
  vibeAllows,
  type Vibe,
  type Voicing,
} from "./voicing";

export function sameSymbol(a: string, b: string): boolean {
  const left = parseChordSymbol(a);
  const right = parseChordSymbol(b);
  if (!left || !right) return false;
  return (
    left.rootPc === right.rootPc &&
    left.quality === right.quality &&
    (left.bassPc ?? left.rootPc) === (right.bassPc ?? right.rootPc)
  );
}

export function bestGrip(
  symbol: string,
  tuning: Tuning,
  preferStandardShapes: boolean,
  ringOpen: readonly number[] = [],
): Voicing | null {
  const choices = gripChoices(symbol, tuning, "all", preferStandardShapes, ringOpen);
  if (ringOpen.length > 0) return choices[0] ?? null;
  if (!preferStandardShapes && (uniformOffset(tuning) === null || tuning.custom)) {
    return choices[0] ?? null;
  }
  const primary = primaryStandardVoicing(symbol);
  if (primary && ringsOpen(primary.frets, ringOpen)) return primary;
  return choices[0] ?? primary;
}

export function gripChoices(
  symbol: string,
  tuning: Tuning,
  vibe: "all" | Vibe,
  preferStandardShapes: boolean,
  ringOpen: readonly number[] = [],
): Voicing[] {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return [];
  const native =
    !preferStandardShapes && uniformOffset(tuning) === null
      ? tuning.chords.filter((voicing) => {
          const candidate = parseChordSymbol(voicing.symbol);
          return candidate?.rootPc === parsed.rootPc && vibeAllows(voicing, vibe);
        })
      : [];
  const standard = preferStandardShapes
    ? alternativesFor(symbol, vibe)
    : [...alternativesFor(symbol, vibe), ...standardCandidates(symbol)];
  const generated = searchVoicings({
    openMidi: tuning.midi,
    rootPc: parsed.rootPc,
    quality: parsed.quality,
    bassPc: parsed.bassPc ?? parsed.rootPc,
    ringOpen,
    limit: 8,
  });
  const byFrets = new Map<string, Voicing>();
  for (const voicing of [...native, ...standard, ...generated]) {
    if (!vibeAllows(voicing, vibe)) continue;
    if (!ringsOpen(voicing.frets, ringOpen)) continue;
    const key = voicing.frets.join(".");
    if (!byFrets.has(key)) byFrets.set(key, voicing);
  }
  return [...byFrets.values()]
    .sort((a, b) => difficultyOf(a.frets).score - difficultyOf(b.frets).score)
    .slice(0, 10);
}

export function heardChord(
  voicing: Voicing,
  tuning: Tuning,
  capo: number,
  mode: Mode,
  spellingTonic: number,
): string | null {
  const midis = soundingMidis(tuning.midi, voicing.frets, capo).filter(
    (midi): midi is number => midi != null,
  );
  const analyzed = analyzeChord(midis);
  if (!analyzed) return null;
  return symbolFromAnalysis(analyzed, mode, spellingTonic);
}

export function extensionQualities(symbol: string): Quality | null {
  return parseChordSymbol(symbol)?.quality ?? null;
}
