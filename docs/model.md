# Planning model

RepeatCut solves a deliberately bounded wallpaper cutting problem. Its result is exact only inside this documented model.

## From walls to drops

For each wall run:

```text
strip count = ceil(wall width / roll width)
required length = wall height + top trim + bottom trim
```

Random-match material uses `required length` directly. Straight and half-drop material round it upward to a whole vertical repeat:

```text
cut length = ceil(required length / repeat) × repeat
```

Each strip receives a stable identifier such as `north-wall-03`. Half-drop strips alternate phase `0` and `repeat / 2` in installation order. A wall can start on either phase with `startPhase`.

The model follows industry guidance that patterned drops align to repeats and that odd and even half-drop strips repeat separately. The source record is in [research.md](research.md).

## From drops to rolls

A roll consumes, in order:

```text
head allowance
+ alignment before each cut
+ cut lengths
+ reusable tail
= roll length
```

Alignment waste advances from the previous motif phase to the phase required by the next strip. RepeatCut may therefore cut same-phase strips together even though their installation numbers alternate.

Every `ready` or `shortage` JSON plan exposes this conservation identity both per roll and in its summary. A cut is valid only when `0 <= start < end <= roll length`, and every planned strip appears exactly once. An `impossible` summary keeps the required cut material as demand evidence but has no allocated roll length.

## Optimization objective

The exact planner enumerates feasible ordered patterns for one roll and applies dynamic programming to remaining strip-type counts. It minimizes, in order:

1. rolls used;
2. alignment waste;
3. a deterministic lexical signature.

Exact planning is attempted when there are at most 12 strip types, 200 strips, and eight cuts per candidate roll. Enumeration and state counts are also bounded. If a bound is crossed, RepeatCut uses deterministic best fit and sets:

```json
{
  "optimal": false,
  "strategy": "deterministic-best-fit"
}
```

This is not a silent downgrade. Split a large project into independent wall groups when an exact result matters.

## Statuses

- `ready`: the plan fits the declared inventory, or inventory was not declared.
- `shortage`: a complete plan exists, but `roll.available` is lower than `rollsNeeded`.
- `impossible`: one or more individual drops cannot fit on a roll after required setup.

Shortage and impossible are planning outcomes, not input errors, so the CLI writes requested reports and exits `1`.

## Explicit limits

RepeatCut does not model doors, windows, angled walls, horizontal hanging, batch variation, defect positions, measured motif origins per roll, or arbitrary multi-drop pattern fractions. It does not promise procurement certainty. Check the physical material before cutting.
