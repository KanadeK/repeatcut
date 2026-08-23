# Input format

The canonical machine-readable contract is [schema/repeatcut.schema.json](../schema/repeatcut.schema.json). Runtime validation rejects unknown keys so a misspelling cannot silently change a plan.

## Root fields

| Field | Type | Rules |
| --- | --- | --- |
| `schemaVersion` | integer | Required; must be `1`. |
| `project` | string | Required; 1–120 characters after trimming. |
| `unit` | string | `mm`, `cm`, or `in`; applies to every measurement. |
| `roll` | object | Physical roll dimensions and optional inventory. |
| `pattern` | object | Match type and, when patterned, repeat. |
| `trim` | object | Non-negative top and bottom allowances per strip. |
| `walls` | array | 1–100 rectangular wall runs; total expansion is capped at 5,000 strips. |

## Roll

| Field | Required | Rules |
| --- | --- | --- |
| `width` | yes | Greater than zero. |
| `length` | yes | Greater than zero. |
| `available` | no | Integer from 0 to 1,000,000. Omit when inventory is unknown. |
| `headAllowance` | yes | Zero or greater and smaller than roll length; consumed once per roll. |

## Pattern

Random match has no repeat:

```json
{ "match": "random" }
```

Straight and half-drop require a positive vertical repeat:

```json
{ "match": "straight", "repeat": 53 }
```

```json
{ "match": "half_drop", "repeat": 64 }
```

## Walls

| Field | Required | Rules |
| --- | --- | --- |
| `id` | yes | Unique, 1–80 characters after trimming; becomes part of strip IDs. |
| `width` | yes | Greater than zero. |
| `height` | yes | Greater than zero. |
| `startPhase` | half-drop only | `0` or `1`; defaults to `0`. Rejected for other matches. |

Measurements may be decimals. RepeatCut converts them once to integer micrometres internally; values too large for exact integer arithmetic are rejected. Project and wall labels may use Unicode text but cannot contain terminal control or line-separator characters.

## Validate before planning

```sh
repeatcut validate project.json
```

Success prints `VALID` and exits `0`. An error prints a stable code and the precise field path, for example:

```text
[UNKNOWN_FIELD] unknown field: walls[0].heigth
```

Correct the named path and validate again. JSON files larger than 1 MiB are rejected at the CLI boundary.
