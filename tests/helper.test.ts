import { describe, expect, it } from "vitest";
import { answerQuestion, extractChords, normalizeHelperText, type HelperContext } from "../lib/helper";
import { TUNINGS } from "../lib/music/tunings";

const context: HelperContext = {
  tuning: TUNINGS[0]!,
  style: "beginner",
  sevenths: false,
};

describe("helper parser", () => {
  it("forgives capo spacing, case, and nocapo", () => {
    expect(normalizeHelperText("CAPO3  g c  nocapo")).toBe("capo 3 g c no capo");
    expect(extractChords("what key is g c d em")).toEqual(["G", "C", "D", "Em"]);
    expect(extractChords("bb and a#")).toEqual(["Bb", "A#"]);
  });

  it("turns capo 3 G C with no capo into Bb and Eb", () => {
    const answer = answerQuestion("capo 3 G C no capo", context);
    expect(answer.diagrams.map((chord) => chord.symbol)).toEqual(["Bb", "Eb"]);
    expect(answer.body).toContain("Bb");
    expect(answer.body).toContain("Eb");
    expect(answer.lines.some((line) => line.includes("Sounds Bb") && line.includes("Capo 3"))).toBe(true);
  });

  it("reads the key of G C D Em as G major", () => {
    const answer = answerQuestion("what key is G C D Em", context);
    expect(answer.title).toBe("G major");
    expect(answer.body.toLowerCase()).toContain("confidence");
  });

  it("explains capo 3 with G shapes as Bb", () => {
    const answer = answerQuestion("Capo 3 with G shapes?", context);
    expect(answer.lines[0]).toBe("Sounds Bb · Play G shape · Capo 3");
    expect(answer.actions[0]).toMatchObject({ kind: "wheel", songPc: 10, shapeId: "G" });
  });

  it("offers easier F grips and Drop D notes", () => {
    const easier = answerQuestion("Easier way to play F", context);
    expect(easier.diagrams.length).toBeGreaterThan(0);
    expect(easier.diagrams[0]?.frets).toHaveLength(6);
    const tuning = answerQuestion("How do I tune to Drop D?", context);
    expect(tuning.body).toContain("D A D G B E");
    expect(tuning.actions[0]).toMatchObject({ kind: "tuner", tuningId: "drop-d" });
  });

  it("names x32010 and lists D minor with vii°", () => {
    expect(answerQuestion("x32010", context).title).toBe("C");
    const minor = answerQuestion("Chords in D minor", context);
    expect(minor.title).toBe("D minor");
    expect(minor.diagrams.some((chord) => chord.symbol.includes("dim") || chord.sounding.includes("dim"))).toBe(true);
  });

  it("does not invent an answer it cannot parse", () => {
    const answer = answerQuestion("make me a hit song", context);
    expect(answer.diagrams).toEqual([]);
    expect(answer.suggestions.length).toBeGreaterThan(0);
    expect(answer.body.toLowerCase()).not.toContain("hit");
  });
});
