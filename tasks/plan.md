# Implementation Plan: RepeatCut v0.1.0

## Overview

Deliver one complete path at a time: validated input to numbered strips, strips to rolls, rolls to reports, then package the same path and prove it from a clean install.

## Architecture Decisions

- Convert external units once to integer micrometres.
- Model a half-drop as alternating `0` and `repeat / 2` phases; cutting order may differ from installation order.
- Enumerate feasible per-roll type patterns and solve the remaining counts with dynamic programming when bounded; otherwise run a deterministic best-fit fallback and disclose it.
- Keep reports script-free and escape all external labels.

## Task List

### Phase 1: Contract and strip model

- [x] Task 1: Add versioned types, JSON Schema, and boundary validation.
- [x] Task 2: Expand validated walls into numbered, phase-aware strips.

### Checkpoint: Contract

- [x] Validation and strip tests pass.
- [x] Invalid keys, units, dimensions, and oversized inputs fail clearly.

### Phase 2: Roll planning

- [x] Task 3: Enumerate feasible per-roll patterns and exact count DP.
- [x] Task 4: Add deterministic bounded fallback and shortage/impossible outcomes.

### Checkpoint: Planner

- [x] Random, straight, half-drop, mixed-height, shortage, and overlong fixtures pass.
- [x] Every cut lies inside one roll and every strip appears exactly once.

### Phase 3: User-visible outputs

- [x] Task 5: Add stable terminal/JSON reports.
- [x] Task 6: Add escaped standalone HTML/SVG reports and CLI exit semantics.

### Checkpoint: End-to-end

- [x] CLI integration tests prove exits 0/1/2 and output creation.
- [x] Generated demo is readable and contains no external assets or scripts.

### Phase 4: Release engineering

- [x] Task 7: Add full acceptance/package gate, docs, CI, and release workflow.
- [x] Task 8: Run review, fix findings, publish v0.1.0, and verify remote artifacts.

## Release Evidence

- Main CI: https://github.com/KanadeK/repeatcut/actions/runs/32627338875
- Release workflow: https://github.com/KanadeK/repeatcut/actions/runs/32627420803
- Release and assets: https://github.com/KanadeK/repeatcut/releases/tag/v0.1.0

## Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Exact pattern enumeration grows too large | High | Bound nodes/states; disclose deterministic fallback. |
| Half-drop math is misunderstood | High | Cite industry definitions; expose phases and alignment waste in reports. |
| HTML labels inject markup | Medium | Escape once in report boundary; test hostile labels. |
| Plan is treated as procurement certainty | Medium | Require explicit head allowance and repeat limitations in every report. |

## Open Questions

None blocking the first release.
