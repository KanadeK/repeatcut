# Spec: RepeatCut v0.1.0

## Objective

RepeatCut is an offline CLI for DIY decorators and small installers who need an explainable wallpaper cutting plan. Given rectangular wall runs, roll dimensions, trim allowances, inventory, and a pattern match, it must produce numbered installation drops and roll-by-roll cut coordinates.

The user delegated project selection and implementation. Success means a public repository and release whose core planning behavior runs locally and is proven by tests and acceptance fixtures; popularity is a goal, not a guarantee.

## Tech Stack

- Node.js 22+ runtime.
- TypeScript 7.0.2 compiled as native Node ESM with `module: NodeNext`.
- Node built-in test runner.
- No runtime dependencies; TypeScript and Node type definitions are development-only.

Official implementation references:

- Node test runner: https://nodejs.org/download/release/latest-jod/docs/api/test.html
- npm `bin` packaging: https://docs.npmjs.com/files/package.json/#bin
- TypeScript Node module mode: https://www.typescriptlang.org/docs/handbook/modules/theory.html

## Commands

- Install: `npm ci --ignore-scripts`
- Build: `npm run build`
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Test: `npm test`
- Demo acceptance: `npm run demo`
- Full release gate: `npm run check`
- Package: `npm pack`
- Plan: `repeatcut plan examples/half-drop.json --json artifacts/plan.json --html artifacts/plan.html --svg artifacts/plan.svg`
- Validate: `repeatcut validate examples/half-drop.json`

## Project Structure

- `src/contract.ts` — public input/output types, unit conversion, boundary validation.
- `src/planner.ts` — strip expansion, exact pattern enumeration/DP, fallback packing.
- `src/report.ts` — terminal, stable JSON, escaped standalone HTML/SVG.
- `src/cli.ts` — command parsing, file I/O, exit semantics.
- `tests/` — unit and subprocess integration tests.
- `examples/` — runnable fixtures for each outcome.
- `schema/` — versioned public JSON Schema.
- `docs/` — model, input, architecture, troubleshooting, and release evidence.
- `tasks/` — implementation plan and live checklist.

## Code Style

Use explicit domain names and integer internal measurements:

```ts
const cutLengthUm = roundUp(requiredLengthUm, repeatUm);
const phaseUm = stripIndex % 2 === 0 ? 0 : Math.round(repeatUm / 2);
```

External values use the input unit; validated internal values end in `Um`. Relative ESM imports include `.js`. Errors carry stable machine-readable codes. No abstraction is added for a single call site.

## Testing Strategy

- Unit tests cover conversion, validation, rounding, phase alignment, packing, deterministic output, and escaping.
- Integration tests spawn the compiled CLI and verify exit `0`, `1`, and `2` paths plus report files.
- Acceptance runs every committed example and installs the packed tarball in a clean temporary project before invoking its binary.
- CI runs lint, type check, tests, demo/package acceptance, and dependency audit on Ubuntu and Windows with Node 22 and 24.

## Boundaries

- Always: validate external JSON and flags; escape report text; cap input bytes and planner state; preserve deterministic output; run the release gate before commits.
- Ask first: add runtime dependencies; break schema version 1; add retailer/network integration; publish outside GitHub.
- Never: commit secrets or build output; infer window/door subtraction; claim real-world optimality when fallback ran; claim procurement certainty without checking the physical roll label and batch.

## Success Criteria

- Random, straight, and half-drop fixtures produce physically bounded cut coordinates and wall numbering.
- The exact planner marks its result optimal within the documented model; fallback marks `optimal: false`.
- Insufficient inventory and overlong strips produce reports and exit `1`; malformed/unknown input exits `2` with a repairable error.
- JSON output is stable; HTML/SVG contain no scripts, external assets, absolute paths, or unescaped input.
- `npm run check` passes from a clean install.
- GitHub Actions passes, `v0.1.0` exists, and the Release contains an installable `.tgz` plus checksums.

## Open Questions

None blocking v0.1.0. Per-roll measured pattern origins and arbitrary drop fractions are explicitly deferred.
