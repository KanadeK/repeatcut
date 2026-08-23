import type { MatchType, Unit, ValidatedProject } from "./contract.js";
import { VERSION } from "./version.js";

export type PlanStatus = "ready" | "shortage" | "impossible";
export type PlanningStrategy = "exact-pattern-dp" | "deterministic-best-fit" | "unplanned";

export interface StripPlan {
  id: string;
  wallId: string;
  installIndex: number;
  cutLengthUm: number;
  phaseUm: number;
}

export interface WallPlan {
  id: string;
  widthUm: number;
  heightUm: number;
  strips: StripPlan[];
}

export interface CutPlan {
  stripId: string;
  wallId: string;
  installIndex: number;
  phaseUm: number;
  alignmentBeforeUm: number;
  startUm: number;
  endUm: number;
  lengthUm: number;
}

export interface RollPlan {
  id: string;
  lengthUm: number;
  headAllowanceUm: number;
  cuts: CutPlan[];
  usedUm: number;
  tailUm: number;
}

export interface PlanIssue {
  code: string;
  message: string;
  repair: string;
}

export interface PlanSummary {
  strips: number;
  rollsNeeded: number;
  rollsAvailable: number | null;
  rollsShort: number;
  totalRollLengthUm: number;
  cutMaterialUm: number;
  headWasteUm: number;
  alignmentWasteUm: number;
  reusableTailUm: number;
  utilizationPercent: number;
  optimal: boolean;
  strategy: PlanningStrategy;
}

export interface ProjectPlan {
  schemaVersion: 1;
  toolVersion: string;
  project: string;
  unit: Unit;
  match: MatchType;
  repeatUm: number | null;
  status: PlanStatus;
  summary: PlanSummary;
  assumptions: string[];
  issues: PlanIssue[];
  walls: WallPlan[];
  rolls: RollPlan[];
}

interface StripType {
  key: string;
  cutLengthUm: number;
  phaseUm: number;
  count: number;
}

interface PatternPlan {
  counts: number[];
  sequence: number[];
  alignmentWasteUm: number;
  endUm: number;
  key: string;
}

interface PatternSolution {
  patterns: PatternPlan[];
  alignmentWasteUm: number;
  signature: string;
}

const MAX_EXACT_TYPES = 12;
const MAX_EXACT_STRIPS = 200;
const MAX_CUTS_PER_EXACT_ROLL = 8;
const MAX_PATTERN_NODES = 200_000;
const MAX_DP_STATES = 250_000;

export function planProject(project: ValidatedProject): ProjectPlan {
  const walls = expandWalls(project);
  const strips = walls.flatMap((wall) => wall.strips);
  const types = groupTypes(strips);
  const impossibleIssues = findImpossibleTypes(project, types, strips);

  if (impossibleIssues.length > 0) {
    return {
      schemaVersion: 1,
      toolVersion: VERSION,
      project: project.project,
      unit: project.unit,
      match: project.pattern.match,
      repeatUm: project.pattern.repeatUm,
      status: "impossible",
      summary: emptySummary(project, strips),
      assumptions: assumptions(project, "unplanned"),
      issues: impossibleIssues,
      walls,
      rolls: []
    };
  }

  const exactEligible = canPlanExactly(project, types, strips.length);
  let sequences: number[][];
  let strategy: PlanningStrategy;
  let optimal: boolean;

  if (exactEligible) {
    try {
      const patterns = enumeratePatterns(project, types);
      const solution = solvePatternCounts(types, patterns);
      sequences = solution.patterns.map((pattern) => pattern.sequence);
      strategy = "exact-pattern-dp";
      optimal = true;
    } catch (error: unknown) {
      if (!(error instanceof PlanningBudgetExceeded)) {
        throw error;
      }
      sequences = bestFitSequences(project, types);
      strategy = "deterministic-best-fit";
      optimal = false;
    }
  } else {
    sequences = bestFitSequences(project, types);
    strategy = "deterministic-best-fit";
    optimal = false;
  }

  const rolls = materializeRolls(project, types, sequences, strips);
  const summary = summarize(project, strips, rolls, strategy, optimal);
  const status = summary.rollsShort > 0 ? "shortage" : "ready";

  return {
    schemaVersion: 1,
    toolVersion: VERSION,
    project: project.project,
    unit: project.unit,
    match: project.pattern.match,
    repeatUm: project.pattern.repeatUm,
    status,
    summary,
    assumptions: assumptions(project, strategy),
    issues: [],
    walls,
    rolls
  };
}

function expandWalls(project: ValidatedProject): WallPlan[] {
  const repeatUm = project.pattern.repeatUm;
  const requiredExtraUm = project.trim.topUm + project.trim.bottomUm;

  return project.walls.map((wall) => {
    const stripCount = Math.ceil(wall.widthUm / project.roll.widthUm);
    const requiredLengthUm = wall.heightUm + requiredExtraUm;
    const cutLengthUm =
      repeatUm === null ? requiredLengthUm : roundUp(requiredLengthUm, repeatUm);
    const strips = Array.from({ length: stripCount }, (_, offset): StripPlan => {
      const installIndex = offset + 1;
      const phaseIndex = (wall.startPhase + offset) % 2;
      const phaseUm =
        project.pattern.match === "half_drop" && repeatUm !== null
          ? phaseIndex * Math.round(repeatUm / 2)
          : 0;
      const id = `${wall.id}-${String(installIndex).padStart(2, "0")}`;
      return {
        id,
        wallId: wall.id,
        installIndex,
        cutLengthUm,
        phaseUm
      };
    });

    return {
      id: wall.id,
      widthUm: wall.widthUm,
      heightUm: wall.heightUm,
      strips
    };
  });
}

function groupTypes(strips: readonly StripPlan[]): StripType[] {
  const byKey = new Map<string, StripType>();
  for (const strip of strips) {
    const key = typeKey(strip.cutLengthUm, strip.phaseUm);
    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, {
        key,
        cutLengthUm: strip.cutLengthUm,
        phaseUm: strip.phaseUm,
        count: 1
      });
    } else {
      existing.count += 1;
    }
  }
  return [...byKey.values()].sort(
    (left, right) =>
      right.cutLengthUm - left.cutLengthUm ||
      left.phaseUm - right.phaseUm ||
      left.key.localeCompare(right.key)
  );
}

function findImpossibleTypes(
  project: ValidatedProject,
  types: readonly StripType[],
  strips: readonly StripPlan[]
): PlanIssue[] {
  const repeatUm = project.pattern.repeatUm;
  const impossible = new Set<string>();
  for (const type of types) {
    const gapUm = alignmentGap(project.roll.headAllowanceUm, type.phaseUm, repeatUm);
    if (project.roll.headAllowanceUm + gapUm + type.cutLengthUm > project.roll.lengthUm) {
      impossible.add(type.key);
    }
  }
  return strips
    .filter((strip) => impossible.has(typeKey(strip.cutLengthUm, strip.phaseUm)))
    .map((strip) => ({
      code: "STRIP_TOO_LONG",
      message: `${strip.id} cannot fit on one roll after head and phase allowance`,
      repair: "Use a longer roll/panel, reduce trim only if the roll label permits it, or split the wall run."
    }));
}

function canPlanExactly(
  project: ValidatedProject,
  types: readonly StripType[],
  totalStrips: number
): boolean {
  if (types.length > MAX_EXACT_TYPES || totalStrips > MAX_EXACT_STRIPS) {
    return false;
  }
  const minimumLengthUm = Math.min(...types.map((type) => type.cutLengthUm));
  const maximumCuts = Math.floor(
    (project.roll.lengthUm - project.roll.headAllowanceUm) / minimumLengthUm
  );
  if (maximumCuts > MAX_CUTS_PER_EXACT_ROLL) {
    return false;
  }
  let stateSpace = 1;
  for (const type of types) {
    stateSpace *= type.count + 1;
    if (stateSpace > MAX_DP_STATES) {
      return false;
    }
  }
  return true;
}

function enumeratePatterns(
  project: ValidatedProject,
  types: readonly StripType[]
): PatternPlan[] {
  const patterns = new Map<string, PatternPlan>();
  const counts = types.map(() => 0);
  const sequence: number[] = [];
  let visitedNodes = 0;

  const visit = (cursorUm: number, alignmentWasteUm: number): void => {
    visitedNodes += 1;
    if (visitedNodes > MAX_PATTERN_NODES) {
      throw new PlanningBudgetExceeded();
    }

    for (let index = 0; index < types.length; index += 1) {
      const type = types[index];
      const currentCount = counts[index];
      if (type === undefined || currentCount === undefined || currentCount >= type.count) {
        continue;
      }
      const gapUm = alignmentGap(cursorUm, type.phaseUm, project.pattern.repeatUm);
      const endUm = cursorUm + gapUm + type.cutLengthUm;
      if (endUm > project.roll.lengthUm) {
        continue;
      }

      counts[index] = currentCount + 1;
      sequence.push(index);
      const key = counts.join(",");
      const candidate: PatternPlan = {
        counts: [...counts],
        sequence: [...sequence],
        alignmentWasteUm: alignmentWasteUm + gapUm,
        endUm,
        key
      };
      const current = patterns.get(key);
      if (
        current === undefined ||
        candidate.alignmentWasteUm < current.alignmentWasteUm ||
        (candidate.alignmentWasteUm === current.alignmentWasteUm &&
          sequenceKey(candidate.sequence) < sequenceKey(current.sequence))
      ) {
        patterns.set(key, candidate);
      }

      visit(endUm, alignmentWasteUm + gapUm);
      sequence.pop();
      counts[index] = currentCount;
    }
  };

  visit(project.roll.headAllowanceUm, 0);
  return [...patterns.values()].sort(
    (left, right) =>
      totalCounts(right.counts) - totalCounts(left.counts) ||
      left.alignmentWasteUm - right.alignmentWasteUm ||
      left.key.localeCompare(right.key) ||
      sequenceKey(left.sequence).localeCompare(sequenceKey(right.sequence))
  );
}

function solvePatternCounts(
  types: readonly StripType[],
  patterns: readonly PatternPlan[]
): PatternSolution {
  const target = types.map((type) => type.count);
  const memo = new Map<string, PatternSolution>();
  let visitedStates = 0;

  const solve = (remaining: number[]): PatternSolution => {
    const key = remaining.join(",");
    const cached = memo.get(key);
    if (cached !== undefined) {
      return cached;
    }
    if (remaining.every((count) => count === 0)) {
      return { patterns: [], alignmentWasteUm: 0, signature: "" };
    }
    visitedStates += 1;
    if (visitedStates > MAX_DP_STATES) {
      throw new PlanningBudgetExceeded();
    }

    const pivot = remaining.findIndex((count) => count > 0);
    let best: PatternSolution | undefined;
    for (const pattern of patterns) {
      if ((pattern.counts[pivot] ?? 0) === 0 || !fits(pattern.counts, remaining)) {
        continue;
      }
      const next = remaining.map((count, index) => count - (pattern.counts[index] ?? 0));
      const suffix = solve(next);
      const signature = `${pattern.key}:${sequenceKey(pattern.sequence)}|${suffix.signature}`;
      const candidate: PatternSolution = {
        patterns: [pattern, ...suffix.patterns],
        alignmentWasteUm: pattern.alignmentWasteUm + suffix.alignmentWasteUm,
        signature
      };
      if (betterSolution(candidate, best)) {
        best = candidate;
      }
    }

    if (best === undefined) {
      throw new Error(`Planner invariant failed for remaining counts ${key}`);
    }
    memo.set(key, best);
    return best;
  };

  return solve(target);
}

function betterSolution(candidate: PatternSolution, current: PatternSolution | undefined): boolean {
  if (current === undefined) {
    return true;
  }
  return (
    candidate.patterns.length < current.patterns.length ||
    (candidate.patterns.length === current.patterns.length &&
      (candidate.alignmentWasteUm < current.alignmentWasteUm ||
        (candidate.alignmentWasteUm === current.alignmentWasteUm &&
          candidate.signature < current.signature)))
  );
}

function bestFitSequences(project: ValidatedProject, types: readonly StripType[]): number[][] {
  const rolls: Array<{ cursorUm: number; sequence: number[] }> = [];
  const pending = types.flatMap((type, index) => Array.from({ length: type.count }, () => index));

  for (const typeIndex of pending) {
    const type = types[typeIndex];
    if (type === undefined) {
      throw new Error("Planner type invariant failed");
    }
    let selectedRoll = -1;
    let selectedEnd = Number.NEGATIVE_INFINITY;
    for (let rollIndex = 0; rollIndex < rolls.length; rollIndex += 1) {
      const roll = rolls[rollIndex];
      if (roll === undefined) {
        continue;
      }
      const gapUm = alignmentGap(roll.cursorUm, type.phaseUm, project.pattern.repeatUm);
      const endUm = roll.cursorUm + gapUm + type.cutLengthUm;
      if (endUm <= project.roll.lengthUm && endUm > selectedEnd) {
        selectedRoll = rollIndex;
        selectedEnd = endUm;
      }
    }
    if (selectedRoll === -1) {
      const gapUm = alignmentGap(
        project.roll.headAllowanceUm,
        type.phaseUm,
        project.pattern.repeatUm
      );
      rolls.push({
        cursorUm: project.roll.headAllowanceUm + gapUm + type.cutLengthUm,
        sequence: [typeIndex]
      });
    } else {
      const roll = rolls[selectedRoll];
      if (roll === undefined) {
        throw new Error("Planner roll invariant failed");
      }
      roll.cursorUm = selectedEnd;
      roll.sequence.push(typeIndex);
    }
  }
  return rolls.map((roll) => roll.sequence);
}

function materializeRolls(
  project: ValidatedProject,
  types: readonly StripType[],
  sequences: readonly number[][],
  strips: readonly StripPlan[]
): RollPlan[] {
  const queues = new Map<string, StripPlan[]>();
  for (const strip of strips) {
    const key = typeKey(strip.cutLengthUm, strip.phaseUm);
    const queue = queues.get(key);
    if (queue === undefined) {
      queues.set(key, [strip]);
    } else {
      queue.push(strip);
    }
  }

  return sequences.map((sequence, rollIndex) => {
    let cursorUm = project.roll.headAllowanceUm;
    const cuts = sequence.map((typeIndex): CutPlan => {
      const type = types[typeIndex];
      if (type === undefined) {
        throw new Error("Planner type index invariant failed");
      }
      const strip = queues.get(type.key)?.shift();
      if (strip === undefined) {
        throw new Error(`Planner strip queue invariant failed for ${type.key}`);
      }
      const alignmentBeforeUm = alignmentGap(
        cursorUm,
        strip.phaseUm,
        project.pattern.repeatUm
      );
      const startUm = cursorUm + alignmentBeforeUm;
      const endUm = startUm + strip.cutLengthUm;
      cursorUm = endUm;
      return {
        stripId: strip.id,
        wallId: strip.wallId,
        installIndex: strip.installIndex,
        phaseUm: strip.phaseUm,
        alignmentBeforeUm,
        startUm,
        endUm,
        lengthUm: strip.cutLengthUm
      };
    });
    return {
      id: `roll-${String(rollIndex + 1).padStart(2, "0")}`,
      lengthUm: project.roll.lengthUm,
      headAllowanceUm: project.roll.headAllowanceUm,
      cuts,
      usedUm: cursorUm,
      tailUm: project.roll.lengthUm - cursorUm
    };
  });
}

function summarize(
  project: ValidatedProject,
  strips: readonly StripPlan[],
  rolls: readonly RollPlan[],
  strategy: PlanningStrategy,
  optimal: boolean
): PlanSummary {
  const cutMaterialUm = strips.reduce((sum, strip) => sum + strip.cutLengthUm, 0);
  const alignmentWasteUm = rolls.reduce(
    (sum, roll) =>
      sum + roll.cuts.reduce((rollSum, cut) => rollSum + cut.alignmentBeforeUm, 0),
    0
  );
  const totalRollLengthUm = rolls.length * project.roll.lengthUm;
  const rollsAvailable = project.roll.available ?? null;
  const rollsShort = rollsAvailable === null ? 0 : Math.max(0, rolls.length - rollsAvailable);
  return {
    strips: strips.length,
    rollsNeeded: rolls.length,
    rollsAvailable,
    rollsShort,
    totalRollLengthUm,
    cutMaterialUm,
    headWasteUm: rolls.length * project.roll.headAllowanceUm,
    alignmentWasteUm,
    reusableTailUm: rolls.reduce((sum, roll) => sum + roll.tailUm, 0),
    utilizationPercent:
      totalRollLengthUm === 0 ? 0 : Number(((cutMaterialUm / totalRollLengthUm) * 100).toFixed(2)),
    optimal,
    strategy
  };
}

function emptySummary(project: ValidatedProject, strips: readonly StripPlan[]): PlanSummary {
  return {
    strips: strips.length,
    rollsNeeded: 0,
    rollsAvailable: project.roll.available ?? null,
    rollsShort: 0,
    totalRollLengthUm: 0,
    cutMaterialUm: strips.reduce((sum, strip) => sum + strip.cutLengthUm, 0),
    headWasteUm: 0,
    alignmentWasteUm: 0,
    reusableTailUm: 0,
    utilizationPercent: 0,
    optimal: false,
    strategy: "unplanned"
  };
}

function assumptions(project: ValidatedProject, strategy: PlanningStrategy): string[] {
  const statements = [
    "Each wall entry is one full rectangular run; doors and windows are not subtracted.",
    "All rolls are assumed to share one dye batch and the configured dimensions.",
    "Head allowance is consumed on every roll before the first planned cut.",
    "Check the physical roll label and reference motif before cutting."
  ];
  if (project.pattern.match !== "random") {
    statements.splice(
      1,
      0,
      "Patterned drops are rounded up to a whole vertical repeat before packing."
    );
  }
  statements.push(
    strategy === "exact-pattern-dp"
      ? "Roll count is optimal within this rectangular, phase-aware model."
      : strategy === "deterministic-best-fit"
        ? "Roll count uses a deterministic best-fit fallback and is not claimed optimal."
        : "Roll planning was not attempted because at least one drop cannot fit on one roll."
  );
  return statements;
}

function alignmentGap(cursorUm: number, targetPhaseUm: number, repeatUm: number | null): number {
  if (repeatUm === null) {
    return 0;
  }
  const currentPhaseUm = cursorUm % repeatUm;
  return (targetPhaseUm - currentPhaseUm + repeatUm) % repeatUm;
}

function roundUp(value: number, multiple: number): number {
  return Math.ceil(value / multiple) * multiple;
}

function typeKey(cutLengthUm: number, phaseUm: number): string {
  return `${cutLengthUm}@${phaseUm}`;
}

function fits(pattern: readonly number[], remaining: readonly number[]): boolean {
  return pattern.every((count, index) => count <= (remaining[index] ?? 0));
}

function totalCounts(counts: readonly number[]): number {
  return counts.reduce((sum, count) => sum + count, 0);
}

function sequenceKey(sequence: readonly number[]): string {
  return sequence.map((value) => String(value).padStart(3, "0")).join(".");
}

class PlanningBudgetExceeded extends Error {}
