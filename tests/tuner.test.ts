import { describe, expect, it } from "vitest";
import {
  foldFrequencyToTarget,
  HOLD_MS,
  IN_TUNE_CENTS,
  matchTuningString,
  TuneHold,
  tunerNoteName,
  tunerStringLabels,
} from "../lib/audio/tuner";
import { PitchSmoother } from "../lib/audio/smooth";
import { midiToFreq, noteName, stringNoteLabel } from "../lib/music/pitch";
import { tuningById } from "../lib/music/tunings";

function freqs(id: string): number[] {
  return tuningById(id).midi.map((midi) => midiToFreq(midi));
}

describe("note names without octaves", () => {
  it("shows the letter only", () => {
    expect(noteName(40, false)).toBe("E");
    expect(noteName(45, false)).toBe("A");
    expect(noteName(69, false)).toBe("A");
    expect(noteName(39, true)).toBe("Eb");
    expect(noteName(42, false)).toBe("F#");
    expect(noteName(46, true)).toBe("Bb");
    expect(tunerNoteName(64, false)).toBe("E");
    expect(noteName(40, false)).not.toMatch(/\d/);
  });

  it("tells the two E strings apart by position", () => {
    const standard = tuningById("standard").midi;
    expect(tunerStringLabels(standard, false)).toEqual(["Low E", "A", "D", "G", "B", "High E"]);
    expect(stringNoteLabel(standard, 0, false)).toBe("Low E");
    expect(stringNoteLabel(standard, 5, false)).toBe("High E");
  });
});

describe("nearest string across tunings", () => {
  it("finds each Standard string", () => {
    const targets = freqs("standard");
    targets.forEach((frequency, index) => {
      expect(matchTuningString(frequency, targets).index).toBe(index);
    });
    expect(matchTuningString(midiToFreq(40) * 2 ** (-12 / 1200), targets).index).toBe(0);
  });

  it("finds Drop D, including the dropped low string", () => {
    const targets = freqs("drop-d");
    expect(matchTuningString(midiToFreq(38), targets).index).toBe(0);
    expect(matchTuningString(midiToFreq(45), targets).index).toBe(1);
    expect(matchTuningString(midiToFreq(64), targets).index).toBe(5);
  });

  it("finds DADGAD strings, including the repeated D", () => {
    const targets = freqs("dadgad");
    expect(matchTuningString(midiToFreq(38), targets).index).toBe(0);
    expect(matchTuningString(midiToFreq(50), targets).index).toBe(2);
    expect(matchTuningString(midiToFreq(57), targets).index).toBe(4);
    expect(matchTuningString(midiToFreq(62), targets).index).toBe(5);
  });

  it("finds Open G strings", () => {
    const targets = freqs("open-g");
    expect(matchTuningString(midiToFreq(38), targets).index).toBe(0);
    expect(matchTuningString(midiToFreq(43), targets).index).toBe(1);
    expect(matchTuningString(midiToFreq(59), targets).index).toBe(4);
    expect(matchTuningString(midiToFreq(62), targets).index).toBe(5);
  });
});

describe("octave-error handling", () => {
  it("folds a high reading of low E back onto the low string", () => {
    const targets = freqs("standard");
    const octaveHigh = midiToFreq(40) * 2;
    const match = matchTuningString(octaveHigh, targets);
    expect(match.index).toBe(0);
    expect(match.frequency).toBeCloseTo(midiToFreq(40), 3);
    expect(Math.abs(match.cents)).toBeLessThan(1);
  });

  it("keeps a true high E on the high string", () => {
    const targets = freqs("standard");
    const match = matchTuningString(midiToFreq(64), targets);
    expect(match.index).toBe(5);
    expect(match.frequency).toBeCloseTo(midiToFreq(64), 3);
  });

  it("folds onto a locked string even when the detector jumps an octave", () => {
    const targets = freqs("standard");
    const folded = foldFrequencyToTarget(midiToFreq(40) * 2, targets[0]!);
    expect(folded).toBeCloseTo(midiToFreq(40), 3);
    const match = matchTuningString(midiToFreq(40) * 2, targets, 0);
    expect(match.index).toBe(0);
    expect(Math.abs(match.cents)).toBeLessThan(1);
  });
});

describe("in-tune hold", () => {
  it("needs about half a second in tune before a check mark", () => {
    const hold = new TuneHold();
    expect(hold.update(0, 1, 0)).toBeNull();
    expect(hold.update(0, 0.5, HOLD_MS - 20)).toBeNull();
    expect(hold.settled[0]).toBe(false);
    expect(hold.update(0, 0, HOLD_MS)).toBe(0);
    expect(hold.settled[0]).toBe(true);
  });

  it("resets the hold if the string drifts out before the wait finishes", () => {
    const hold = new TuneHold();
    hold.update(1, 0, 0);
    hold.update(1, IN_TUNE_CENTS + 2, 200);
    expect(hold.update(1, 0, 200 + HOLD_MS - 10)).toBeNull();
    expect(hold.settled[1]).toBe(false);
    expect(hold.update(1, 0, 200 + HOLD_MS - 10 + HOLD_MS)).toBe(1);
  });

  it("reports all tuned only after every string has been held", () => {
    const hold = new TuneHold();
    for (let index = 0; index < 6; index += 1) {
      hold.update(index, 0, 0);
      hold.update(index, 0, HOLD_MS);
    }
    expect(hold.allTuned()).toBe(true);
  });
});

describe("silence handling", () => {
  it("clears the smoothed pitch after a short quiet stretch", () => {
    const smoother = new PitchSmoother();
    for (let i = 0; i < 6; i += 1) smoother.push(110);
    expect(smoother.push(110)).toBeCloseTo(110, 3);
    expect(smoother.push(null)).toBeCloseTo(110, 3);
    for (let i = 0; i < 4; i += 1) smoother.push(null);
    expect(smoother.push(null)).toBeNull();
  });
});
