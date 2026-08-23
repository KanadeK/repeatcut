# Contributing to RepeatCut

Focused bug reports and pull requests are welcome.

## Before opening an issue

- Search existing issues.
- Reduce the problem to one project JSON file when possible.
- Remove private site or customer information.
- Include RepeatCut and Node.js versions, the command, exit code, and full error code/message.
- For a disputed plan, include expected roll assignments and the physical pattern rule behind them.

## Development

```sh
npm ci --ignore-scripts
npm run check
```

Add a failing test before changing planner behavior. Keep the public schema backward compatible within major version 1, preserve deterministic output, and update the model/input docs when a rule changes.

A pull request is ready when the full gate passes and the diff contains no unrelated cleanup. Do not commit `dist/`, `node_modules/`, `artifacts/`, credentials, customer measurements, or proprietary wallpaper artwork.
