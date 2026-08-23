# RepeatCut contributor rules

## Stack and commands

- Node.js 22 or newer, TypeScript 7, ESM, npm.
- Build: `npm run build`
- Focused tests: `npm run build --silent && node --test --test-name-pattern="PATTERN" "dist/tests/**/*.test.js"`
- Full tests: `npm test`
- Release gate: `npm run check`

## Conventions

- Keep physical measurements as integer micrometres after input conversion.
- Validate external JSON and CLI arguments once at the boundary; internal planner code trusts validated types.
- Keep output deterministic: no timestamps, random order, absolute source paths, or locale-dependent formatting.
- Add behavior with a failing test first.
- Escape every user-provided label before placing it in HTML or SVG.

## Boundaries

- Never claim a plan replaces the wallpaper roll label or a professional installer.
- Never silently subtract doors or windows; users model separate rectangular runs.
- Never add runtime dependencies without an ADR and dependency review.
- Never commit generated `dist/`, package tarballs, secrets, or local artifacts.
