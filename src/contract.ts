export type Unit = "mm" | "cm" | "in";
export type MatchType = "random" | "straight" | "half_drop";

export interface ValidatedRoll {
  widthUm: number;
  lengthUm: number;
  available?: number;
  headAllowanceUm: number;
}

export interface ValidatedPattern {
  match: MatchType;
  repeatUm: number | null;
}

export interface ValidatedTrim {
  topUm: number;
  bottomUm: number;
}

export interface ValidatedWall {
  id: string;
  widthUm: number;
  heightUm: number;
  startPhase: 0 | 1;
}

export interface ValidatedProject {
  schemaVersion: 1;
  project: string;
  unit: Unit;
  roll: ValidatedRoll;
  pattern: ValidatedPattern;
  trim: ValidatedTrim;
  walls: ValidatedWall[];
}

const UNIT_MICROMETRES: Readonly<Record<Unit, number>> = {
  mm: 1_000,
  cm: 10_000,
  in: 25_400
};

export class InputError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "InputError";
    this.code = code;
  }
}

export function parseProject(input: unknown): ValidatedProject {
  const root = objectAt(input, "$", [
    "schemaVersion",
    "project",
    "unit",
    "roll",
    "pattern",
    "trim",
    "walls"
  ], ["schemaVersion", "project", "unit", "roll", "pattern", "trim", "walls"]);

  if (integerAt(root.schemaVersion, "schemaVersion", 1) !== 1) {
    throw new InputError("UNSUPPORTED_SCHEMA", "schemaVersion must be 1");
  }

  const project = textAt(root.project, "project", 120);
  const unit = unitAt(root.unit);
  const factor = UNIT_MICROMETRES[unit];
  const rollInput = objectAt(
    root.roll,
    "roll",
    ["width", "length", "available", "headAllowance"],
    ["width", "length", "headAllowance"]
  );
  const patternInput = recordAt(root.pattern, "pattern");
  const trimInput = objectAt(root.trim, "trim", ["top", "bottom"], ["top", "bottom"]);

  const roll: ValidatedRoll = {
    widthUm: measurementAt(rollInput.width, "roll.width", factor, false),
    lengthUm: measurementAt(rollInput.length, "roll.length", factor, false),
    headAllowanceUm: measurementAt(
      rollInput.headAllowance,
      "roll.headAllowance",
      factor,
      true
    ),
    ...(rollInput.available === undefined
      ? {}
      : { available: integerAt(rollInput.available, "roll.available", 1_000_000, 0) })
  };

  if (roll.headAllowanceUm >= roll.lengthUm) {
    throw new InputError(
      "INVALID_MEASUREMENT",
      "roll.headAllowance must be smaller than roll.length"
    );
  }

  const pattern = parsePattern(patternInput, factor);
  const trim: ValidatedTrim = {
    topUm: measurementAt(trimInput.top, "trim.top", factor, true),
    bottomUm: measurementAt(trimInput.bottom, "trim.bottom", factor, true)
  };
  const wallInputs = arrayAt(root.walls, "walls", 1, 100);
  const walls = wallInputs.map((value, index) =>
    parseWall(value, index, factor, pattern.match)
  );

  const wallIds = new Set<string>();
  let totalStrips = 0;
  for (const wall of walls) {
    if (wallIds.has(wall.id)) {
      throw new InputError("DUPLICATE_WALL_ID", `walls contains duplicate id: ${wall.id}`);
    }
    wallIds.add(wall.id);
    totalStrips += Math.ceil(wall.widthUm / roll.widthUm);
  }
  if (totalStrips > 5_000) {
    throw new InputError(
      "TOO_MANY_STRIPS",
      `project expands to ${totalStrips} strips; split it into projects of at most 5000 strips`
    );
  }

  const maximumDrop = Math.max(...walls.map((wall) => wall.heightUm));
  if (!Number.isSafeInteger(maximumDrop + trim.topUm + trim.bottomUm)) {
    throw new InputError("MEASUREMENT_TOO_LARGE", "wall height plus trim exceeds safe precision");
  }

  return {
    schemaVersion: 1,
    project,
    unit,
    roll,
    pattern,
    trim,
    walls
  };
}

export function formatMeasurement(valueUm: number, unit: Unit): string {
  const value = valueUm / UNIT_MICROMETRES[unit];
  const fixed = value.toFixed(unit === "in" ? 3 : 2);
  const compact = fixed.replace(/(?:\.0+|(\.\d+?)0+)$/u, "$1");
  return `${compact} ${unit}`;
}

function parsePattern(input: Record<string, unknown>, factor: number): ValidatedPattern {
  const match = input.match;
  if (match === "random") {
    assertFields(input, "pattern", ["match"], ["match"]);
    return { match, repeatUm: null };
  }
  if (match === "straight" || match === "half_drop") {
    assertFields(input, "pattern", ["match", "repeat"], ["match", "repeat"]);
    return {
      match,
      repeatUm: measurementAt(input.repeat, "pattern.repeat", factor, false)
    };
  }
  throw new InputError(
    "INVALID_ENUM",
    'pattern.match must be one of "random", "straight", or "half_drop"'
  );
}

function parseWall(
  value: unknown,
  index: number,
  factor: number,
  match: MatchType
): ValidatedWall {
  const path = `walls[${index}]`;
  const wall = objectAt(value, path, ["id", "width", "height", "startPhase"], [
    "id",
    "width",
    "height"
  ]);
  if (match !== "half_drop" && wall.startPhase !== undefined) {
    throw new InputError(
      "UNSUPPORTED_FIELD",
      `${path}.startPhase is only supported for pattern.match "half_drop"`
    );
  }
  const startPhase =
    wall.startPhase === undefined ? 0 : integerAt(wall.startPhase, `${path}.startPhase`, 1);

  return {
    id: textAt(wall.id, `${path}.id`, 80),
    widthUm: measurementAt(wall.width, `${path}.width`, factor, false),
    heightUm: measurementAt(wall.height, `${path}.height`, factor, false),
    startPhase: startPhase as 0 | 1
  };
}

function objectAt(
  value: unknown,
  path: string,
  allowed: readonly string[],
  required: readonly string[]
): Record<string, unknown> {
  const record = recordAt(value, path);
  assertFields(record, path, allowed, required);
  return record;
}

function recordAt(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InputError("INVALID_TYPE", `${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function assertFields(
  value: Record<string, unknown>,
  path: string,
  allowed: readonly string[],
  required: readonly string[]
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      const field = path === "$" ? key : `${path}.${key}`;
      throw new InputError("UNKNOWN_FIELD", `unknown field: ${field}`);
    }
  }
  for (const key of required) {
    if (!(key in value)) {
      const field = path === "$" ? key : `${path}.${key}`;
      throw new InputError("MISSING_FIELD", `missing required field: ${field}`);
    }
  }
}

function textAt(value: unknown, path: string, maximumLength: number): string {
  if (typeof value !== "string") {
    throw new InputError("INVALID_TYPE", `${path} must be a string`);
  }
  const text = value.trim();
  if (text.length === 0 || text.length > maximumLength) {
    throw new InputError(
      "INVALID_TEXT",
      `${path} must contain 1 to ${maximumLength} characters after trimming`
    );
  }
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(text)) {
    throw new InputError(
      "INVALID_TEXT",
      `${path} must not contain control or line-separator characters`
    );
  }
  return text;
}

function unitAt(value: unknown): Unit {
  if (value === "mm" || value === "cm" || value === "in") {
    return value;
  }
  throw new InputError("INVALID_ENUM", 'unit must be one of "mm", "cm", or "in"');
}

function measurementAt(
  value: unknown,
  path: string,
  factor: number,
  allowZero: boolean
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new InputError("INVALID_TYPE", `${path} must be a finite number`);
  }
  if (allowZero ? value < 0 : value <= 0) {
    throw new InputError(
      "INVALID_MEASUREMENT",
      `${path} must be ${allowZero ? "zero or greater" : "greater than zero"}`
    );
  }
  const converted = Math.round(value * factor);
  if (!Number.isSafeInteger(converted) || (!allowZero && converted === 0)) {
    throw new InputError("MEASUREMENT_TOO_LARGE", `${path} exceeds safe precision`);
  }
  return converted;
}

function integerAt(value: unknown, path: string, maximum: number, minimum = 0): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new InputError(
      "INVALID_INTEGER",
      `${path} must be an integer from ${minimum} to ${maximum}`
    );
  }
  return value;
}

function arrayAt(
  value: unknown,
  path: string,
  minimumLength: number,
  maximumLength: number
): unknown[] {
  if (!Array.isArray(value)) {
    throw new InputError("INVALID_TYPE", `${path} must be an array`);
  }
  if (value.length < minimumLength || value.length > maximumLength) {
    throw new InputError(
      "INVALID_LENGTH",
      `${path} must contain ${minimumLength} to ${maximumLength} items`
    );
  }
  return value;
}
