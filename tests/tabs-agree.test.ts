import { describe, expect, it } from "vitest";
import { activeShapePlan } from "../lib/music/capo";
import { plansForKey } from "../lib/music/tuning-key";
import { DEFAULT_STUDIO } from "../lib/studio";
import type { Mode } from "../lib/music/pitch";

describe("Wheel and Tunings agree on Standard", () => {
  it("gives the same capo for every key, mode and shape", () => {
    const shapes = ["auto", "G", "C", "D", "E", "A"] as const;
    for (const mode of ["major", "minor"] as Mode[]) {
      for (let pc = 0; pc < 12; pc += 1) {
        for (const shape of shapes) {
          const wheel = activeShapePlan(pc, mode, shape, "beginner", 0);
          const standard = plansForKey(pc, mode, shape, "beginner").find((plan) => plan.tuningId === "standard");
          expect(standard?.capo, `${pc} ${mode} ${shape}`).toBe(wheel.capo);
        }
      }
    }
  });

  it("starts new users on G major with the recommended shape", () => {
    expect(DEFAULT_STUDIO.songPc).toBe(7);
    expect(DEFAULT_STUDIO.shapeId).toBe("auto");
  });
});
