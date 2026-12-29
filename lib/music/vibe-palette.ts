import { parseChordSymbol, type Quality } from "./chord";
import {
  STANDARD_VOICINGS,
  barreVoicing,
  movableVoicing,
  voicingMatches,
  type Vibe,
  type Voicing,
} from "./voicing";
import { STANDARD_MIDI } from "./pitch";

const MAJOR_OPEN_RANK: Partial<Record<Quality, number>> = {
  add9: 0,
  add4: 1,
  "6": 2,
  sus2: 3,
  sus4: 4,
  "5": 5,
  maj7: 6,
};

const MINOR_OPEN_RANK: Partial<Record<Quality, number>> = {
  m7: 0,
  m9: 1,
  madd9: 2,
};

const MAJOR_JAZZ_RANK: Partial<Record<Quality, number>> = {
  maj9: 0,
  "6/9": 1,
  maj7: 2,
  "9": 3,
  "7": 4,
  "6": 5,
  add9: 6,
  add4: 7,
  maj7sus2: 8,
};

const MINOR_JAZZ_RANK: Partial<Record<Quality, number>> = {
  m9: 0,
  m7: 1,
  madd9: 2,
};

function qualityOf(voicing: Voicing): Quality | null {
  return parseChordSymbol(voicing.symbol)?.quality ?? null;
}

/** Every useful grip for this scale-degree symbol, plain cowboy chord first. */
export function voicingsForDegree(symbol: string): Voicing[] {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return [];
  const slash = parsed.bassPc != null && parsed.bassPc !== parsed.rootPc;
  const pool: Voicing[] = [];

  for (const voicing of STANDARD_VOICINGS) {
    const candidate = parseChordSymbol(voicing.symbol);
    if (!candidate || candidate.rootPc !== parsed.rootPc) continue;
    const bass = candidate.bassPc ?? candidate.rootPc;
    if (slash) {
      if (bass === parsed.bassPc && candidate.quality === parsed.quality) pool.push(voicing);
      continue;
    }
    if (bass !== candidate.rootPc) continue;
    pool.push(voicing);
  }

  if (!slash && (parsed.quality === "maj" || parsed.quality === "min")) {
    const extras: Quality[] =
      parsed.quality === "maj" ? ["maj", "maj7", "7"] : ["min", "m7"];
    for (const quality of extras) {
      const barre = barreVoicing(parsed.rootPc, quality);
      if (barre && voicingMatches(STANDARD_MIDI, barre)) pool.push(barre);
    }
    for (const quality of parsed.quality === "maj" ? (["maj7", "7"] as const) : (["m7"] as const)) {
      const moved = movableVoicing(parsed.rootPc, quality);
      if (moved && voicingMatches(STANDARD_MIDI, moved)) pool.push(moved);
    }
  }

  const seen = new Set<string>();
  const unique: Voicing[] = [];
  for (const voicing of pool) {
    const key = `${voicing.symbol}:${voicing.frets.join(".")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(voicing);
  }

  const plain = unique.filter((voicing) => voicing.symbol === symbol || samePlain(voicing, symbol));
  const rest = unique.filter((voicing) => !plain.includes(voicing));
  rest.sort((a, b) => colorRank(a) - colorRank(b));
  return [...plain, ...rest];
}

function samePlain(voicing: Voicing, symbol: string): boolean {
  const left = parseChordSymbol(voicing.symbol);
  const right = parseChordSymbol(symbol);
  if (!left || !right) return false;
  return (
    left.rootPc === right.rootPc &&
    left.quality === right.quality &&
    (left.bassPc ?? left.rootPc) === (right.bassPc ?? right.rootPc) &&
    voicing.vibes.length === 0
  );
}

function colorRank(voicing: Voicing): number {
  const quality = qualityOf(voicing);
  if (!quality) return 80;
  return Math.min(
    MAJOR_OPEN_RANK[quality] ?? 40,
    MINOR_OPEN_RANK[quality] ?? 40,
    MAJOR_JAZZ_RANK[quality] ?? 40,
    MINOR_JAZZ_RANK[quality] ?? 40,
  );
}

export function voicingsForVibe(symbol: string, vibe: "all" | Vibe): Voicing[] {
  const all = voicingsForDegree(symbol);
  if (all.length === 0) return [];
  if (vibe === "all") return all;
  const parsed = parseChordSymbol(symbol);
  const slash = parsed?.bassPc != null && parsed.bassPc !== parsed.rootPc;
  if (slash) {
    const exact = all.filter((voicing) => samePlain(voicing, symbol) || voicing.symbol === symbol);
    return exact.length > 0 ? exact : all.slice(0, 1);
  }

  const openTable = parsed?.quality === "min" ? MINOR_OPEN_RANK : MAJOR_OPEN_RANK;
  const ranked = all.filter((voicing) => {
    const quality = qualityOf(voicing);
    if (!quality || quality === parsed?.quality) return false;
    if (vibe === "open") return openTable[quality] != null;
    const jazzTable = parsed?.quality === "min" ? MINOR_JAZZ_RANK : MAJOR_JAZZ_RANK;
    return jazzTable[quality] != null;
  });
  ranked.sort((a, b) => {
    const qualityA = qualityOf(a);
    const qualityB = qualityOf(b);
    const table = vibe === "open" ? openTable : parsed?.quality === "min" ? MINOR_JAZZ_RANK : MAJOR_JAZZ_RANK;
    return (table[qualityA!] ?? 30) - (table[qualityB!] ?? 30);
  });
  return ranked.length > 0 ? ranked : all.slice(0, 1);
}

export function featuredVoicing(symbol: string, vibe: "all" | Vibe): Voicing | null {
  return voicingsForVibe(symbol, vibe)[0] ?? null;
}
