import { MAX_CUSTOM_TUNINGS, MAX_TUNING_NAME } from "../limits";
import type { Voicing } from "./voicing";
import { STANDARD_MIDI } from "./pitch";

export type TuningId =
  | "standard"
  | "half-step"
  | "drop-d"
  | "double-drop-d"
  | "dadgad"
  | "open-d"
  | "open-g"
  | "open-e"
  | "open-c"
  | "facgce"
  | "daeace";

type Grip = {
  symbol: string;
  frets: number[];
  fingers: number[];
  hint: string;
  vibes?: Array<"open" | "jazzy">;
};

export type CustomTuning = {
  id: string;
  name: string;
  /** Low string to high string. */
  midi: number[];
};

export type Tuning = {
  id: string;
  name: string;
  /** Low string to high string, MIDI note numbers. */
  midi: number[];
  flats: boolean;
  character: string;
  bestKeys: string[];
  chords: Voicing[];
  custom?: boolean;
};

function chords(tuningId: string, grips: Grip[]): Voicing[] {
  return grips.map((grip, index) => ({
    id: `${tuningId}-${index}-${grip.symbol}`,
    symbol: grip.symbol,
    frets: grip.frets,
    fingers: grip.fingers,
    vibes: grip.vibes ?? ["open"],
    hint: grip.hint,
  }));
}

const g = (
  symbol: string,
  frets: number[],
  fingers: number[],
  hint: string,
  vibes?: Array<"open" | "jazzy">,
): Grip => ({ symbol, frets, fingers, hint, vibes });

export const TUNINGS: Tuning[] = [
  {
    id: "standard",
    name: "Standard",
    midi: [...STANDARD_MIDI],
    flats: false,
    character:
      "The reference tuning. Balanced tension, familiar cowboy chords, and a shape for every key.",
    bestKeys: ["C", "G", "D", "A", "E", "Am", "Em"],
    chords: [],
  },
  {
    id: "half-step",
    name: "Half-Step Down",
    midi: [39, 44, 49, 54, 58, 63],
    flats: true,
    character:
      "Every string is one semitone flat. The same grips you already know sound warmer and sit a little easier under the fingers — and a half step lower for the singer.",
    bestKeys: ["B", "F#", "C#", "Eb", "Bb", "Ab"],
    chords: [],
  },
  {
    id: "drop-d",
    name: "Drop D",
    midi: [38, 45, 50, 55, 59, 64],
    flats: false,
    character:
      "Only the low E drops to D. Power chords on the bottom strings are one finger, and D chords gain a piano-like low root.",
    bestKeys: ["D", "G", "A", "Dm", "Em"],
    chords: chords("drop-d", [
      g("D", [0, 0, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], "Full D with the open low D"),
      g("D5", [0, 0, 0, 2, 3, -1], [0, 0, 0, 1, 2, 0], "Low D power chord, one shape"),
      g("Dsus2", [0, 0, 0, 2, 3, 0], [0, 0, 0, 1, 3, 0], "Open high E colors the D"),
      g("Dadd4", [0, 0, 0, 0, 3, 2], [0, 0, 0, 0, 2, 1], "Open G string is the 4th"),
      g("G", [5, -1, 0, 0, 0, 3], [2, 0, 0, 0, 0, 1], "G with the low root on the 6th string"),
      g("Gadd9", [5, -1, 0, 2, 0, 3], [2, 0, 0, 3, 0, 1], "Gadd9 over the dropped D string"),
      g("A", [-1, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0], "Standard A — the low string stays out"),
      g("Em", [2, 2, 2, 0, 0, 0], [1, 2, 3, 0, 0, 0], "Em, with the low E fretted back in"),
      g("C", [-1, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], "Standard C"),
      g("Asus2", [-1, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0], "Open Asus2"),
    ]),
  },
  {
    id: "double-drop-d",
    name: "Double Drop D",
    midi: [38, 45, 50, 55, 59, 62],
    flats: false,
    character:
      "Both E strings sit at D. The outside strings drone in unison octaves — roomy fingerstyle, folk, and unaccompanied ballads.",
    bestKeys: ["D", "G", "A", "Dm"],
    chords: chords("double-drop-d", [
      g("D5", [0, 0, 0, 2, 3, -1], [0, 0, 0, 1, 2, 0], "Open D5, high string muted"),
      g("D", [0, 0, 0, 2, 3, 4], [0, 0, 0, 1, 2, 4], "D major — high string takes the 3rd"),
      g("Dsus2", [0, 0, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], "High string adds the 2nd"),
      g("G", [5, -1, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0], "One finger, open high D is the 5th"),
      g("A", [-1, 0, 2, 2, 2, 2], [0, 0, 1, 1, 1, 1], "Barre the top four at fret 2"),
      g("Em7", [2, 2, 2, 0, 0, 0], [1, 2, 3, 0, 0, 0], "The open high D is the flat 7"),
    ]),
  },
  {
    id: "dadgad",
    name: "DADGAD",
    midi: [38, 45, 50, 55, 57, 62],
    flats: false,
    character:
      "D modal tuning. Open strings are already a Dsus4, so drones, moving bass notes, and Celtic or contemporary fingerstyle sit naturally.",
    bestKeys: ["D", "G", "C", "Dm"],
    chords: chords("dadgad", [
      g("Dsus4", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "The open strum — the signature of the tuning"),
      g("D5", [0, 0, 0, -1, 0, 0], [0, 0, 0, 0, 0, 0], "Mute the G string for a pure fifth"),
      g("G", [5, 2, 0, 0, 2, 0], [3, 1, 0, 0, 2, 0], "Full G, B on the A and the retuned 2nd string"),
      g("Gsus2", [5, 5, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0], "Low G with the open A as the 9th"),
      g("Cadd9", [-1, 3, 2, 0, 3, 0], [0, 2, 1, 0, 3, 0], "Cadd9, open high D is the 9th"),
      g("A7sus4", [7, 0, 2, 0, 0, 0], [3, 0, 1, 0, 0, 0], "A7sus4 over the open A drones"),
    ]),
  },
  {
    id: "open-d",
    name: "Open D",
    midi: [38, 45, 50, 54, 57, 62],
    flats: false,
    character:
      "Open strings are a D major chord. Barre one finger anywhere on the neck and you have another major chord — the tuning of slide blues and a lot of open-string rock.",
    bestKeys: ["D", "G", "A", "C", "Dm"],
    chords: chords("open-d", [
      g("D", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "Open D major"),
      g("E", [2, 2, 2, 2, 2, 2], [1, 1, 1, 1, 1, 1], "One-finger E"),
      g("F", [3, 3, 3, 3, 3, 3], [1, 1, 1, 1, 1, 1], "One-finger F"),
      g("G", [5, 5, 5, 5, 5, 5], [1, 1, 1, 1, 1, 1], "One-finger G"),
      g("A", [7, 7, 7, 7, 7, 7], [1, 1, 1, 1, 1, 1], "One-finger A"),
      g("C", [10, 10, 10, 10, 10, 10], [1, 1, 1, 1, 1, 1], "One-finger C"),
      g("Aadd4", [7, 7, 7, 7, 7, 0], [1, 1, 1, 1, 1, 0], "A barre with the open D as the 4th"),
      g("Dm", [0, 0, 3, -1, 0, 3], [0, 0, 1, 0, 0, 2], "Mute the F# string and add the minor 3rd"),
    ]),
  },
  {
    id: "open-g",
    name: "Open G",
    midi: [38, 43, 50, 55, 59, 62],
    flats: false,
    character:
      "Delta blues and Keith Richards territory. Open strings are G major with D in the bass. Barre for major chords; lift or mute the B string to change the color.",
    bestKeys: ["G", "C", "D", "Em", "A"],
    chords: chords("open-g", [
      g("G/D", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "The open strum"),
      g("G", [5, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0], "G with the root on the 6th string"),
      g("A", [7, 2, 2, 2, 2, 2], [2, 1, 1, 1, 1, 1], "A major, root on the low string"),
      g("C/G", [5, 5, 5, 5, 5, 5], [1, 1, 1, 1, 1, 1], "One-finger C over G"),
      g("D/A", [7, 7, 7, 7, 7, 7], [1, 1, 1, 1, 1, 1], "One-finger D over A"),
      g("Em", [2, 0, 2, 0, 0, 2], [1, 0, 2, 0, 0, 3], "Em with the open G and B"),
      g("Gm/D", [0, 3, 0, 0, -1, 0], [0, 1, 0, 0, 0, 0], "Minor color, B string muted"),
      g("Gm", [5, 3, 0, 0, -1, 0], [2, 1, 0, 0, 0, 0], "Gm with a fretted root"),
    ]),
  },
  {
    id: "open-e",
    name: "Open E",
    midi: [40, 47, 52, 56, 59, 64],
    flats: false,
    character:
      "Open D brought up a whole step, so the open chord is E major. Big, bright, and higher tension — one finger still builds every major chord.",
    bestKeys: ["E", "A", "B", "G", "D"],
    chords: chords("open-e", [
      g("E", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "Open E major"),
      g("F", [1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1], "One-finger F"),
      g("G", [3, 3, 3, 3, 3, 3], [1, 1, 1, 1, 1, 1], "One-finger G"),
      g("A", [5, 5, 5, 5, 5, 5], [1, 1, 1, 1, 1, 1], "One-finger A"),
      g("B", [7, 7, 7, 7, 7, 7], [1, 1, 1, 1, 1, 1], "One-finger B"),
      g("C", [8, 8, 8, 8, 8, 8], [1, 1, 1, 1, 1, 1], "One-finger C"),
      g("D", [10, 10, 10, 10, 10, 10], [1, 1, 1, 1, 1, 1], "One-finger D"),
    ]),
  },
  {
    id: "open-c",
    name: "Open C",
    midi: [36, 43, 48, 55, 60, 64],
    flats: false,
    character:
      "Open strings are C major, with a huge low C under everything. A favorite for singer-songwriter drones and slow harmonic rhythm.",
    bestKeys: ["C", "F", "G", "D", "Am"],
    chords: chords("open-c", [
      g("C", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "Open C major"),
      g("Cmaj7", [0, 0, 0, 4, 0, 0], [0, 0, 0, 1, 0, 0], "Raise the G string to B"),
      g("D", [2, 2, 2, 2, 2, 2], [1, 1, 1, 1, 1, 1], "One-finger D"),
      g("E", [4, 4, 4, 4, 4, 4], [1, 1, 1, 1, 1, 1], "One-finger E"),
      g("F", [5, 5, 5, 5, 5, 5], [1, 1, 1, 1, 1, 1], "One-finger F"),
      g("G", [7, 7, 7, 7, 7, 7], [1, 1, 1, 1, 1, 1], "One-finger G"),
      g("A", [9, 9, 9, 9, 9, 9], [1, 1, 1, 1, 1, 1], "One-finger A"),
      g("Am", [-1, 2, 4, 2, 0, 0], [0, 1, 3, 2, 0, 0], "Am using the open C and E"),
    ]),
  },
  {
    id: "facgce",
    name: "FACGCE",
    midi: [41, 45, 48, 55, 60, 64],
    flats: false,
    character:
      "A modern acoustic tuning. Do nothing and the open strings are already Fmaj9 — lush before you fret a note. Partial mutes turn it into C and Am7.",
    bestKeys: ["F", "C", "Am", "G"],
    chords: chords("facgce", [
      g("Fmaj9", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "The open strum", ["open", "jazzy"]),
      g("C", [-1, -1, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "Mute the low F and A"),
      g("Am7", [-1, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "Open from the A string", ["open", "jazzy"]),
      g("G", [2, 2, 2, 0, -1, 3], [1, 1, 1, 0, 0, 2], "G major, C string muted"),
    ]),
  },
  {
    id: "daeace",
    name: "DAEAC#E",
    midi: [38, 45, 52, 57, 61, 64],
    flats: false,
    character:
      "A bright drone tuning. Open strings spell Dmaj7sus2 — airy, suspended, and built for fingerstyle that lets the high strings ring.",
    bestKeys: ["D", "G", "A", "Bm"],
    chords: chords("daeace", [
      g("Dmaj7sus2", [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], "The open strum", ["open", "jazzy"]),
    ]),
  },
];

const BY_ID = new Map(TUNINGS.map((tuning) => [tuning.id, tuning]));

export function tuningById(id: string): Tuning {
  return BY_ID.get(id as TuningId) ?? TUNINGS[0];
}

export function parseCustomTunings(value: unknown): CustomTuning[] {
  if (!Array.isArray(value)) return [];
  const tunings: CustomTuning[] = [];
  for (const entry of value.slice(0, MAX_CUSTOM_TUNINGS)) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<CustomTuning>;
    if (typeof raw.id !== "string" || typeof raw.name !== "string" || !raw.name.trim()) continue;
    if (!/^[A-Za-z0-9:_-]{1,64}$/.test(raw.id)) continue;
    if (!Array.isArray(raw.midi) || raw.midi.length !== 6) continue;
    const midi = raw.midi.map(Number);
    if (midi.some((note) => !Number.isInteger(note) || note < 24 || note > 90)) continue;
    tunings.push({ id: raw.id, name: raw.name.trim().slice(0, MAX_TUNING_NAME), midi });
  }
  return tunings;
}

export function resolveTuning(id: string, customs: readonly CustomTuning[] = []): Tuning {
  if (id.startsWith("custom:")) {
    const customId = id.slice("custom:".length);
    const found = customs.find((tuning) => tuning.id === customId);
    if (found) {
      return {
        id,
        name: found.name,
        midi: found.midi,
        flats: false,
        character: "Built on this device. Chords, the capo, and the tuner all use these six pitches.",
        bestKeys: [],
        chords: [],
        custom: true,
      };
    }
  }
  return tuningById(id);
}

/** Null when strings are not a uniform shift from standard (drop and open tunings). */
export function uniformOffset(tuning: Tuning): number | null {
  const offsets = tuning.midi.map((midi, index) => midi - STANDARD_MIDI[index]);
  return offsets.every((offset) => offset === offsets[0]) ? offsets[0] : null;
}

export function stringDeltas(tuning: Tuning): number[] {
  return tuning.midi.map((midi, index) => midi - STANDARD_MIDI[index]);
}
