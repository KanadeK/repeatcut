# RepeatCut

## Problem Statement

How might we turn real wall measurements and wallpaper match rules into a numbered, auditable cut plan without forcing DIY decorators to reason about pattern phase and roll waste by hand?

## Recommended Direction

Build an offline command-line planner that works strip by strip rather than dividing wall area by roll area. RepeatCut expands each rectangular wall run into numbered drops, rounds patterned drops to the vertical repeat, assigns straight or half-drop phases, and packs those drops into physical rolls. It emits a cutting sequence with coordinates, phase-alignment waste, reusable tails, shortage evidence, and wall installation order.

The wedge is not another drag-and-drop room mockup or roll-count calculator. The differentiator is a deterministic evidence trail that explains exactly why a project needs each roll and how to cut it. A self-contained HTML/SVG report makes the result useful at the cutting table; stable JSON makes it usable in other tools and CI.

## Key Assumptions to Validate

- [x] Pattern match creates material waste that area-only calculators miss. Validated against the Wallcoverings Association and manufacturer guidance.
- [x] GitHub has many simple wallpaper calculators but no discoverable open-source strip-by-strip pattern-phase cut planner under the searched terms. Validated on 2026-08-23.
- [ ] Decorators will trust a planning tool only when every assumption and cut coordinate is visible. Validate after release with issues and example feedback.

## MVP Scope

- JSON input in millimetres, centimetres, or inches.
- Random/free, straight, and half-drop match models.
- Rectangular wall runs, shared trim allowances, physical roll inventory, and configurable head allowance.
- Exact roll-pattern dynamic programming within a bounded state space; deterministic best-fit fallback with an explicit non-optimal marker beyond it.
- Terminal, stable JSON, standalone HTML, and standalone SVG output.
- Exit `0` for ready, `1` for a valid but short/impossible plan, and `2` for invalid input or tooling failure.

## Not Doing (and Why)

- **Drag-and-drop room design** — crowded on GitHub and not the hard part.
- **Door/window subtraction** — installers often plan full wall rectangles; irregular cut-outs need a separate 2D model and field judgment.
- **Quarter-drop or arbitrary multi-drop matches** — the first release proves the two-phase planner before widening the contract.
- **Wallpaper ordering or retailer integrations** — avoids network, pricing, batch, and vendor coupling.
- **Installation or structural safety advice** — RepeatCut plans paper lengths, not wall preparation, paste, ladders, or safe working practice.

## Open Questions

- Whether real users prefer one project-wide head allowance or per-roll measured origins.
- Whether a future version should accept separate above-window and below-window runs as a guided input mode.
