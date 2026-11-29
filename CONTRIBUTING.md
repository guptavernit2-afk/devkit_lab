# Contributing to Devkit Lab

Start with a reproducible setup problem. The [roadmap](ROADMAP.md) lists current
priorities, and the [repository map](README.md#repository-map) shows where each
part lives.

## Local development

Use Node.js 22 or later from a source checkout. Run `npm test` for the complete
Node suite. For a checker change, include a small regression fixture that
represents the app workflow. Use dummy keys and values in public examples,
logs, screenshots, and issues.

| If you change… | Also run or check |
| --- | --- |
| CLI entry points or package contents | `npm run test:package` for an offline install |
| Browser UI or its modules | `npm run build:demo` and `npm run test:browser` with Chrome or Edge |
| A deployment example | Its walkthrough in the [documentation index](docs/README.md) |

For a UI change, compare both sample configurations, then run a check with
your own dummy files. Change an input and confirm the prior report clears.
Check the file picker and report at a narrow width and with the keyboard.

## Pull requests

Describe the user-visible problem, show how to reproduce it, and list the
checks you ran. Include a screenshot for visual changes and update the
relevant guide. CI runs the test matrix and package checks before maintainers
merge. Merges to `main` publish the browser demo on Vercel and GitHub Pages.
