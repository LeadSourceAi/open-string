import {
  type Mode,
  mod12,
  nameToPc,
  spellPcInKey,
} from "./pitch";

export const QUALITIES = [
  "maj",
  "min",
  "dim",
  "aug",
  "5",
  "sus2",
  "sus4",
  "7sus4",
  "7",
  "maj7",
  "m7",
  "m7b5",
  "dim7",
  "add9",
  "madd9",
  "add4",
  "6",
  "6/9",
  "9",
  "maj9",
  "m9",
  "maj7sus2",
] as const;

export type Quality = (typeof QUALITIES)[number];

export const QUALITY_SUFFIX: Record<Quality, string> = {
  maj: "",
  min: "m",
  dim: "dim",
  aug: "aug",
  "5": "5",
  sus2: "sus2",
  sus4: "sus4",
  "7sus4": "7sus4",
  "7": "7",
  maj7: "maj7",
  m7: "m7",
  m7b5: "m7b5",
  dim7: "dim7",
  add9: "add9",
  madd9: "madd9",
  add4: "add4",
  "6": "6",
  "6/9": "6/9",
  "9": "9",
  maj9: "maj9",
  m9: "m9",
  maj7sus2: "maj7sus2",
};

const QUALITY_ALIASES: Array<[string, Quality]> = [
  ["maj7sus2", "maj7sus2"],
  ["min7b5", "m7b5"],
  ["m7b5", "m7b5"],
  ["7sus4", "7sus4"],
  ["madd9", "madd9"],
  ["major7", "maj7"],
  ["maj7", "maj7"],
  ["M7", "maj7"],
  ["dim7", "dim7"],
  ["sus2", "sus2"],
  ["sus4", "sus4"],
  ["add11", "add4"],
  ["add9", "add9"],
  ["add4", "add4"],
  ["add2", "add9"],
  ["maj9", "maj9"],
  ["min9", "m9"],
  ["min7", "m7"],
  ["6/9", "6/9"],
  ["69", "6/9"],
  ["m9", "m9"],
  ["m7", "m7"],
  ["maj", "maj"],
  ["min", "min"],
  ["dim", "dim"],
  ["aug", "aug"],
  ["sus", "sus4"],
  ["m", "min"],
  ["5", "5"],
  ["6", "6"],
  ["7", "7"],
  ["9", "9"],
  ["+", "aug"],
  ["°", "dim"],
  ["-", "min"],
  ["", "maj"],
];

const SORTED_ALIASES = [...QUALITY_ALIASES].sort((a, b) => b[0].length - a[0].length);

export type ParsedChord = {
  rootName: string;
  rootPc: number;
  quality: Quality;
  bassName: string | null;
  bassPc: number | null;
};

export function matchQuality(raw: string): Quality | null {
  const found = SORTED_ALIASES.find(([alias]) => alias === raw);
  return found ? found[1] : null;
}

export function formatChord(
  rootName: string,
  quality: Quality,
  bassName: string | null,
): string {
  const head = `${rootName}${QUALITY_SUFFIX[quality]}`;
  if (!bassName || bassName === rootName) return head;
  return `${head}/${bassName}`;
}

export function parseChordSymbol(input: string): ParsedChord | null {
  const raw = input.trim();
  const sixNine = /^([A-G](?:#|b)?)6\/9$/.exec(raw);
  if (sixNine) {
    const rootPc = nameToPc(sixNine[1]);
    if (rootPc == null) return null;
    return {
      rootName: sixNine[1],
      rootPc,
      quality: "6/9",
      bassName: null,
      bassPc: null,
    };
  }

  const match = /^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/.exec(raw);
  if (!match) return null;
  const rootPc = nameToPc(match[1]);
  if (rootPc == null) return null;
  const quality = matchQuality(match[2]);
  if (!quality) return null;
  if (!match[3]) {
    return { rootName: match[1], rootPc, quality, bassName: null, bassPc: null };
  }
  const bassPc = nameToPc(match[3]);
  if (bassPc == null) return null;
  return {
    rootName: match[1],
    rootPc,
    quality,
    bassName: match[3],
    bassPc,
  };
}

export function canonicalSymbol(chord: ParsedChord): string {
  return formatChord(chord.rootName, chord.quality, chord.bassName);
}

/** "A/C#" → "A chord · C# bass". Plain chords return null. */
export function slashCaption(symbol: string): string | null {
  const parsed = parseChordSymbol(symbol);
  if (!parsed?.bassName || parsed.bassPc == null || parsed.bassPc === parsed.rootPc) return null;
  return `${parsed.rootName} chord · ${parsed.bassName} bass`;
}

export function transposeChordSymbol(
  symbol: string,
  semitones: number,
  mode: Mode,
  destinationTonicPc: number,
): string {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return symbol;
  const rootPc = mod12(parsed.rootPc + semitones);
  const bassPc = parsed.bassPc == null ? null : mod12(parsed.bassPc + semitones);
  const rootName = spellPcInKey(rootPc, mode, destinationTonicPc);
  const bassName =
    bassPc == null || bassPc === rootPc
      ? null
      : spellPcInKey(bassPc, mode, destinationTonicPc);
  return formatChord(rootName, parsed.quality, bassName);
}

export function sameChord(a: ParsedChord, b: ParsedChord): boolean {
  return (
    a.rootPc === b.rootPc &&
    a.quality === b.quality &&
    (a.bassPc ?? a.rootPc) === (b.bassPc ?? b.rootPc)
  );
}

export const EXTENSION_QUALITIES = new Set<Quality>([
  "maj7",
  "m7",
  "m9",
  "9",
  "maj9",
  "6",
  "6/9",
  "7",
  "add9",
  "add4",
  "madd9",
  "maj7sus2",
  "m7b5",
  "7sus4",
  "sus2",
  "sus4",
  "5",
]);
