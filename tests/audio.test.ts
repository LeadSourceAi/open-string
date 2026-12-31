import { describe, expect, it } from "vitest";
import { closestTarget, median, PitchSmoother } from "../lib/audio/smooth";
import { synthesizeHarmonics, yinPitch } from "../lib/audio/yin";
import { centsBetween, midiToFreq } from "../lib/music/pitch";

describe("YIN pitch detection", () => {
  const sampleRate = 44100;

  function detect(frequency: number, rate = sampleRate) {
    const buffer = synthesizeHarmonics(frequency, rate, 4096);
    return yinPitch(buffer, { sampleRate: rate });
  }

  it("finds guitar-range fundamentals within half a hertz", () => {
    for (const frequency of [82.4069, 110, 146.832, 196, 246.942, 329.628]) {
      const result = detect(frequency);
      expect(result, `missing ${frequency}`).not.toBeNull();
      expect(result!.frequency).toBeCloseTo(frequency, 0);
    }
  });

  it("resolves a 10 cent sharp E2", () => {
    const target = midiToFreq(40);
    const sharp = target * 2 ** (10 / 1200);
    const result = detect(sharp);
    expect(result).not.toBeNull();
    expect(centsBetween(result!.frequency, target)).toBeGreaterThan(8);
    expect(centsBetween(result!.frequency, target)).toBeLessThan(12);
  });

  it("works at 48 kHz and rejects silence", () => {
    const result = detect(110, 48000);
    expect(result!.frequency).toBeCloseTo(110, 0);
    const quiet = yinPitch(new Float32Array(4096), { sampleRate });
    expect(quiet).toBeNull();
  });
});

describe("pitch smoothing", () => {
  it("takes a median and follows a new string immediately", () => {
    expect(median([100, 100, 500, 100, 100])).toBe(100);
    const smoother = new PitchSmoother();
    for (let i = 0; i < 6; i += 1) smoother.push(100);
    expect(smoother.push(100)).toBeCloseTo(100, 3);
    expect(smoother.push(200)).toBeCloseTo(200, 3);
  });

  it("picks the nearest string", () => {
    const strings = [82.41, 110, 146.83, 196, 246.94, 329.63];
    expect(closestTarget(112, strings).index).toBe(1);
    expect(Math.abs(closestTarget(110, strings).cents)).toBeLessThan(3);
  });
});
