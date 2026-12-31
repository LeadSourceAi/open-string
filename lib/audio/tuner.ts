import { centsBetween, noteName, stringNoteLabel } from "../music/pitch";

/** Stay inside this window to count as in tune. */
export const IN_TUNE_CENTS = 3;
/** Hold the string this long before a check mark and haptic. */
export const HOLD_MS = 500;
/** Drift past this and a check mark can clear, so a slip is obvious. */
export const RELEASE_CENTS = 15;

export type StringMatch = {
  index: number;
  cents: number;
  frequency: number;
};

export type TuneCue = "play" | "up" | "down" | "in-tune" | "all-tuned";

/**
 * Shift `frequency` by octaves until it sits next to `target`.
 * Guitar detectors often lock onto the octave above a low string.
 */
export function foldFrequencyToTarget(frequency: number, target: number): number {
  if (!(frequency > 0) || !(target > 0)) return frequency;
  let folded = frequency;
  while (centsBetween(folded, target) > 600) folded /= 2;
  while (centsBetween(folded, target) < -600) folded *= 2;
  return folded;
}

/**
 * Pick the string this pitch belongs to, after correcting octave errors.
 * A locked index always wins, and the pitch is folded onto that string.
 */
export function matchTuningString(
  frequency: number,
  targets: readonly number[],
  lockedIndex: number | null = null,
): StringMatch {
  if (targets.length === 0) {
    return { index: 0, cents: 0, frequency };
  }
  if (lockedIndex != null && lockedIndex >= 0 && lockedIndex < targets.length) {
    const folded = foldFrequencyToTarget(frequency, targets[lockedIndex]!);
    return {
      index: lockedIndex,
      cents: centsBetween(folded, targets[lockedIndex]!),
      frequency: folded,
    };
  }

  let best: StringMatch & { score: number; rawHz: number } = {
    index: 0,
    cents: 0,
    frequency,
    score: Number.POSITIVE_INFINITY,
    rawHz: Number.POSITIVE_INFINITY,
  };

  targets.forEach((target, index) => {
    const folded = foldFrequencyToTarget(frequency, target);
    const cents = centsBetween(folded, target);
    const folds = Math.abs(Math.log2(frequency / folded));
    // Octave errors almost always read high, so folding down is cheaper than folding up.
    const foldUp = folded > frequency * 1.01 ? 24 : 0;
    const score = Math.abs(cents) + folds * 10 + foldUp;
    const rawHz = Math.abs(frequency - target);
    if (score < best.score - 0.01 || (Math.abs(score - best.score) <= 0.01 && rawHz < best.rawHz)) {
      best = { index, cents, frequency: folded, score, rawHz };
    }
  });

  return { index: best.index, cents: best.cents, frequency: best.frequency };
}

export function tunerNoteName(midi: number, flats: boolean): string {
  return noteName(midi, flats);
}

export function tunerStringLabels(midi: readonly number[], flats: boolean): string[] {
  return midi.map((_, index) => stringNoteLabel(midi, index, flats));
}

export function tuneCue(cents: number | null, live: boolean, allTuned: boolean): TuneCue {
  if (allTuned && (!live || cents == null || Math.abs(cents) <= IN_TUNE_CENTS)) return "all-tuned";
  if (!live || cents == null) return "play";
  if (Math.abs(cents) <= IN_TUNE_CENTS) return "in-tune";
  return cents < 0 ? "up" : "down";
}

export function cueWords(cue: TuneCue): string {
  if (cue === "up") return "Tune up";
  if (cue === "down") return "Tune down";
  if (cue === "in-tune") return "In tune";
  if (cue === "all-tuned") return "All tuned";
  return "Play a string";
}

/** 0 when far away, 1 when inside the in-tune window. */
export function inTuneCloseness(cents: number | null): number {
  if (cents == null) return 0;
  const distance = Math.abs(cents);
  if (distance <= IN_TUNE_CENTS) return 1;
  if (distance >= 28) return 0;
  return 1 - (distance - IN_TUNE_CENTS) / (28 - IN_TUNE_CENTS);
}

/**
 * A string earns a check only after it stays in tune for HOLD_MS.
 * Brief blips do not count. A later slip past RELEASE_CENTS clears it.
 */
export class TuneHold {
  readonly settled: boolean[];
  private readonly holdStart: Array<number | null>;

  constructor(count = 6) {
    this.settled = Array.from({ length: count }, () => false);
    this.holdStart = Array.from({ length: count }, () => null);
  }

  update(index: number, cents: number | null, now: number): number | null {
    if (index < 0 || index >= this.settled.length) return null;
    if (cents == null || Math.abs(cents) > IN_TUNE_CENTS) {
      this.holdStart[index] = null;
      if (cents != null && Math.abs(cents) > RELEASE_CENTS) this.settled[index] = false;
      return null;
    }
    if (this.holdStart[index] == null) this.holdStart[index] = now;
    if (now - (this.holdStart[index] ?? now) >= HOLD_MS && !this.settled[index]) {
      this.settled[index] = true;
      return index;
    }
    return null;
  }

  allTuned(): boolean {
    return this.settled.length > 0 && this.settled.every(Boolean);
  }

  snapshot(): boolean[] {
    return [...this.settled];
  }

  /** Drop in-progress holds when the string goes quiet, without clearing check marks. */
  pause(): void {
    this.holdStart.fill(null);
  }

  reset(): void {
    this.settled.fill(false);
    this.holdStart.fill(null);
  }
}
