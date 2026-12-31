/** Pitch classes, spelling, MIDI, and frequencies. A4 = 440 Hz. */

export const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export const FLAT_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

/** Wheel labels, including the enharmonic pairs guitarists actually say. */
export const KEY_WHEEL = [
  { pc: 0, label: "C" },
  { pc: 1, label: "C#/Db" },
  { pc: 2, label: "D" },
  { pc: 3, label: "Eb" },
  { pc: 4, label: "E" },
  { pc: 5, label: "F" },
  { pc: 6, label: "F#/Gb" },
  { pc: 7, label: "G" },
  { pc: 8, label: "Ab" },
  { pc: 9, label: "A" },
  { pc: 10, label: "Bb" },
  { pc: 11, label: "B" },
] as const;

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
export type Letter = (typeof LETTERS)[number];

const NATURAL_PC: Record<Letter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export type Mode = "major" | "minor";

/** Standard tuning, low E to high E: E2 A2 D3 G3 B3 E4. */
export const STANDARD_MIDI = [40, 45, 50, 55, 59, 64] as const;

const MAJOR_TONIC_LETTER: Record<number, Letter> = {
  0: "C",
  1: "D",
  2: "D",
  3: "E",
  4: "E",
  5: "F",
  6: "F",
  7: "G",
  8: "A",
  9: "A",
  10: "B",
  11: "B",
};

const MINOR_TONIC_LETTER: Record<number, Letter> = {
  0: "C",
  1: "C",
  2: "D",
  3: "E",
  4: "E",
  5: "F",
  6: "F",
  7: "G",
  8: "G",
  9: "A",
  10: "B",
  11: "B",
};

const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10];

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function pcOf(midi: number): number {
  return mod12(midi);
}

export function midiToFreq(midi: number, a4 = 440): number {
  return a4 * 2 ** ((midi - 69) / 12);
}

export function freqToNearestMidi(freq: number, a4 = 440): number {
  return Math.round(69 + 12 * Math.log2(freq / a4));
}

/** Signed cents of `freq` relative to `target`. Positive means sharp. */
export function centsBetween(freq: number, target: number): number {
  return 1200 * Math.log2(freq / target);
}

export function nameToPc(name: string): number | null {
  const match = /^([A-G])([#b]{0,2})$/.exec(name);
  if (!match) return null;
  let pc = NATURAL_PC[match[1] as Letter];
  for (const accidental of match[2]) {
    pc += accidental === "#" ? 1 : -1;
  }
  return mod12(pc);
}

export function tonicLetter(mode: Mode, tonicPc: number): Letter {
  const table = mode === "major" ? MAJOR_TONIC_LETTER : MINOR_TONIC_LETTER;
  return table[mod12(tonicPc)];
}

export function accidental(delta: number): string {
  let d = delta;
  while (d > 6) d -= 12;
  while (d < -6) d += 12;
  if (d === 0) return "";
  if (d > 0) return "#".repeat(d);
  return "b".repeat(-d);
}

/** Spell one scale degree from a known tonic letter and pitch class. */
export function spellDegree(
  tonicLetterName: Letter,
  tonicPc: number,
  degreeIndex: number,
  interval: number,
): string {
  const letter = LETTERS[(LETTERS.indexOf(tonicLetterName) + degreeIndex) % 7];
  const target = mod12(tonicPc + interval);
  return letter + accidental(target - NATURAL_PC[letter]);
}

export function scaleNotes(mode: Mode, tonicPc: number): string[] {
  const letter = tonicLetter(mode, tonicPc);
  const intervals = mode === "major" ? MAJOR_INTERVALS : MINOR_INTERVALS;
  return intervals.map((interval, index) =>
    spellDegree(letter, tonicPc, index, interval),
  );
}

export function preferFlats(mode: Mode, tonicPc: number): boolean {
  return scaleNotes(mode, tonicPc).some((note) => note.includes("b"));
}

export function tonicName(mode: Mode, tonicPc: number): string {
  return scaleNotes(mode, tonicPc)[0];
}

export function keyName(mode: Mode, tonicPc: number): string {
  const tonic = tonicName(mode, tonicPc);
  return mode === "major" ? `${tonic} major` : `${tonic} minor`;
}

/** Spell a pitch class inside a key: diatonic notes use the scale, others follow the key signature. */
export function spellPcInKey(pc: number, mode: Mode, tonicPc: number): string {
  const letter = tonicLetter(mode, tonicPc);
  const intervals = mode === "major" ? MAJOR_INTERVALS : MINOR_INTERVALS;
  for (let index = 0; index < intervals.length; index += 1) {
    const target = mod12(tonicPc + intervals[index]);
    if (target === mod12(pc)) {
      return spellDegree(letter, tonicPc, index, intervals[index]);
    }
  }
  const names = preferFlats(mode, tonicPc) ? FLAT_NAMES : SHARP_NAMES;
  return names[mod12(pc)];
}

export function midiToSpelled(midi: number, flats: boolean): { name: string; octave: number } {
  const octave = Math.floor(midi / 12) - 1;
  const name = (flats ? FLAT_NAMES : SHARP_NAMES)[pcOf(midi)];
  return { name, octave };
}

export function midiLabel(midi: number, flats: boolean): string {
  const { name, octave } = midiToSpelled(midi, flats);
  return `${name}${octave}`;
}

/** User-facing note name with no octave number: A, F#, Bb. */
export function noteName(midi: number, flats: boolean): string {
  return midiToSpelled(midi, flats).name;
}

/**
 * Spoken string label. Repeated names use low/high instead of octave numbers,
 * so the two E strings stay easy to tell apart.
 */
export function stringNoteLabel(midi: readonly number[], index: number, flats: boolean): string {
  const name = noteName(midi[index] ?? 0, flats);
  const matches = midi
    .map((note, cursor) => (noteName(note, flats) === name ? cursor : -1))
    .filter((cursor) => cursor >= 0);
  if (matches.length < 2) return name;
  if (index === matches[0]) return `Low ${name}`;
  if (index === matches[matches.length - 1]) return `High ${name}`;
  return name;
}

/** Frets are relative to the capo. -1 is muted. Open strings are stopped by the capo. */
export function soundingMidis(
  openMidi: readonly number[],
  frets: readonly number[],
  capo = 0,
): (number | null)[] {
  return frets.map((fret, index) =>
    fret < 0 ? null : openMidi[index] + capo + fret,
  );
}

export function soundingFrequencies(
  openMidi: readonly number[],
  frets: readonly number[],
  capo = 0,
): number[] {
  return soundingMidis(openMidi, frets, capo)
    .filter((midi): midi is number => midi != null)
    .map(midiToFreq);
}
