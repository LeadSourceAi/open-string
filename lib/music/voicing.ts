import { analyzeChord } from "./analyze";
import {
  EXTENSION_QUALITIES,
  parseChordSymbol,
  type ParsedChord,
  type Quality,
} from "./chord";
import { STANDARD_MIDI, soundingMidis } from "./pitch";

export type Vibe = "open" | "jazzy";

export type Barre = { fret: number; from: number; to: number };

export type Voicing = {
  id: string;
  symbol: string;
  frets: number[];
  fingers: number[];
  barre?: Barre;
  vibes: Vibe[];
  hint: string;
};

function grip(
  id: string,
  symbol: string,
  frets: number[],
  fingers: number[],
  vibes: Vibe[],
  hint: string,
  barre?: Barre,
): Voicing {
  return { id, symbol, frets, fingers, vibes, hint, barre };
}

/** Standard-tuning grips. Every symbol is checked against the analyzer in tests. */
export const STANDARD_VOICINGS: Voicing[] = [
  grip("g", "G", [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3], [], "Standard grip"),
  grip("c", "C", [-1, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], [], "Standard grip"),
  grip("d", "D", [-1, -1, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], [], "Standard grip"),
  grip("e", "E", [0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0], [], "Standard grip"),
  grip("a", "A", [-1, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0], [], "Standard grip", { fret: 2, from: 2, to: 4 }),
  grip("am", "Am", [-1, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0], [], "Standard grip"),
  grip("dm", "Dm", [-1, -1, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1], [], "Standard grip"),
  grip("em", "Em", [0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0], [], "Standard grip"),
  grip("f-partial", "F", [-1, -1, 3, 2, 1, 1], [0, 0, 3, 2, 1, 1], ["open"], "Four-string F, no full barre"),
  grip("bdim", "Bdim", [-1, 2, 3, 4, 3, -1], [0, 1, 2, 4, 3, 0], [], "Compact B diminished"),
  grip("g-add9", "Gadd9", [3, 2, 0, 2, 0, 3], [2, 1, 0, 3, 0, 4], ["open"], "Open G with the 9th on the G string"),
  grip("g5", "G5", [3, -1, 0, 0, -1, 3], [2, 0, 0, 0, 0, 3], ["open"], "Root and fifth, ringing D and G"),
  grip("c-add9", "Cadd9", [-1, 3, 2, 0, 3, 3], [0, 2, 1, 0, 3, 4], ["open"], "The classic open Cadd9"),
  grip("d-add4", "Dadd4", [-1, 5, 4, 0, 3, 0], [0, 3, 2, 0, 1, 0], ["open"], "C-family color with the open G as the 4th"),
  grip("d-sus2", "Dsus2", [-1, -1, 0, 2, 3, 0], [0, 0, 0, 1, 3, 0], ["open"], "Lift the high finger off a D"),
  grip("d-sus4", "Dsus4", [-1, -1, 0, 2, 3, 3], [0, 0, 0, 1, 3, 4], ["open"], "Sus4 on the top of a D"),
  grip("d-fsharp", "D/F#", [2, 0, 0, 2, 3, 2], [1, 0, 0, 2, 4, 3], ["open"], "D with the 3rd in the bass"),
  grip("em7", "Em7", [0, 2, 2, 0, 3, 0], [0, 2, 3, 0, 4, 0], ["open"], "Open Em with the flat 7 on the B string"),
  grip("asus2", "Asus2", [-1, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0], ["open"], "Open A with the B string ringing"),
  grip("asus4", "Asus4", [-1, 0, 2, 2, 3, 0], [0, 0, 1, 2, 3, 0], ["open"], "Standard Asus4"),
  grip("a2-drone", "Asus2", [5, 7, 7, 4, 0, 0], [1, 3, 4, 2, 0, 0], ["open"], "A2 drone at fret 5, open B and E"),
  grip("b5", "B5", [7, 9, 9, -1, 0, -1], [1, 3, 4, 0, 0, 0], ["open"], "B5 at fret 7 with the open B string"),
  grip("b-sus4-drone", "Bsus4", [7, 9, 9, -1, 0, 0], [1, 3, 4, 0, 0, 0], ["open"], "Same grip as B5, with the open high E as the 4th"),
  grip("csm7", "C#m7", [9, 11, 11, 9, 0, 0], [1, 3, 4, 2, 0, 0], ["open"], "C#m7 at fret 9, open B and E"),
  grip("esus4", "Esus4", [0, 2, 2, 2, 0, 0], [0, 2, 3, 4, 0, 0], ["open"], "Open E sus4"),
  grip("cmaj7", "Cmaj7", [-1, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0], ["jazzy"], "Open Cmaj7, B string open"),
  grip("cmaj9", "Cmaj9", [-1, 3, 2, 4, 3, 0], [0, 2, 1, 4, 3, 0], ["jazzy"], "Open Cmaj9"),
  grip("am7", "Am7", [-1, 0, 2, 0, 1, 0], [0, 0, 2, 0, 1, 0], ["jazzy", "open"], "Easy open Am7"),
  grip("am9", "Am9", [-1, 0, 5, 5, 0, 0], [0, 0, 1, 1, 0, 0], ["jazzy", "open"], "Am9 with open B and E"),
  grip("em9", "Em9", [0, 2, 2, 0, 3, 2], [0, 2, 3, 0, 4, 1], ["jazzy"], "Em9, F# on top"),
  grip("gmaj7", "Gmaj7", [3, 2, 0, 0, 0, 2], [3, 2, 0, 0, 0, 1], ["jazzy", "open"], "Gmaj7, F# on the high E"),
  grip("g6", "G6", [3, 2, 0, 0, 0, 0], [2, 1, 0, 0, 0, 0], ["jazzy", "open"], "Open high E makes this a G6"),
  grip("dmaj7", "Dmaj7", [-1, -1, 0, 2, 2, 2], [0, 0, 0, 1, 2, 3], ["jazzy"], "Dmaj7 on the top four"),
  grip("amaj7", "Amaj7", [-1, 0, 2, 1, 2, 0], [0, 0, 2, 1, 3, 0], ["jazzy"], "Open Amaj7"),
  grip("emaj7", "Emaj7", [0, 2, 1, 1, 0, 0], [0, 3, 1, 2, 0, 0], ["jazzy"], "Open Emaj7"),
  grip("fmaj7", "Fmaj7", [-1, -1, 3, 2, 1, 0], [0, 0, 3, 2, 1, 0], ["jazzy", "open"], "Fmaj7, open high E is the 7th"),
  grip("a69", "A6/9", [-1, 0, 4, 4, 2, 0], [0, 0, 3, 4, 1, 0], ["jazzy"], "Open A6/9"),
  grip("c69", "C6/9", [-1, 3, 2, 2, 3, 3], [0, 2, 1, 1, 3, 4], ["jazzy"], "C6/9 cluster"),
  grip("cmaj7-shell", "Cmaj7", [-1, 3, 2, 4, -1, -1], [0, 2, 1, 3, 0, 0], ["jazzy"], "Shell: 3rd and 7th"),
  grip("dm7-shell", "Dm7", [-1, 5, 3, 5, -1, -1], [0, 2, 1, 3, 0, 0], ["jazzy"], "Shell Dm7"),
  grip("g7-shell", "G7", [3, -1, 3, 4, -1, -1], [1, 0, 2, 3, 0, 0], ["jazzy"], "Shell G7"),
  grip("g-b", "G/B", [-1, 2, 0, 0, 0, 3], [0, 1, 0, 0, 0, 2], ["open"], "G with the 3rd in the bass"),
  grip("c-e", "C/E", [0, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], ["open"], "C with E in the bass"),
  grip("c-g", "C/G", [3, 3, 2, 0, 1, 0], [3, 4, 2, 0, 1, 0], ["open"], "C over the tonic G"),
  grip("e-gsharp", "E/G#", [4, 2, 2, 1, 0, 0], [3, 2, 2, 1, 0, 0], ["open"], "Open E with G# in the bass"),
  grip("dm-a", "Dm/A", [-1, 0, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1], ["open"], "Dm with the open A in the bass"),
];

const E_STRING_PC = 4;
const A_STRING_PC = 9;

function eShape(quality: Quality, rootFret: number): { frets: number[]; fingers: number[]; barre?: Barre } | null {
  if (rootFret < 0 || rootFret > 12) return null;
  const map: Record<string, number[]> = {
    maj: [0, 2, 2, 1, 0, 0],
    min: [0, 2, 2, 0, 0, 0],
    "7": [0, 2, 0, 1, 0, 0],
    m7: [0, 2, 0, 0, 0, 0],
    maj7: [0, 2, 1, 1, 0, 0],
  };
  const rel = map[quality];
  if (!rel) return null;
  const frets = rel.map((offset) => rootFret + offset);
  const fingers =
    quality === "maj"
      ? [1, 3, 4, 2, 1, 1]
      : quality === "min"
        ? [1, 3, 4, 1, 1, 1]
        : quality === "7"
          ? [1, 3, 1, 2, 1, 1]
          : quality === "maj7"
            ? [1, 4, 2, 3, 1, 1]
            : [1, 3, 1, 1, 1, 1];
  if (rootFret === 0) {
    return {
      frets,
      fingers: fingers.map((finger, index) => (frets[index] === 0 ? 0 : finger)),
    };
  }
  return { frets, fingers, barre: { fret: rootFret, from: 0, to: 5 } };
}

function aShape(quality: Quality, rootFret: number): { frets: number[]; fingers: number[]; barre?: Barre } | null {
  if (rootFret < 0 || rootFret > 11) return null;
  const map: Record<string, number[]> = {
    maj: [-1, 0, 2, 2, 2, 0],
    min: [-1, 0, 2, 2, 1, 0],
    "7": [-1, 0, 2, 0, 2, 0],
    m7: [-1, 0, 2, 0, 1, 0],
    maj7: [-1, 0, 2, 1, 2, 0],
  };
  const rel = map[quality];
  if (!rel) return null;
  const frets = rel.map((offset) => (offset < 0 ? -1 : rootFret + offset));
  if (rootFret === 0) {
    const fingers = frets.map((fret, index) => {
      if (fret <= 0) return 0;
      const order = frets.map((value, i) => (value > 0 ? i : -1)).filter((i) => i >= 0);
      return order.indexOf(index) + 1;
    });
    return { frets, fingers };
  }
  return {
    frets,
    fingers: frets.map((fret) => (fret < 0 ? 0 : fret === rootFret ? 1 : 3)),
    barre: { fret: rootFret, from: 1, to: 5 },
  };
}

const BARRE_QUALITIES: Quality[] = ["maj", "min", "7", "m7", "maj7"];

export function barreVoicing(rootPc: number, quality: Quality): Voicing | null {
  if (!BARRE_QUALITIES.includes(quality)) return null;
  const eFret = (rootPc - E_STRING_PC + 12) % 12;
  const aFret = (rootPc - A_STRING_PC + 12) % 12;
  const useA = aFret < eFret;
  const built = useA ? aShape(quality, aFret) : eShape(quality, eFret);
  if (!built) return null;
  const parsedRoot = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][rootPc];
  const suffix =
    quality === "maj" ? "" : quality === "min" ? "m" : quality === "m7" ? "m7" : quality;
  return {
    id: `barre-${quality}-${rootPc}`,
    symbol: `${parsedRoot}${suffix}`,
    frets: built.frets,
    fingers: built.fingers,
    barre: built.barre,
    vibes: [],
    hint: useA ? "A-shape barre" : "E-shape barre",
  };
}

const MOVABLE: Array<{ quality: Quality; rootPc: number; frets: number[]; fingers: number[]; hint: string }> = [
  { quality: "maj7", rootPc: 0, frets: [-1, 3, 2, 4, -1, -1], fingers: [0, 2, 1, 3, 0, 0], hint: "Shell maj7" },
  { quality: "m7", rootPc: 2, frets: [-1, 5, 3, 5, -1, -1], fingers: [0, 2, 1, 3, 0, 0], hint: "Shell m7" },
  { quality: "7", rootPc: 7, frets: [3, -1, 3, 4, -1, -1], fingers: [1, 0, 2, 3, 0, 0], hint: "Shell dominant 7" },
];

function shiftFrets(frets: number[], delta: number): number[] | null {
  let next = frets.map((fret) => (fret < 0 ? -1 : fret + delta));
  const sounding = next.filter((fret) => fret >= 0);
  if (sounding.length === 0) return null;
  if (sounding.every((fret) => fret >= 12)) {
    next = next.map((fret) => (fret < 0 ? -1 : fret - 12));
  }
  const fretted = next.filter((fret) => fret > 0);
  if (fretted.some((fret) => fret > 15)) return null;
  if (fretted.length > 0 && Math.max(...fretted) - Math.min(...fretted) > 4) return null;
  return next;
}

export function movableVoicing(rootPc: number, quality: Quality): Voicing | null {
  const shape = MOVABLE.find((item) => item.quality === quality);
  if (!shape) return null;
  const delta = (rootPc - shape.rootPc + 12) % 12;
  const frets = shiftFrets(shape.frets, delta === 0 ? 0 : delta);
  if (!frets) return null;
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const suffix = quality === "maj7" ? "maj7" : quality === "m7" ? "m7" : "7";
  return {
    id: `move-${quality}-${rootPc}`,
    symbol: `${names[rootPc]}${suffix}`,
    frets,
    fingers: shape.fingers,
    vibes: ["jazzy"],
    hint: shape.hint,
  };
}

export function chordMatchesSymbol(midis: number[], symbol: string): boolean {
  const parsed = parseChordSymbol(symbol);
  const analyzed = analyzeChord(midis);
  if (!parsed || !analyzed) return false;
  return (
    analyzed.rootPc === parsed.rootPc &&
    analyzed.quality === parsed.quality &&
    analyzed.bassPc === (parsed.bassPc ?? parsed.rootPc)
  );
}

export function voicingMatches(openMidi: readonly number[], voicing: Voicing, capo = 0): boolean {
  const midis = soundingMidis(openMidi, voicing.frets, capo).filter(
    (midi): midi is number => midi != null,
  );
  return chordMatchesSymbol(midis, voicing.symbol);
}

export function standardCandidates(symbol: string): Voicing[] {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return [];
  const library = STANDARD_VOICINGS.filter((voicing) => {
    const candidate = parseChordSymbol(voicing.symbol);
    if (!candidate) return false;
    return (
      candidate.rootPc === parsed.rootPc &&
      candidate.quality === parsed.quality &&
      (candidate.bassPc ?? candidate.rootPc) === (parsed.bassPc ?? parsed.rootPc)
    );
  });
  const barre = barreVoicing(parsed.rootPc, parsed.quality);
  const movable = movableVoicing(parsed.rootPc, parsed.quality);
  const extras = [barre, movable].filter((item): item is Voicing => {
    if (!item || !voicingMatches(STANDARD_MIDI, item)) return false;
    const candidate = parseChordSymbol(item.symbol);
    if (!candidate) return false;
    return (
      candidate.rootPc === parsed.rootPc &&
      candidate.quality === parsed.quality &&
      (candidate.bassPc ?? candidate.rootPc) === (parsed.bassPc ?? parsed.rootPc)
    );
  });
  return [...library, ...extras];
}

export function primaryStandardVoicing(symbol: string): Voicing | null {
  const candidates = standardCandidates(symbol);
  if (candidates.length === 0) return null;
  return [...candidates].sort((a, b) => rankVoicing(a) - rankVoicing(b))[0];
}

function rankVoicing(voicing: Voicing): number {
  const fretted = voicing.frets.filter((fret) => fret > 0);
  const max = fretted.length ? Math.max(...fretted) : 0;
  const opens = voicing.frets.filter((fret) => fret === 0).length;
  const core = voicing.vibes.length === 0 ? -20 : 0;
  return max * 3 - opens * 2 + core;
}

export function alternativesFor(
  symbol: string,
  vibe: "all" | Vibe,
  extra: Voicing[] = [],
): Voicing[] {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return [];
  const pool = [...STANDARD_VOICINGS, ...extra];
  const sameRoot = pool.filter((voicing) => {
    const candidate = parseChordSymbol(voicing.symbol);
    return candidate?.rootPc === parsed.rootPc;
  });
  const generated = generatedAlternatives(parsed);
  const all = dedupeVoicings([...sameRoot, ...generated]);
  return all.filter((voicing) => vibeAllows(voicing, vibe));
}

function generatedAlternatives(parsed: ParsedChord): Voicing[] {
  const out: Voicing[] = [];
  for (const quality of BARRE_QUALITIES) {
    const barre = barreVoicing(parsed.rootPc, quality);
    if (barre && voicingMatches(STANDARD_MIDI, barre)) out.push(barre);
  }
  for (const quality of ["maj7", "m7", "7"] as const) {
    const moved = movableVoicing(parsed.rootPc, quality);
    if (moved && voicingMatches(STANDARD_MIDI, moved)) out.push(moved);
  }
  return out;
}

function dedupeVoicings(voicings: Voicing[]): Voicing[] {
  const seen = new Set<string>();
  const out: Voicing[] = [];
  for (const voicing of voicings) {
    const key = `${voicing.symbol}:${voicing.frets.join(".")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(voicing);
  }
  return out;
}

export function vibeAllows(voicing: Voicing, vibe: "all" | Vibe): boolean {
  if (vibe === "all") return true;
  if (voicing.vibes.includes(vibe)) return true;
  if (voicing.vibes.length > 0) return false;
  if (vibe === "open") {
    const fretted = voicing.frets.filter((fret) => fret > 0);
    const hasOpen = voicing.frets.some((fret) => fret === 0);
    const max = fretted.length ? Math.max(...fretted) : 0;
    return hasOpen && max <= 5;
  }
  const parsed = parseChordSymbol(voicing.symbol);
  return parsed ? EXTENSION_QUALITIES.has(parsed.quality) : false;
}

export function diagramWindow(frets: readonly number[]): {
  base: number;
  count: number;
  nut: boolean;
} {
  const fretted = frets.filter((fret) => fret > 0);
  if (fretted.length === 0) return { base: 1, count: 5, nut: true };
  const min = Math.min(...fretted);
  const max = Math.max(...fretted);
  if (max <= 5) return { base: 1, count: 5, nut: true };
  const count = Math.min(7, Math.max(5, max - min + 1));
  return { base: min, count, nut: false };
}
