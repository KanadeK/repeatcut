# Research and differentiation record

Research date: 2026-08-23.

## Existing-project exclusion

The local workspace and the public `KanadeK` inventory were checked before selection. RepeatCut does not duplicate the released furniture-route solver SofaPilot, the meal schedulers Dinner DAG/SimmerSync, the assignment solver RosterFair, or the font coverage tools TofuProof/GlyphRoute.

Six candidate directions were compared:

| Direction | User value | Feasibility | Differentiation verdict |
| --- | --- | --- | --- |
| Real-copy font fallback planner | High | High | Rejected: duplicates `KanadeK/glyphroute` and `KanadeK/tofuproof`. |
| Exam seating optimizer | Medium | High | Rejected: overlaps `KanadeK/rosterfair`; GitHub also has multiple same-name course projects. |
| Gallery wall planner | Medium | High | Rejected: GitHub search returned many near-identical browser planners, including `kmsky/wallplot`. |
| Room acoustic placement optimizer | High | Low | Rejected for MVP: mature simulation projects already exist and credible physics is too broad for a small release. |
| Curtain/fabric calculator | Medium | Medium | Held: low repository density, but construction rules branch heavily by heading and fabric type. |
| Pattern-aware wallpaper cut planner | High | High | Selected: simple calculators are common, but no searched repository produced numbered phase-aware roll cut plans. |

## GitHub competition check

Searches included `wallpaper calculator`, `wallpaper roll calculator`, `wallpaper pattern repeat`, `wallpaper cut list`, `wallpaper strip planner`, `wallpaper drop planner`, `pattern repeat cut list`, and `wallcovering cut plan`.

- `wallpaper calculator` returned many 0-star single-purpose calculators and one 1-star repository.
- The five cut-plan/search-sequence queries returned no repositories.
- The crowded gallery-wall category was rejected even though most results had few stars; similarity, not popularity alone, is the exclusion criterion.

This does not prove no related code exists. It establishes that the selected job and output contract were not discoverable as a highly similar open-source project under direct GitHub queries at selection time.

## Domain sources

- [Wallcoverings Association: Pattern Matches](https://www.wallcoverings.org/page/PatternMatches) defines random, straight-across, and drop matches; it states that odd and even strips repeat separately in a half-drop and should be numbered.
- [Spoonflower: Wallpaper Terms and FAQ](https://support.spoonflower.com/hc/en-us/articles/360061068511-Wallpaper-Terms-and-FAQ) describes shifting every other half-drop panel by half the vertical repeat.
- [Wells Interiors quantifying guide](https://www.wells-interiors.com/wp-content/uploads/2021/11/Wells-Quantifying-Guidelines-FINAL.pdf) demonstrates rounding wall height up to a whole vertical repeat before calculating drops per roll.

## Model consequence

RepeatCut rounds each patterned strip to a whole repeat, gives half-drop strips alternating phase `0` and `repeat / 2`, and may group same-phase strips while cutting even though installation order alternates. This reduces avoidable phase-change trimming while preserving numbered installation order. The model assumes all rolls are from one batch and that the configured head allowance reaches the selected reference motif.
