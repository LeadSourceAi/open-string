import { describe, expect, it } from "vitest";
import { parseChordSymbol } from "../lib/music/chord";
import { describeKey, scoreKey } from "../lib/music/key";

function parsed(symbols: string[]) {
  return symbols.map((symbol) => {
    const chord = parseChordSymbol(symbol);
    expect(chord, symbol).not.toBeNull();
    return chord!;
  });
}

describe("key from typed chords", () => {
  it("reads G C D as G major", () => {
    expect(describeKey(parsed(["G", "C", "D"]))).toMatchObject({ pc: 7, mode: "major" });
  });

  it("detects minor keys from a minor tonic", () => {
    expect(describeKey(parsed(["Am", "F", "C", "G", "Am", "E", "Am"])).mode).toBe("minor");
  });

  it("scores a declared key near the detected one", () => {
    const chords = parsed(["G", "C", "D", "Em"]);
    const detected = describeKey(chords);
    expect(scoreKey(7, "major", chords)).toBeGreaterThanOrEqual(detected.score - 8);
  });
});
