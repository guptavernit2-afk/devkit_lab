# Devkit Lab

[![Toolkit checks](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml/badge.svg)](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml)

Check your project's environment files before running or deploying it. Devkit Lab
finds missing settings, blank values, typos, and policy violations without
printing setting values or contacting the configured services.

**[Try the online demo](https://guptavernit2-afk.github.io/devkit_lab/)** without installing anything. Checks run in your browser.

## Try it in a minute

Requires Node.js 22 or later. The source checkout needs no dependency install.

```sh
git clone https://github.com/guptavernit2-afk/devkit_lab.git
cd devkit_lab
npm run test:layered
```

The walkthrough checks shared defaults and a deployment override. It catches
three intentional mistakes, including a timeout without units, then accepts the
corrected file. [Read the walkthrough](docs/layered-deployment.md).

To check your own project, run from the app directory with your template and
candidate files. Use `--root` to point the checker at a subproject.

```sh
devkit check --example .env.example --env .env --explain on
```

Run `node bin/devkit.js` in place of `devkit` from a source checkout. To use
the command from another project, download the release tarball or run
`npm pack` in this checkout, then install that file locally.

```sh
npm install --save-dev --offline ./devkit-lab-0.1.0.tgz
```

Add `"check:setup": "devkit check --explain on"` to your npm scripts and run
`npm run check:setup`.

## Use the local UI

Run `node bin/devkit.js ui` or `devkit ui` and open the address it prints.
Select your template and settings files, or click **Try demo**. The interface
runs on your device and shows findings without displaying setting values.

![Devkit Lab local UI showing three findings from the built-in demo](docs/images/setup-ui.png)

## What it checks

- **Files and layers.** Compare a template with actual settings and an optional
  deployment override. Validate templates without deployment inputs in PR CI.
- **Project policies.** Check types, ranges, allowed values, known placeholders,
  conditional dependencies, and unresolved references.
- **Reports.** Read fix hints in text or Markdown, parse versioned JSON, or use
  GitHub annotations and JUnit XML in CI. Exit 0 means clean, 1 means findings,
  and 2 means the inputs or policy could not be checked.

The checker reads the selected files only. It does not verify credentials, start
services, or guarantee a deployment will succeed.

## Guides

| I want to… | Start here |
| --- | --- |
| Set up a policy and check my own project | [Checker guide](docs/setup-checker.md) |
| Use the browser interface | [Local UI](docs/setup-ui.md) |
| Add a CI preflight step | [CI integration](docs/ci.md) |
| See an API and worker example | [Compatibility pilots](docs/pilots.md) |
| Use the included developer utilities | [Toolkit reference](docs/toolkit.md) |
| Understand the release and project direction | [Release notes](docs/release-notes.md) · [Roadmap](ROADMAP.md) |

Run `npm test` for the full suite and `npm run test:package` to verify an
offline install. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue
or pull request.
