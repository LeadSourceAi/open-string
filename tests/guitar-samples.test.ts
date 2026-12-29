import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUITAR_SAMPLE_HIGH,
  GUITAR_SAMPLE_LOW,
  midiToFrequency,
  midiToSampleName,
  sampleForFrequency,
} from "../lib/audio/samples";

const sampleDir = path.join(process.cwd(), "public/samples/guitar");

describe("recorded steel-string samples", () => {
  it("keeps playback within a semitone of a real recorded note", () => {
    const lowE = midiToFrequency(40);
    const low = sampleForFrequency(lowE);
    expect(low.name).toBe("E2");
    expect(low.file).toBe("/samples/guitar/E2.mp3");
    expect(low.playbackRate).toBeCloseTo(1, 5);

    const between = midiToFrequency(40.4);
    const shifted = sampleForFrequency(between);
    expect(Math.abs(12 * Math.log2(shifted.playbackRate))).toBeLessThan(1);

    expect(sampleForFrequency(midiToFrequency(36)).name).toBe("C2");
    expect(sampleForFrequency(midiToFrequency(88)).name).toBe("E6");
    expect(sampleForFrequency(20).midi).toBe(GUITAR_SAMPLE_LOW);
    expect(sampleForFrequency(8000).midi).toBe(GUITAR_SAMPLE_HIGH);
  });

  it("ships a non-empty MP3 for every note from C2 through E6", () => {
    const names = new Set(
      readdirSync(sampleDir).filter((file) => file.endsWith(".mp3")),
    );
    expect(names.size).toBe(GUITAR_SAMPLE_HIGH - GUITAR_SAMPLE_LOW + 1);
    for (let midi = GUITAR_SAMPLE_LOW; midi <= GUITAR_SAMPLE_HIGH; midi += 1) {
      const file = `${midiToSampleName(midi)}.mp3`;
      expect(names.has(file), file).toBe(true);
      const full = path.join(sampleDir, file);
      const size = statSync(full).size;
      expect(size, file).toBeGreaterThan(8000);
      const header = readFileSync(full).subarray(0, 3);
      const id3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
      const frame = header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
      expect(id3 || frame, `${file} is not an mp3`).toBe(true);
    }
  });
});
