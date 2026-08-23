import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseProject } from "../src/contract.js";
import { planProject } from "../src/planner.js";

function makeInput(overrides: Record<string, unknown> = {}): unknown {
  return {
    schemaVersion: 1,
    project: "Test wall",
    unit: "mm",
    roll: { width: 500, length: 10_000, available: 2, headAllowance: 0 },
    pattern: { match: "straight", repeat: 500 },
    trim: { top: 0, bottom: 0 },
    walls: [{ id: "wall", width: 1_500, height: 2_400 }],
    ...overrides
  };
}

describe("planProject", () => {
  it("rounds straight-match drops to a whole vertical repeat", () => {
    const plan = planProject(parseProject(makeInput()));

    assert.equal(plan.status, "ready");
    assert.equal(plan.summary.strips, 3);
    assert.equal(plan.summary.rollsNeeded, 1);
    assert.ok(plan.walls[0]?.strips.every((strip) => strip.cutLengthUm === 2_500_000));
  });

  it("keeps random-match drops at measured height plus trim", () => {
    const plan = planProject(
      parseProject(
        makeInput({
          pattern: { match: "random" },
          trim: { top: 40, bottom: 60 }
        })
      )
    );

    assert.ok(plan.walls[0]?.strips.every((strip) => strip.cutLengthUm === 2_500_000));
    assert.equal(plan.summary.alignmentWasteUm, 0);
  });

  it("alternates half-drop installation phases while grouping cuts efficiently", () => {
    const plan = planProject(
      parseProject(
        makeInput({
          roll: { width: 500, length: 6_000, available: 2, headAllowance: 0 },
          pattern: { match: "half_drop", repeat: 1_000 },
          walls: [{ id: "wall", width: 2_000, height: 2_000, startPhase: 0 }]
        })
      )
    );

    assert.deepEqual(
      plan.walls[0]?.strips.map((strip) => strip.phaseUm),
      [0, 500_000, 0, 500_000]
    );
    assert.equal(plan.summary.rollsNeeded, 2);
    assert.equal(plan.summary.alignmentWasteUm, 500_000);
    assert.equal(plan.summary.optimal, true);
  });

  it("reports an inventory shortage without discarding the cut plan", () => {
    const plan = planProject(
      parseProject(
        makeInput({
          roll: { width: 500, length: 6_000, available: 1, headAllowance: 0 },
          pattern: { match: "half_drop", repeat: 1_000 },
          walls: [{ id: "wall", width: 2_000, height: 2_000, startPhase: 0 }]
        })
      )
    );

    assert.equal(plan.status, "shortage");
    assert.equal(plan.summary.rollsNeeded, 2);
    assert.equal(plan.summary.rollsShort, 1);
    assert.equal(plan.rolls.length, 2);
  });

  it("reports impossible when a required drop cannot fit on one roll", () => {
    const plan = planProject(
      parseProject(
        makeInput({
          roll: { width: 500, length: 2_000, available: 5, headAllowance: 0 },
          pattern: { match: "random" },
          walls: [{ id: "wall", width: 500, height: 2_001 }]
        })
      )
    );

    assert.equal(plan.status, "impossible");
    assert.equal(plan.summary.strategy, "unplanned");
    assert.ok(plan.assumptions.some((value) => /planning was not attempted/i.test(value)));
    assert.ok(plan.assumptions.every((value) => !/best-fit fallback/i.test(value)));
    assert.match(plan.issues[0]?.message ?? "", /wall-01/);
    assert.equal(plan.rolls.length, 0);
  });

  it("marks a deterministic fallback result as non-optimal", () => {
    const walls = Array.from({ length: 13 }, (_, index) => ({
      id: `wall-${index + 1}`,
      width: 500,
      height: 1_000 + index
    }));
    const plan = planProject(
      parseProject(
        makeInput({
          roll: { width: 500, length: 20_000, available: 1, headAllowance: 0 },
          pattern: { match: "random" },
          walls
        })
      )
    );

    assert.equal(plan.summary.optimal, false);
    assert.equal(plan.summary.strategy, "deterministic-best-fit");
    assert.equal(plan.summary.rollsNeeded, 1);
  });

  it("uses the fullest feasible roll in deterministic best fit", () => {
    const lengths = [9_000, 7_000, 6_000, 3_000, 2_000, 2_000, 1_000];
    const plan = planProject(
      parseProject(
        makeInput({
          roll: { width: 500, length: 10_000, available: 3, headAllowance: 0 },
          pattern: { match: "random" },
          walls: lengths.map((height, index) => ({
            id: `wall-${index + 1}`,
            width: 500,
            height
          }))
        })
      )
    );

    assert.equal(plan.summary.strategy, "deterministic-best-fit");
    assert.equal(plan.summary.rollsNeeded, 3);
    assert.equal(plan.status, "ready");
  });

  it("returns byte-for-byte equivalent plans for the same input", () => {
    const project = parseProject(makeInput());

    assert.deepEqual(planProject(project), planProject(project));
  });

  it("places every strip exactly once and every cut within its roll", () => {
    const plan = planProject(parseProject(makeInput()));
    const plannedIds = plan.rolls.flatMap((roll) => roll.cuts.map((cut) => cut.stripId));
    const installedIds = plan.walls.flatMap((wall) => wall.strips.map((strip) => strip.id));

    assert.deepEqual([...plannedIds].sort(), [...installedIds].sort());
    for (const roll of plan.rolls) {
      for (const cut of roll.cuts) {
        assert.ok(cut.startUm >= 0);
        assert.ok(cut.endUm <= roll.lengthUm);
        assert.ok(cut.endUm > cut.startUm);
      }
    }
  });
});
