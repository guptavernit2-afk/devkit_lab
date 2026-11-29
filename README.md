# Devkit Lab

[![Toolkit checks](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml/badge.svg)](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml)

Devkit Lab compares an app’s `.env` file with its template. It points out the
key and line to fix before you start the app or deploy it. The browser demo
runs on your device, and the CLI can run the same checks in CI.

**[Open the live checker on Vercel](https://devkit-lab-beta.vercel.app/)** ·
[GitHub Pages mirror](https://guptavernit2-afk.github.io/devkit_lab/) ·
[Documentation](docs/README.md)

The demo opens on three mistakes. Find the repeated `PORT`, the missing
`MODE`, and the blank `MAIL_HOST`. Switch **With mistakes** to **Corrected**
to see the changes that make the check pass. Select **Your files** to try your own.

![The example template, numbered settings, and three findings with locations and fix hints](docs/images/setup-ui.png)

See the [multi-file verification report](docs/browser-verification.md) for the tested inputs, expected findings, and browser coverage.

## Run your first CLI check

Use Node.js 22 or later. From a source checkout, the checker needs no dependency install.

```sh
git clone https://github.com/guptavernit2-afk/devkit_lab.git
cd devkit_lab
node bin/devkit.js check --root examples/setup --env broken.env
```

The included fixture produces these findings and exits with code 1.

```text
DUPLICATE env: DEBUG (lines 3, 4)
MISSING env: EMAIL_API_KEY
EMPTY env: DATABASE_URL (line 2)
```

Change `broken.env` to `ready.env` and rerun. All three required settings pass
and the process exits with code 0. To use your own project, point `--root` at
its directory. The default filenames are `.env.example` and `.env`.

```sh
node bin/devkit.js check --root ../my-app --explain on
```

For a local UI, run `node bin/devkit.js ui` and open the loopback address
it prints. To install the CLI in another project, download the tarball from
[the latest release](https://github.com/guptavernit2-afk/devkit_lab/releases/latest)
or build one with `npm pack`. For the v0.1.0 tarball, run
`npm install --save-dev --offline ./devkit-lab-0.1.0.tgz` and use
`devkit check` in your npm scripts.

## Choose an interface

| Task | Browser | CLI |
| --- | --- | --- |
| Find missing, blank, duplicate, and malformed settings | Yes | Yes |
| Apply an override file, flag extra keys, check variable references | Yes | Yes |
| Locate a problem and read a fix hint | In the report | `--explain on` |
| Enforce types, ranges, dependencies, and blocked placeholders | — | JSON policy |
| Check a template before deployment values exist | — | `--template-only on` |
| Use results in CI | — | Text, JSON, Markdown, GitHub annotations, JUnit XML |

A passing check covers the selected files and rules. Service connectivity,
credential validity, and application startup require a separate runtime check.
Browser files stay in memory and reports omit setting values. Reports can
still contain your project's key names.

## Architecture

Both interfaces call `inspectSettings` in [src/settings.js](src/settings.js).
It parses declarations and tracks their source lines. If an override is
present, its declarations take precedence over the base file for value checks.
Duplicate and syntax findings still point to the file where they occurred.

```mermaid
flowchart TD
    browser["Browser: sample or selected files"] --> adapter["Browser adapter and fix hints"]
    cli["Node CLI: files or stdin"] --> command["CLI options and policy loader"]
    adapter --> engine["Shared dotenv parser and rule checks"]
    command --> engine
    engine --> findings["Findings with codes, keys and source locations"]
    findings --> ui["Browser report"]
    findings --> reports["CLI formatters and exit status"]
```

The browser receives static assets, then reads selected files with the File
API. There is no upload endpoint. The CLI reads from disk or stdin, applies
the policy, and returns **0** for a clean report, **1** for findings, or
**2** for a check input or policy error. The browser and CLI use the same
rule implementation with the options available in each interface.

## Repository map

| Path | Responsibility |
| --- | --- |
| [bin/](bin/) | CLI command dispatch and process exit |
| [src/](src/) | Parser, rule checks, policy validation, report formatters, and loopback UI server |
| [ui/](ui/) | HTML, CSS, and browser interaction |
| [examples/](examples/) | Broken and passing setup, deployment, API, and worker fixtures with dummy values |
| [test/](test/) | Regression tests for parsing, policies, reporting, packaging paths, and examples |
| [scripts/](scripts/) | Static demo build, offline package verification, and integration checks |
| [docs/](docs/README.md) | User guides, CI recipes, compatibility pilots, and the policy schema |
| [.github/](.github/) | Pull request and issue templates, CI, and Pages deployment |

## Build and deployment

```mermaid
flowchart LR
    pr["Pull request"] --> ci["Tests on Linux and Windows"]
    pr --> integration["Fixture checks, package checks and static build"]
    ci --> merge["Reviewed merge to main"]
    integration --> merge
    merge --> vercel["Vercel Git integration"]
    merge --> pages["GitHub Pages workflow"]
    vercel --> primary["Vercel demo"]
    pages --> mirror["Pages mirror"]
```

Both hosts run `npm run build:demo` and serve the allowlisted files in
`dist/demo/`. The Vercel project tracks `main`; its build configuration is in
[vercel.json](vercel.json). GitHub uploads the same output from the
[Pages workflow](.github/workflows/pages.yml).

```sh
npm test
npm run test:package
npm run build:demo
```

## Explore further

- Configure a service-specific policy with the [checker guide](docs/setup-checker.md).
- Trace a broken override through a [layered deployment](docs/layered-deployment.md).
- See how FastAPI and Paperless settings informed two [compatibility pilots](docs/pilots.md).
- Add a deployment gate with the [CI guide](docs/ci.md).
- For project direction or a proposed fix, see the [roadmap](ROADMAP.md) and [contributing guide](CONTRIBUTING.md).
