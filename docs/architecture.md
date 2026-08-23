# Architecture

RepeatCut is a small Node.js ESM package with zero runtime dependencies.

```text
project JSON
    │
    ▼
contract.ts ── validate boundary, convert units once
    │
    ▼
planner.ts ─── numbered strips → exact DP or disclosed fallback → rolls
    │
    ▼
report.ts ──── terminal + stable JSON + escaped HTML/SVG
    │
    ▼
cli.ts ─────── file boundary, output paths, exit 0/1/2
```

## Module boundaries

- `contract.ts` owns the external input contract, stable validation codes, and integer measurement conversion.
- `planner.ts` owns all physical and optimization logic. It receives validated data and performs no file or network I/O.
- `report.ts` owns presentation. HTML and SVG labels are escaped at this boundary; reports contain no script or external asset.
- `cli.ts` owns input-size checks, JSON parsing, file reads/writes, arguments, and exit semantics.
- `index.ts` is the public library surface for callers that want to plan in process.

The dependency direction is one-way. The planner does not import the CLI or renderers, and the public contract is versioned independently of package internals.

## Determinism

Input order, stable strip identifiers, sorted type grouping, explicit tie-breaking, and timestamp-free reports make repeated runs byte-for-byte comparable. This is part of the public behavior and is covered by tests.

## Resource bounds

External JSON is capped at 1 MiB, walls at 100, and expanded strips at 5,000. Exact pattern enumeration and dynamic-programming states have separate caps; exceeding an optimization budget changes only the disclosed strategy, not input validity.

## Packaging

TypeScript compiles to `dist/`. npm publishes only compiled library/CLI files, examples, the JSON Schema, README, and license. The release gate installs that tarball in a new temporary project and invokes its generated binary shim.

The rationale for TypeScript, native Node ESM, and zero runtime dependencies is recorded in [ADR 0001](decisions/0001-typescript-zero-runtime-dependencies.md).
