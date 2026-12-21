# RepeatCut

[![CI](https://github.com/KanadeK/repeatcut/actions/workflows/ci.yml/badge.svg)](https://github.com/KanadeK/repeatcut/actions/workflows/ci.yml)
[![GitHub release](https://img.shields.io/github/v/release/KanadeK/repeatcut)](https://github.com/KanadeK/repeatcut/releases)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

RepeatCut turns wall measurements and wallpaper roll data into a numbered installation order and a roll-by-roll cutting map. It runs offline, handles random, straight, and half-drop matches, and makes shortages or impossible drops visible before material is cut.

![RepeatCut half-drop roll cutting map](docs/assets/hero.svg)

## Why it is different

Most wallpaper calculators stop at an area or roll estimate. RepeatCut produces the next operational layer:

- every wall run expands into numbered drops in installation order;
- patterned drops are rounded to full repeats;
- half-drop phases alternate during installation but can be grouped during cutting;
- each roll reports head allowance, alignment waste, cut coordinates, and reusable tail;
- bounded inputs use an exact pattern/count planner; larger inputs use a deterministic fallback marked `optimal: false`;
- shortage and impossible plans still produce evidence and a repair message.

RepeatCut is a planning aid, not a substitute for checking the physical roll label, dye batch, motif origin, or site measurements.

## Quick start

From source:

```sh
git clone https://github.com/KanadeK/repeatcut.git
cd repeatcut
npm ci --ignore-scripts
npm run build
node dist/src/cli.js plan examples/half-drop.json \
  --json artifacts/plan.json \
  --html artifacts/plan.html \
  --svg artifacts/plan.svg
```

From a GitHub Release asset:

```sh
npm install --global ./repeatcut-0.1.0.tgz
repeatcut plan project.json --html plan.html --json plan.json
```

The command prints a compact terminal summary and writes any requested reports. A ready plan exits `0`; a shortage or impossible cut exits `1`; invalid input or usage exits `2`.

## Minimal project file

```json
{
  "schemaVersion": 1,
  "project": "Botanical half-drop wall",
  "unit": "cm",
  "roll": {
    "width": 52,
    "length": 1000,
    "available": 3,
    "headAllowance": 64
  },
  "pattern": { "match": "half_drop", "repeat": 64 },
  "trim": { "top": 5, "bottom": 5 },
  "walls": [
    { "id": "north-wall", "width": 468, "height": 240, "startPhase": 0 }
  ]
}
```

See [the input reference](docs/input-format.md) and the committed [random](examples/random.json), [straight](examples/straight.json), [half-drop](examples/half-drop.json), [mixed-height](examples/mixed-height.json), [shortage](examples/shortage.json), and [overlong](examples/overlong.json) fixtures.

## Commands

| Command | Result |
| --- | --- |
| `repeatcut validate project.json` | Validate the contract without planning. |
| `repeatcut plan project.json` | Print a terminal plan. |
| `repeatcut plan project.json --json plan.json` | Write stable machine-readable output. |
| `repeatcut plan project.json --html plan.html --svg plan.svg` | Write script-free, standalone visual reports. |
| `repeatcut version` | Print the installed version. |

Output files are deterministic: RepeatCut adds no timestamp or local absolute path. That makes plans easy to review and diff.

## Prove it works

```sh
npm ci --ignore-scripts
npm run check
```

The release gate runs lint, strict type checking, the build, 25 automated tests, all six acceptance fixtures, the npm dependency audit, packaging, installation into a clean temporary project, and an invocation of the installed binary. Success ends with:

```text
[check] RepeatCut release gate passed.
```

CI runs the same gate on Ubuntu and Windows with Node.js 22 and 24.

## Failure and repair flow

| Signal | Meaning | Repair |
| --- | --- | --- |
| `[MISSING_FIELD]`, `[UNKNOWN_FIELD]`, or another code on stderr; exit `2` | The JSON contract or command is invalid. | Fix the named path, then run `repeatcut validate project.json`. |
| `SHORTAGE`; exit `1` | The cut plan is valid but `roll.available` is too small. | Obtain the reported additional rolls or reduce/split the wall runs, then plan again. |
| `IMPOSSIBLE`; exit `1` | At least one required drop plus roll setup cannot fit. | Use a longer roll, reduce trim/head allowance where physically correct, or split the project. |
| `optimal: false` | The deterministic bounded fallback ran. | The plan is usable but not certified minimal; split the project if an exact result is required. |
| `npm run check` stops | A release gate failed. | Read the first failing stage, fix it, and rerun the same command; later stages have not been certified. |

More targeted remedies are in [Troubleshooting](docs/troubleshooting.md).

## Model boundaries

- Each wall entry is one full rectangular run; doors and windows are not subtracted.
- Patterned cuts round to a whole vertical repeat.
- Half-drop supports two alternating phases, `0` and half the repeat.
- All rolls are assumed to share the configured dimensions and one dye batch.
- `headAllowance` is consumed once per roll before the first cut.
- Per-roll measured pattern origins and arbitrary drop fractions are outside v0.1.0.

Read [the planning model](docs/model.md), [architecture](docs/architecture.md), [research and differentiation record](docs/research.md), and [security policy](SECURITY.md) before using RepeatCut in a production workflow.

## Contributing

Issues and focused pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). RepeatCut is available under the [MITNC-1.0](LICENSE).
