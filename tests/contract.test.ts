import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { InputError, parseProject } from "../src/contract.js";

function validInput(): unknown {
  return {
    schemaVersion: 1,
    project: "Botanical wall",
    unit: "cm",
    roll: { width: 52, length: 1000, available: 3, headAllowance: 64 },
    pattern: { match: "half_drop", repeat: 64 },
    trim: { top: 5, bottom: 5 },
    walls: [{ id: "north", width: 468, height: 240, startPhase: 0 }]
  };
}

function expectInputError(action: () => unknown, code: string): InputError {
  assert.throws(action, (error: unknown) => {
    assert.ok(error instanceof InputError);
    assert.equal(error.code, code);
    return true;
  });

  try {
    action();
  } catch (error: unknown) {
    assert.ok(error instanceof InputError);
    return error;
  }
  throw new Error("Expected InputError");
}

describe("parseProject", () => {
  it("converts all external measurements to integer micrometres once", () => {
    const project = parseProject(validInput());

    assert.equal(project.roll.widthUm, 520_000);
    assert.equal(project.roll.lengthUm, 10_000_000);
    assert.equal(project.pattern.repeatUm, 640_000);
    assert.equal(project.walls[0]?.heightUm, 2_400_000);
  });

  it("rejects unknown fields with their exact input path", () => {
    const input = validInput() as Record<string, unknown>;
    const walls = input.walls as Array<Record<string, unknown>>;
    walls[0]!.nickname = "typo";

    const error = expectInputError(() => parseProject(input), "UNKNOWN_FIELD");
    assert.match(error.message, /walls\[0\]\.nickname/);
  });

  it("requires a repeat for patterned wallpaper", () => {
    const input = validInput() as Record<string, unknown>;
    input.pattern = { match: "straight" };

    expectInputError(() => parseProject(input), "MISSING_FIELD");
  });

  it("rejects duplicate wall identifiers", () => {
    const input = validInput() as Record<string, unknown>;
    const walls = input.walls as Array<Record<string, unknown>>;
    input.walls = [...walls, { ...walls[0] }];

    expectInputError(() => parseProject(input), "DUPLICATE_WALL_ID");
  });

  it("only accepts startPhase for a half-drop project", () => {
    const input = validInput() as Record<string, unknown>;
    input.pattern = { match: "straight", repeat: 64 };

    expectInputError(() => parseProject(input), "UNSUPPORTED_FIELD");
  });

  it("rejects control characters in user-visible labels", () => {
    const input = validInput() as Record<string, unknown>;
    input.project = "\u001b[31mforged terminal status";

    expectInputError(() => parseProject(input), "INVALID_TEXT");
  });
});
