# ADR-001: TypeScript CLI with zero runtime dependencies

## Status

Accepted

## Date

2026-08-23

## Context

The tool must run on Windows, macOS, and Linux, parse JSON, emit files, and be easy to install from a GitHub Release. The planning algorithm and report generation do not require a framework. Adding a CLI, validation, HTML, or optimization library would enlarge the supply chain without reducing core risk.

## Decision

Use Node.js 22+ and TypeScript 7 with Node ESM. Depend only on the Node standard library at runtime. Compile with `module: NodeNext`, expose an npm `bin`, and test with `node:test`.

## Alternatives Considered

- **Rust:** excellent standalone binaries, but JSON/CLI dependencies and cross-platform release setup add more machinery than the v0.1 problem needs.
- **Python:** viable and familiar, but another Python wheel-only release would be less convenient for the target developer/DIY audience than one npm-installed CLI.
- **Browser-only application:** easy to demonstrate, but repeats the crowded gallery/calculator pattern and weakens reusable JSON/report automation.

## Consequences

- Users need Node.js 22 or newer.
- Release packaging is one platform-neutral npm tarball.
- Boundary validation and CLI parsing are small project-owned modules.
- CI must prove both Node 22 and 24 behavior on Windows and Linux.
