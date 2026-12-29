import {
  diatonicPalette,
  familiesFor,
  familyById,
  performanceLine,
  recommendCapo,
  type CapoStyle,
  type ShapeId,
} from "./music/capo";
import { parseChordSymbol, transposeChordSymbol } from "./music/chord";
import { identifyFrets, layFingers, searchVoicings } from "./music/fretboard";
import { FLAT_NAMES, type Mode, mod12, nameToPc, SHARP_NAMES, tonicName } from "./music/pitch";
import { TUNINGS, type Tuning } from "./music/tunings";
import { primaryStandardVoicing, type Voicing } from "./music/voicing";
import { collectChords, describeKey, parseChordSheet } from "./songs/parse";

export const HELPER_SUGGESTIONS = [
  "Capo 3 with G shapes?",
  "Easier way to play F",
  "What key is G C D Em?",
  "No capo — song is capo 3 G C",
  "Chords in D minor",
  "How do I tune to Drop D?",
];

export type HelperDiagram = {
  symbol: string;
  sounding: string;
  frets: number[];
  fingers: number[];
  barre?: Voicing["barre"];
  capo: number;
  hint: string;
};

export type HelperAction =
  | { kind: "wheel"; label: string; songPc: number; mode: Mode; shapeId: ShapeId | "auto" }
  | { kind: "tuner"; label: string; tuningId: string }
  | { kind: "song"; label: string; title: string; sheet: string; keyPc: number; mode: Mode; capo: number; shapeId: ShapeId | "off" };

export type HelperAnswer = {
  title: string;
  body: string;
  lines: string[];
  diagrams: HelperDiagram[];
  actions: HelperAction[];
  suggestions: string[];
};

export type HelperContext = {
  tuning: Tuning;
  style: CapoStyle;
  sevenths: boolean;
};

const TUNING_ALIASES: Array<[RegExp, string]> = [
  [/double\s*drop\s*d|dbl\s*drop/, "double-drop-d"],
  [/drop\s*d\b|dropd/, "drop-d"],
  [/dadgad/, "dadgad"],
  [/open\s*d\b/, "open-d"],
  [/open\s*g\b/, "open-g"],
  [/open\s*e\b/, "open-e"],
  [/open\s*c\b/, "open-c"],
  [/half[\s-]*step/, "half-step"],
  [/facgce/, "facgce"],
  [/daeac#?e|daeace/, "daeace"],
  [/standard/, "standard"],
];

const SHAPE_WORDS: Record<string, { id: ShapeId; mode: Mode }> = {
  g: { id: "G", mode: "major" },
  c: { id: "C", mode: "major" },
  d: { id: "D", mode: "major" },
  e: { id: "E", mode: "major" },
  a: { id: "A", mode: "major" },
  em: { id: "E", mode: "minor" },
  am: { id: "A", mode: "minor" },
  dm: { id: "D", mode: "minor" },
  bm: { id: "B", mode: "minor" },
  gm: { id: "G", mode: "minor" },
};

export function normalizeHelperText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[—–]/g, " ")
    .replace(/\bnocapo\b/g, "no capo")
    .replace(/\bcapo(\d+)/g, "capo $1")
    .replace(/\b(\d+)\s*capo\b/g, "capo $1")
    .replace(/\b(cpo|capo|capo)\b/g, "capo")
    .replace(/\b(shap|shaps|shape|shapes)\b/g, "shapes")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractChords(text: string): string[] {
  const chords: string[] = [];
  const pattern = /\b([a-g](?:#|b)?)(maj7|m7|min|dim|sus2|sus4|add9|maj|m|7)?(?:\/([a-g](?:#|b)?))?(?!\w)/g;
  for (const match of text.matchAll(pattern)) {
    const token = canonicalizeChord(match[0]);
    if (parseChordSymbol(token)) chords.push(token);
  }
  return chords;
}

function canonicalizeChord(token: string): string {
  return token
    .replace(/^([a-g])/, (letter) => letter.toUpperCase())
    .replace(/\/([a-g])/, (_, letter: string) => `/${letter.toUpperCase()}`)
    .replace(/min\b/i, "m");
}

function capoNumber(text: string): number | null {
  const match = /\bcapo\s+(\d{1,2})\b/.exec(text);
  if (!match) return null;
  const capo = Number(match[1]);
  return capo >= 0 && capo <= 12 ? capo : null;
}

function parseKeyPhrase(text: string): { pc: number; mode: Mode; name: string } | null {
  const match = /\b([a-g](?:#|b)?)\s*(minor|major|min|m)?\b/.exec(text);
  if (!match) return null;
  const pc = nameToPc(match[1].replace(/^([a-g])/, (letter) => letter.toUpperCase()));
  if (pc == null) return null;
  const mode: Mode = match[2] === "minor" || match[2] === "min" || match[2] === "m" ? "minor" : "major";
  return { pc, mode, name: tonicName(mode, pc) };
}

function fretToken(text: string): number[] | null {
  const compact = text.trim().toLowerCase().replace(/[\s-]/g, "");
  if (!/^[x0-9]{6}$/.test(compact)) return null;
  return compact.split("").map((mark) => (mark === "x" ? -1 : Number(mark)));
}

function tuningIdFrom(text: string): string | null {
  for (const [pattern, id] of TUNING_ALIASES) {
    if (pattern.test(text)) return id;
  }
  return null;
}

export function answerQuestion(raw: string, context: HelperContext): HelperAnswer {
  const text = normalizeHelperText(raw);
  const glossary = glossaryAnswer(text);
  if (glossary) return glossary;

  const frets = fretToken(text);
  if (frets) return fretAnswer(frets, context);

  if (/\b(tune|tuning|tuned)\b/.test(text)) {
    const tuningId = tuningIdFrom(text);
    if (tuningId) return tuningAnswer(tuningId);
  }

  const capo = capoNumber(text);
  const chords = extractChords(text);
  const noCapo = /\bno capo\b|\bwithout (a )?capo\b/.test(text);

  if (noCapo && capo != null && chords.length > 0) return noCapoAnswer(capo, chords, context);
  if (/\beasier\b|\beasy way\b|\bsimpler\b|\bsimplify\b/.test(text) && chords.length > 0) {
    return easierAnswer(chords[0], context);
  }
  if (/\bwhat key\b|\bwhich key\b|\bkey is\b|\bkey of\b/.test(text) && chords.length >= 2) {
    return keyAnswer(chords);
  }
  if (/\bchords in\b|\bdiatonic\b|\bscale chords\b/.test(text)) {
    const key = keyAt(text, /(?:chords in|diatonic|scale chords)\s+([a-g](?:#|b)?)\s*(minor|major|min|m)?/);
    if (key) return diatonicAnswer(key.pc, key.mode, /\b7ths?\b|\bsevenths?\b/.test(text) || context.sevenths);
  }
  if (/\btranspose\b|\bmove .+ to\b/.test(text) && chords.length > 0) {
    const target = keyAt(text, /\bto\s+(?:the key of\s+)?([a-g](?:#|b)?)\s*(minor|major|min|m)?\s*$/);
    if (target) return transposeAnswer(chords, target.pc, target.mode, context);
  }
  if (capo != null && /\bshapes\b/.test(text)) {
    const shape = shapeMention(text);
    if (shape) return shapeCapoAnswer(shape.id, shape.mode, capo, context);
  }
  if (capo != null && chords.length > 0) return soundingChordsAnswer(capo, chords);
  if (/\bcapo for\b|\bbest capo\b|\bwhat capo\b/.test(text)) {
    const key = parseKeyPhrase(text.replace(/\bcapo\b/g, " "));
    if (key) return bestCapoAnswer(key.pc, key.mode, context);
  }

  return unknownAnswer();
}

function keyAt(text: string, pattern: RegExp): { pc: number; mode: Mode; name: string } | null {
  const match = pattern.exec(text);
  if (!match) return null;
  const pc = nameToPc(match[1].replace(/^([a-g])/, (letter) => letter.toUpperCase()));
  if (pc == null) return null;
  const mode: Mode = match[2] === "minor" || match[2] === "min" || match[2] === "m" ? "minor" : "major";
  return { pc, mode, name: tonicName(mode, pc) };
}

function shapeMention(text: string): { id: ShapeId; mode: Mode } | null {
  const match = /\b(em|am|dm|bm|gm|[a-g])\s+shapes\b/.exec(text);
  if (!match) return null;
  return SHAPE_WORDS[match[1]] ?? null;
}

function unknownAnswer(): HelperAnswer {
  return {
    title: "Try a phrasing I know",
    body: "I only answer from the guitar math in this app. I won’t guess. Ask about a capo, a chord, a key, a tuning, or a fret shape like x32010.",
    lines: [],
    diagrams: [],
    actions: [],
    suggestions: HELPER_SUGGESTIONS,
  };
}

function glossaryAnswer(text: string): HelperAnswer | null {
  const asking = /\bwhat\b|\bexplain\b|\bmean\b|\bhow does\b/.test(text);
  if (!asking) return null;
  if (/slash/.test(text)) {
    return note(
      "Slash chord",
      "A slash chord is a chord with a different bass note. G/B means a G chord with B in the bass — the lowest note you play.",
    );
  }
  if (/relative minor|relative major/.test(text)) {
    return note(
      "Relative minor",
      "The relative minor shares the same notes as a major key, starting three semitones lower. G major and E minor are relatives. Same chords, different home.",
    );
  }
  if (/sounds as|sounding/.test(text)) {
    return note(
      "Sounds as",
      "Sounds as is the concert pitch the audience hears. Play is the shape under your fingers. Capo 3 with a G shape sounds as Bb.",
    );
  }
  if (/open tuning/.test(text)) {
    return note(
      "Open tuning",
      "An open tuning retunes the strings so the open strum is already a chord. Open G rings as a G chord before you fret anything.",
    );
  }
  if (/\bcapo\b/.test(text) && capoNumber(text) == null) {
    return note(
      "Capo",
      "A capo clamps the strings at a fret and raises every open string. The shapes stay familiar. The sounding key moves up by that many frets.",
    );
  }
  return null;
}

function note(title: string, body: string): HelperAnswer {
  return { title, body, lines: [], diagrams: [], actions: [], suggestions: HELPER_SUGGESTIONS.slice(0, 3) };
}

function fretAnswer(frets: number[], context: HelperContext): HelperAnswer {
  const names = identifyFrets(context.tuning.midi, frets, 0, "major", 0);
  if (names.length === 0) {
    return {
      title: "Those frets don’t name a chord",
      body: `In ${context.tuning.name}, ${formatFrets(frets)} doesn’t match a chord I know. Muted strings are x.`,
      lines: [],
      diagrams: [],
      actions: [],
      suggestions: ["x32010", "Easier way to play F"],
    };
  }
  const symbol = names[0]!.symbol;
  const laid = layFingers(frets);
  return {
    title: symbol,
    body: `In ${context.tuning.name}, ${formatFrets(frets)} is ${symbol}.`,
    lines: [],
    diagrams: [
      {
        symbol,
        sounding: symbol,
        frets,
        fingers: laid.fingers,
        barre: laid.barre,
        capo: 0,
        hint: names.slice(1).map((item) => item.symbol).join(" · "),
      },
    ],
    actions: [],
    suggestions: [`Easier way to play ${symbol}`],
  };
}

function formatFrets(frets: number[]): string {
  return frets.map((fret) => (fret < 0 ? "x" : String(fret))).join("");
}

function tuningAnswer(tuningId: string): HelperAnswer {
  const tuning = TUNINGS.find((item) => item.id === tuningId);
  if (!tuning) return unknownAnswer();
  const names = tuning.midi.map((midi) => (tuning.flats ? FLAT_NAMES : SHARP_NAMES)[mod12(midi)]);
  return {
    title: tuning.name,
    body: `${tuning.character} Low to high: ${names.join(" ")}.`,
    lines: [],
    diagrams: [],
    actions: [{ kind: "tuner", label: "Open in Tuner", tuningId: tuning.id }],
    suggestions: ["Capo 3 with G shapes?"],
  };
}

function noCapoAnswer(capo: number, chords: string[], context: HelperContext): HelperAnswer {
  const concert = chords.map((symbol) => transposeChordSymbol(symbol, capo, "major", soundingTonic(symbol, capo)));
  const lines = chords.map((symbol, index) => {
    const parsed = parseChordSymbol(symbol);
    const shape = parsed ? tonicName("major", parsed.rootPc) : symbol;
    return performanceLine(rootName(concert[index] ?? symbol), `${shape} shapes`, capo);
  });
  return {
    title: "Without a capo",
    body: `Capo ${capo} makes ${chords.join(" ")} sound as ${concert.join(" ")}. Play ${concert.join(" ")} with no capo.`,
    lines,
    diagrams: diagramsFor(concert, context, 0),
    actions: [
      {
        kind: "song",
        label: "Add to song",
        title: "No capo",
        sheet: concert.join(" "),
        keyPc: nameToPc(rootName(concert[0] ?? "C")) ?? 0,
        mode: "major",
        capo: 0,
        shapeId: "off",
      },
    ],
    suggestions: ["What key is " + concert.join(" ") + "?"],
  };
}

function easierAnswer(symbol: string, context: HelperContext): HelperAnswer {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return unknownAnswer();
  const grips = searchVoicings({
    openMidi: context.tuning.midi,
    rootPc: parsed.rootPc,
    quality: parsed.quality,
    bassPc: parsed.bassPc ?? parsed.rootPc,
    limit: 3,
  });
  if (grips.length === 0) {
    return {
      title: symbol,
      body: `I don’t have an easier ${symbol} in ${context.tuning.name}.`,
      lines: [],
      diagrams: [],
      actions: [],
      suggestions: HELPER_SUGGESTIONS.slice(0, 3),
    };
  }
  return {
    title: `Easier ${symbol}`,
    body: `Easiest first in ${context.tuning.name}. The first grip is the simplest shape that still sounds as ${symbol}.`,
    lines: [],
    diagrams: grips.map((grip) => ({
      symbol: grip.symbol,
      sounding: grip.symbol,
      frets: grip.frets,
      fingers: grip.fingers,
      barre: grip.barre,
      capo: 0,
      hint: grip.hint,
    })),
    actions: [],
    suggestions: ["What key is G C D Em?"],
  };
}

function keyAnswer(chords: string[]): HelperAnswer {
  const parsed = collectChords(parseChordSheet(chords.join(" "))).map((chord) => chord.parsed);
  const found = describeKey(parsed);
  const name = tonicName(found.mode, found.pc);
  const full = found.mode === "major" ? `${name} major` : `${name} minor`;
  return {
    title: full,
    body: `${chords.join(" ")} points to ${full}. ${found.confidence} confidence. ${found.note}`,
    lines: [],
    diagrams: diagramsFor(chords.slice(0, 4), { tuning: TUNINGS[0]!, style: "beginner", sevenths: false }, 0).slice(0, 4),
    actions: [{ kind: "wheel", label: "Show on Wheel", songPc: found.pc, mode: found.mode, shapeId: "auto" }],
    suggestions: [`Chords in ${name} ${found.mode}`],
  };
}

function diatonicAnswer(songPc: number, mode: Mode, sevenths: boolean): HelperAnswer {
  const family = familiesFor(mode).find((item) => item.pc === songPc) ?? familiesFor(mode)[0]!;
  const capo = (songPc - family.pc + 12) % 12;
  const palette = diatonicPalette({
    songPc,
    mode,
    shapePc: family.pc,
    capo,
    tuningOffset: 0,
    sevenths,
  });
  const main = palette.filter((chord) => !chord.roman.includes("/"));
  const name = tonicName(mode, songPc);
  return {
    title: `${name} ${mode}`,
    body: `Sounds ${name} · Play ${family.label.replace(" shapes", "")} shape · Capo ${capo}. ${sevenths ? "With sevenths." : "Triads, including vii° in minor."}`,
    lines: [performanceLine(name, family.label, capo)],
    diagrams: main.slice(0, 6).map((chord) => shapeDiagram(chord.played, chord.sounding, capo)),
    actions: [{ kind: "wheel", label: "Show on Wheel", songPc, mode, shapeId: family.id }],
    suggestions: sevenths ? [] : [`Chords in ${name} ${mode} with 7ths`],
  };
}

function transposeAnswer(chords: string[], targetPc: number, mode: Mode, context: HelperContext): HelperAnswer {
  const from = describeKey(collectChords(parseChordSheet(chords.join(" "))).map((chord) => chord.parsed));
  const steps = mod12(targetPc - from.pc);
  const moved = chords.map((symbol) => transposeChordSymbol(symbol, steps, mode, targetPc));
  const plan = recommendCapo(targetPc, mode, context.style)[0]!;
  const name = tonicName(mode, targetPc);
  return {
    title: `In ${name} ${mode}`,
    body: `${chords.join(" ")} becomes ${moved.join(" ")}. ${performanceLine(name, plan.label, plan.capo)} ${plan.reason}`,
    lines: [performanceLine(name, plan.label, plan.capo)],
    diagrams: diagramsFor(moved.slice(0, 4), context, 0),
    actions: [
      { kind: "wheel", label: "Show on Wheel", songPc: targetPc, mode, shapeId: plan.shapeId },
      {
        kind: "song",
        label: "Add to song",
        title: `${name} ${mode}`,
        sheet: moved.join(" "),
        keyPc: targetPc,
        mode,
        capo: plan.capo,
        shapeId: plan.shapeId,
      },
    ],
    suggestions: [],
  };
}

function shapeCapoAnswer(shapeId: ShapeId, mode: Mode, capo: number, context: HelperContext): HelperAnswer {
  const family = familiesFor(mode).find((item) => item.id === shapeId) ?? familyById(shapeId);
  const songPc = mod12(family.pc + capo);
  const palette = diatonicPalette({ songPc, mode, shapePc: family.pc, capo, tuningOffset: 0 });
  const main = palette.filter((chord) => ["I", "IV", "V", "i", "iv", "V"].includes(chord.roman));
  const name = tonicName(mode, songPc);
  const plan = recommendCapo(songPc, mode, context.style)[0];
  return {
    title: performanceLine(name, family.label, capo),
    body: `That shape family sounds as ${name} ${mode}. ${plan && plan.shapeId === shapeId ? plan.reason : "You can compare other capo options on the wheel."}`,
    lines: [performanceLine(name, family.label, capo)],
    diagrams: main.map((chord) => shapeDiagram(chord.played, chord.sounding, capo)),
    actions: [{ kind: "wheel", label: "Show on Wheel", songPc, mode, shapeId }],
    suggestions: [`No capo — song is capo ${capo} ${main.map((chord) => chord.played).slice(0, 2).join(" ")}`],
  };
}

function soundingChordsAnswer(capo: number, chords: string[]): HelperAnswer {
  const concert = chords.map((symbol) => transposeChordSymbol(symbol, capo, "major", soundingTonic(symbol, capo)));
  const lines = chords.map((symbol, index) => {
    const parsed = parseChordSymbol(symbol);
    const shape = parsed ? tonicName("major", parsed.rootPc) : symbol;
    return performanceLine(rootName(concert[index] ?? symbol), `${shape} shapes`, capo);
  });
  return {
    title: `Capo ${capo}`,
    body: `${chords.join(" ")} with capo ${capo} sounds as ${concert.join(" ")}.`,
    lines,
    diagrams: chords.map((symbol, index) => shapeDiagram(symbol, concert[index] ?? symbol, capo)),
    actions: [],
    suggestions: [`No capo — song is capo ${capo} ${chords.join(" ")}`],
  };
}

function bestCapoAnswer(songPc: number, mode: Mode, context: HelperContext): HelperAnswer {
  const ranked = recommendCapo(songPc, mode, context.style).slice(0, 3);
  const best = ranked[0];
  if (!best) return unknownAnswer();
  const name = tonicName(mode, songPc);
  return {
    title: performanceLine(name, best.label, best.capo),
    body: ranked.map((option) => `${performanceLine(name, option.label, option.capo)} ${option.reason}`).join(" "),
    lines: ranked.map((option) => performanceLine(name, option.label, option.capo)),
    diagrams: [],
    actions: [{ kind: "wheel", label: "Show on Wheel", songPc, mode, shapeId: best.shapeId }],
    suggestions: [],
  };
}

function soundingTonic(symbol: string, capo: number): number {
  const parsed = parseChordSymbol(symbol);
  return mod12((parsed?.rootPc ?? 0) + capo);
}

function rootName(symbol: string): string {
  const parsed = parseChordSymbol(symbol);
  return parsed?.rootName ?? symbol;
}

function shapeDiagram(symbol: string, sounding: string, capo: number): HelperDiagram {
  const grip = primaryStandardVoicing(symbol);
  return {
    symbol,
    sounding,
    frets: grip?.frets ?? [],
    fingers: grip?.fingers ?? [],
    barre: grip?.barre,
    capo,
    hint: grip?.hint ?? "",
  };
}

function diagramsFor(symbols: string[], context: HelperContext, capo: number): HelperDiagram[] {
  return symbols.map((symbol) => {
    const parsed = parseChordSymbol(symbol);
    const grip = parsed
      ? searchVoicings({
          openMidi: context.tuning.midi,
          capo,
          rootPc: parsed.rootPc,
          quality: parsed.quality,
          bassPc: parsed.bassPc ?? parsed.rootPc,
          limit: 1,
        })[0]
      : undefined;
    return {
      symbol,
      sounding: symbol,
      frets: grip?.frets ?? [],
      fingers: grip?.fingers ?? [],
      barre: grip?.barre,
      capo,
      hint: grip?.hint ?? "",
    };
  });
}
