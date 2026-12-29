/** MusyngKite acoustic_guitar_steel, one real recording per MIDI note. */

export const GUITAR_SAMPLE_LOW = 36; // C2
export const GUITAR_SAMPLE_HIGH = 88; // E6

const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"] as const;

export type GuitarSample = {
  midi: number;
  name: string;
  file: string;
  /** Multiply the sample's native pitch to reach `frequency`. Within about half a semitone. */
  playbackRate: number;
};

export function midiToSampleName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${FLAT_NAMES[pc]}${octave}`;
}

export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Nearest recorded note for a pitch, so playbackRate stays near 1. */
export function sampleForFrequency(frequency: number): GuitarSample {
  const exact = frequencyToMidi(frequency);
  const midi = Math.max(GUITAR_SAMPLE_LOW, Math.min(GUITAR_SAMPLE_HIGH, Math.round(exact)));
  const name = midiToSampleName(midi);
  return {
    midi,
    name,
    file: `/samples/guitar/${name}.mp3`,
    playbackRate: frequency / midiToFrequency(midi),
  };
}
