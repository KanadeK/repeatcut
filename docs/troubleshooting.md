# Troubleshooting

Start with the exact command that failed. RepeatCut is designed to fail at the first broken boundary and print a stable code.

## Input or usage exits 2

Run:

```sh
repeatcut validate project.json
```

- `INVALID_JSON`: repair JSON syntax; a JSON-aware editor will usually mark the location.
- `MISSING_FIELD`: add the field named in the message.
- `UNKNOWN_FIELD`: correct or remove the named key; unknown keys are never ignored.
- `INVALID_MEASUREMENT`: use a positive dimension, or a non-negative trim/head allowance.
- `UNSUPPORTED_FIELD`: remove `startPhase` unless the match is `half_drop`.
- `INPUT_IO`: verify the path and file permissions.
- `INPUT_TOO_LARGE` or `TOO_MANY_STRIPS`: split the work into smaller project files.

Validate again before running `plan`.

## Plan exits 1

`SHORTAGE` means the cutting plan exists. Read `summary.rollsShort`, obtain that many matching rolls, or reduce/split the wall runs. Update `roll.available` and plan again.

`IMPOSSIBLE` means a named strip cannot fit a single roll after head and phase setup. The report includes a repair. Use a longer roll, correct an overstated measurement, or reduce an allowance only when the physical installation permits it.

## Result is not marked optimal

`strategy: deterministic-best-fit` is a bounded fallback, not an error. The plan remains deterministic and physically checked, but the roll count is not certified minimal. Split independent wall groups into smaller inputs if exact optimization is required.

## Installation or build fails

Use Node.js 22 or 24 and install exactly the lockfile:

```sh
node --version
npm ci --ignore-scripts
npm run check
```

If `npm ci` reports that the lockfile and manifest disagree, do not bypass it with `npm install` in CI. Regenerate the lockfile in a deliberate dependency update, review the diff, and rerun the full gate.

If the dependency audit cannot reach the registry, confirm access to `https://registry.npmjs.org/` and retry the same gate. Do not treat a skipped audit as a passing release check.

## A release workflow fails

1. Open the failed GitHub Actions job and identify the first failed stage.
2. Reproduce it locally with `npm ci --ignore-scripts` and `npm run check`.
3. Fix and commit the cause.
4. Bump or recreate a new version tag; do not move a published release tag.
5. Verify the new Release contains both the `.tgz` and `SHA256SUMS.txt`.
