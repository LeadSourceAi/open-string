import { parseChordSymbol, type ParsedChord } from "../music/chord";
import { keyName, type Mode, mod12 } from "../music/pitch";

const MARKERS = new Set(["N.C.", "NC", "N.C", "|", "/", "-", "%", "*", "x", "X"]);

export type SheetChord = {
  id: string;
  symbol: string;
  parsed: ParsedChord;
};

export type SheetLine =
  | { type: "blank" }
  | { type: "section"; label: string }
  | { type: "chords"; chords: SheetChord[] }
  | { type: "text"; pieces: Array<{ type: "text"; text: string } | ({ type: "chord" } & SheetChord)> };

export type DetectedKey = {
  pc: number;
  mode: Mode;
  score: number;
};

const SECTION_RE = /^\[([^[\]]+)\]$/;
const INLINE_RE = /\[([^[\]]+)\]/g;

export function parseChordSheet(source: string): SheetLine[] {
  const clipped = source.slice(0, 20_000);
  const lines = clipped.replace(/\r\n/g, "\n").split("\n").slice(0, 400);
  return lines.map((line, lineIndex) => parseLine(line, lineIndex));
}

function parseLine(line: string, lineIndex: number): SheetLine {
  const trimmed = line.trim();
  if (!trimmed) return { type: "blank" };

  const section = SECTION_RE.exec(trimmed);
  if (section && !parseChordSymbol(section[1])) {
    return { type: "section", label: section[1].trim() };
  }

  if (/^\s*[A-Za-z][A-Za-z\s]{0,24}:\s*$/.test(trimmed) && !isChordLine(trimmed)) {
    return { type: "section", label: trimmed.replace(/:$/, "").trim() };
  }

  if (isChordLine(trimmed)) {
    const chords = tokenizeChords(trimmed, lineIndex);
    if (chords.length > 0) return { type: "chords", chords };
  }

  if (trimmed.includes("[")) {
    return { type: "text", pieces: parseInline(trimmed, lineIndex) };
  }

  return { type: "text", pieces: [{ type: "text", text: line }] };
}

function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every((token) => parseChordSymbol(token) != null || MARKERS.has(token));
}

function tokenizeChords(line: string, lineIndex: number): SheetChord[] {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  const chords: SheetChord[] = [];
  tokens.forEach((token, index) => {
    const parsed = parseChordSymbol(token);
    if (!parsed) return;
    chords.push({
      id: `${lineIndex}:${index}:${token}`,
      symbol: token,
      parsed,
    });
  });
  return chords;
}

function parseInline(
  line: string,
  lineIndex: number,
): Array<{ type: "text"; text: string } | ({ type: "chord" } & SheetChord)> {
  const pieces: Array<{ type: "text"; text: string } | ({ type: "chord" } & SheetChord)> = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let chordIndex = 0;
  const expression = new RegExp(INLINE_RE.source, "g");
  while ((match = expression.exec(line))) {
    if (match.index > last) {
      pieces.push({ type: "text", text: line.slice(last, match.index) });
    }
    const token = match[1];
    const parsed = parseChordSymbol(token);
    if (parsed) {
      pieces.push({
        type: "chord",
        id: `${lineIndex}:inline:${chordIndex}:${token}`,
        symbol: token,
        parsed,
      });
      chordIndex += 1;
    } else {
      pieces.push({ type: "text", text: match[0] });
    }
    last = match.index + match[0].length;
  }
  if (last < line.length) pieces.push({ type: "text", text: line.slice(last) });
  return pieces;
}

export function collectChords(lines: SheetLine[]): SheetChord[] {
  const chords: SheetChord[] = [];
  for (const line of lines) {
    if (line.type === "chords") chords.push(...line.chords);
    if (line.type === "text") {
      for (const piece of line.pieces) {
        if (piece.type === "chord") chords.push(piece);
      }
    }
  }
  return chords;
}

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

export function detectKey(chords: ParsedChord[]): DetectedKey {
  return describeKey(chords);
}

export type KeyRead = DetectedKey & {
  confidence: "Low" | "Fair" | "High";
  note: string;
};

/** Key comes only from the chord symbols. Spotify audio features are not used. */
export function describeKey(chords: ParsedChord[]): KeyRead {
  if (chords.length === 0) {
    return {
      pc: 0,
      mode: "major",
      score: 0,
      confidence: "Low",
      note: "Paste a chart and the key is guessed from the chords. You can always override it.",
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
        ? `${name} is a likely fit. The key menu is the override.`
        : "More than one key fits. The key menu wins if you change it.";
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

export function sheetSymbols(lines: SheetLine[]): string[] {
  return collectChords(lines).map((chord) => chord.symbol);
}
