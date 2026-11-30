# Devkit Lab

Catch environment configuration mistakes before an app starts. Devkit Lab compares the keys your project expects with the settings it will actually use, including a deployment override. The browser inspector shows where to edit. The CLI runs the same validation engine in a terminal or a CI job.

[![Node.js 22 or later](https://img.shields.io/badge/Node.js-22%2B-305841)](package.json)
[![Project license MIT](https://img.shields.io/badge/license-MIT-305841)](LICENSE)
[![Latest GitHub release](https://img.shields.io/github/v/release/guptavernit2-afk/devkit_lab?label=release&color=385b88)](https://github.com/guptavernit2-afk/devkit_lab/releases/latest)
[![Toolkit checks](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/ci.yml)
[![Setup checker integration](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/setup-demo.yml/badge.svg?branch=main)](https://github.com/guptavernit2-afk/devkit_lab/actions/workflows/setup-demo.yml)

**[Open the live inspector](https://devkit-lab-beta.vercel.app/)** · [GitHub Pages mirror](https://guptavernit2-afk.github.io/devkit_lab/) · [Download the CLI](https://github.com/guptavernit2-afk/devkit_lab/releases/latest)

![Devkit Lab comparing a sample template and settings file, with fixes for a duplicate port, missing mode, and blank mail host](docs/images/setup-ui.png)

[Quick start](#quick-start) · [Checks](#what-it-checks) · [CLI options](#cli-options) · [Policies](#project-policies) · [Reports and CI](#reports-and-ci) · [Architecture](#architecture) · [Development](#development-and-deployment)

## Quick start

From the directory containing your app’s `.env.example`, run these commands with the [release installed](#install-the-release-in-another-project). `devkit init` generates `policy.json` from the template. Replace `src` with the directory containing your JavaScript or TypeScript files.

```sh
npm exec --offline -- devkit init
npm exec --offline -- devkit check --config policy.json --scan src --template-only on
```

Review the generated rules. For example, a timeout inferred as a duration expects a unit such as `30s`. A source reference to an undeclared key produces a finding with its file and line. [Install the CLI](#install-the-release-in-another-project) · [API and worker walkthrough](docs/cli-workflow.md)

### Try the browser

1. Open the inspector. In the built-in example, both declarations of `PORT` are valid on their own. Together they make the settings ambiguous. Both `PORT` lines are highlighted when the example opens. Select the `MODE` finding to highlight line 3 of the template.
2. Compare **With mistakes** and **Corrected** side by side. Select **Corrected** to see the passing report. On a phone, tap a finding for its source excerpt or **Show files** for the full comparison. Select **Check my files** to compare your own template and base settings, plus an optional override.
3. Select **Check settings**. Each finding identifies the file role, its filename, the affected key or declaration, and a suggested fix. Removing an override or changing a check option clears the previous result.

The browser accepts UTF-8 files up to **256 KiB each**. Selected files are read in memory on your device. The host serves static assets, including the typeface. After load, checks make zero network requests. Reports omit setting values but can reveal key names, filenames, and source locations. [Browser guide](docs/setup-ui.md) · [Multi-file verification report](docs/browser-verification.md)

### Run the CLI from source

Use **Node.js 22 or later**. A source checkout has no third-party runtime dependencies.

```sh
git clone https://github.com/guptavernit2-afk/devkit_lab.git
cd devkit_lab
node bin/devkit.js check --root examples/setup --env broken.env
```

The command exits with code 1. These are the three findings from the committed fixture.

```text
DUPLICATE env: DEBUG (lines 3, 4)
MISSING env: EMAIL_API_KEY
EMPTY env: DATABASE_URL (line 2)
```

Run the corrected fixture for a passing report, then point `--root` at your own project.

```sh
node bin/devkit.js check --root examples/setup --env ready.env
node bin/devkit.js check --root ../my-app --explain on
```

To use the inspector locally, run `node bin/devkit.js ui` and open the loopback address it prints. Stop it with Ctrl+C.

### Install the release in another project

Download `devkit-lab-0.4.0.tgz` into your app directory, then install the local file. The package includes the CLI and the browser inspector as shipped in v0.4.0. The live demo follows `main`. The release includes `SHA256SUMS.txt` for verifying the download. [v0.4.0 release and downloads](https://github.com/guptavernit2-afk/devkit_lab/releases/tag/v0.4.0)

```sh
npm install --save-dev --offline ./devkit-lab-0.4.0.tgz
npm exec --offline -- devkit check --explain on
```

To open the installed inspector, run `npm exec --offline -- devkit ui` and visit the local address it prints.

To package the current source yourself, run `npm pack` from this repository and install the resulting tarball in your project.

## What it checks

| Check | Behavior | Interface |
| --- | --- | --- |
| Required settings | Flags absent keys and blank or whitespace-only values. Empty template placeholders are valid. | Browser and CLI |
| Declarations | Finds malformed lines, unterminated quotes, duplicate keys, and an empty template. Duplicates retain their declaration lines. | Browser and CLI |
| Overlays | One override can replace base settings. Syntax and duplicate findings stay attached to the file where they occurred. | Browser and CLI |
| Unexpected keys | Optionally flags names outside the template. When a missing and unexpected key differ only in case, fix hints can connect them. | Browser and CLI |
| References | Optionally checks direct `${NAME}` references for missing or blank targets, cycles, and unsupported syntax. | Browser and CLI |
| Project rules | Enforces declared types, bounds, value lists, companion settings, alternative groups, and production conventions. | CLI |
| Template-only validation | Checks the example and policy before a deployment file is available. | CLI |
| Undeclared settings in source | With `--scan`, reports the file and line of a literal reference such as `process.env.QUEUE_URL` or `import.meta.env.VITE_API_URL` when the key is absent from the template. Computed names are outside the scan’s scope. | CLI |
| Automation | Returns a process exit code and a text, JSON, Markdown, GitHub, or JUnit report. | CLI |

Names are case-sensitive. The parser accepts comments, `export`, quoted multiline values, and UTF-8 with a leading BOM. Single quotes preserve literal text. The checker reads files without editing them, consulting shell variables, expanding references, or executing declarations. A passing report covers the selected file contract. Starting the app, connecting to a database, and checking real credentials are separate runtime tests. [File syntax and rule reference](docs/setup-checker.md)

## CLI options

Run `node bin/devkit.js check --help` from a checkout or `devkit check --help` from a project npm script.

| Option | How to use it |
| --- | --- |
| `--scan <dir>` | Check literal JS/TS setting references against the template. Repeat for multiple source directories. |
| `--root <dir>` | Resolve relative input and policy paths under an app or monorepo subdirectory. Defaults to the working directory. |
| `--example <path>`, `--env <path>` | Choose the template and base file. Defaults are `.env.example` and `.env`. |
| `--overlay <path>` | Add one deployment override. Pass `-` to exactly one of the three file options to read that input from stdin. |
| `--config <path>` | Load a versioned JSON policy. The checker reads it only when explicitly selected. |
| `--optional <keys>`, `--types <rules>` | Use comma-separated names or `KEY:TYPE` rules. An explicit flag replaces its corresponding policy list. Pass `-` to clear that list. |
| `--extras allow\|error`, `--references ignore\|check` | Extra keys are allowed and reference checks are off by default. |
| `--profile none\|node-production` | Opt into the documented Node production conventions. The default is `none`. |
| `--template-only on\|off` | Validate the template and policy alone. Omit `--env` and `--overlay` in this mode. |
| `--explain on\|off`, `--format <name>` | Enable fix hints or choose the output format. The defaults are hints off and plain text. |

## Project policies

A policy describes your app's configuration contract using names and rules. For example, the service fixture permits a missing analytics key, checks its port and endpoint, and restricts log levels. Here is its complete policy. [Service fixture](examples/service/policy.json)

```json
{
  "schemaVersion": 1,
  "optional": ["ANALYTICS_KEY"],
  "types": { "DEBUG": "boolean", "PORT": "port", "API_URL": "http-url" },
  "allowed": { "LOG_LEVEL": ["debug", "info", "warn", "error"] },
  "references": "check",
  "extras": "error",
  "profile": "node-production"
}
```

```sh
node bin/devkit.js check --root examples/service --env ready.env --config policy.json --explain on
```

| Policy fields | Purpose |
| --- | --- |
| `optional`, `allowEmpty` | Allow an absent key or a deliberately blank value. These are independent choices. |
| `types` | Supports `boolean`, `port`, `integer`, `duration`, `host`, `http-url`, `redis-url`, `json`, `json-object`, and `json-array`. |
| `allowed`, `disallowed` | Permit exact choices or block known dummy/default values. Keep actual secrets out of policy files. |
| `ranges`, `lengths` | Apply inclusive numeric bounds or Unicode code-point length limits. |
| `dependsOn`, `requiresWhenTrue` | Require companion settings when a trigger is populated or a flag is true. |
| `requireAny`, `exclusive` | Require at least one populated key, or permit at most one, in a group. |
| `extras`, `extraPrefixes`, `references` | Control unexpected names, platform-specific prefix exceptions, and direct reference checks. |
| `profile`, `schemaVersion`, `$schema` | Select a profile, declare policy version 1, and optionally enable editor completion with the supplied schema. |

For a layered example, the command below first reads shared defaults and then applies a deployment override. The broken fixture reports an invalid origins list, a timeout without units, and a missing mail host. Substitute `ready.env` for `broken.env` to see the corrected deployment. [Walkthrough](docs/layered-deployment.md) · [Policy schema](docs/policy.schema.json)

```sh
node bin/devkit.js check --root examples/layered --config policy.json --env defaults.env --overlay broken.env --explain on
```

## Reports and CI

These steps let a pull request check the policy and source declarations without deployment credentials.

```yaml
- uses: actions/checkout@v4
- uses: guptavernit2-afk/devkit_lab@v0.4.0
  with:
    template-only: 'on'
    config: policy.json
    scan: src
```

In the AgentVerse Studio draft PR, the worker read `AGENTVERSE_WORKER_SNAPSHOT`, but the example template omitted it. Devkit’s template check flagged the worker at line 8. Adding the declaration made that check pass with no deployment credentials. [Example PR](https://github.com/guptavernit2-afk/AgentVerse-Studio-Public/pull/1) · [Failing check](https://github.com/guptavernit2-afk/AgentVerse-Studio-Public/actions/runs/46392042341) · [Passing check](https://github.com/guptavernit2-afk/AgentVerse-Studio-Public/actions/runs/46392163202)

| Exit code | Meaning | Action |
| --- | --- | --- |
| `0` | The selected check passed | Check the reported scope before using it as a deployment gate. |
| `1` | Settings findings were emitted | Read the report, fix the inputs, and rerun. |
| `2` | Arguments, file input, or policy prevented a valid check | Read stderr. JSON mode leaves stdout empty. |

Choose `--format text` for terminal use, `markdown` for a review table, `github` for Actions annotations, or `junit` for a test dashboard. For a script, `--format json` emits one versioned object. The corrected basic fixture produces this report.

```json
{ "schemaVersion": 1, "status": "pass", "required": 3, "issueCount": 0, "findings": [] }
```

A template-only JSON report adds `"scope": "template"`. A layered report adds `"layers": ["env", "overlay"]`. Individual findings include a code, a role and, where applicable, a key, source lines, and an optional fix hint.

In a GitHub Actions job that has checked out this repository and set up Node, this step checks the committed template and policy using public fixtures. For a deployment job, run the full check against candidate settings supplied by your deployment system. Preserve the exit code when saving a report. [CI guide](docs/ci.md)

```yaml
- name: Check the notifications template
  run: node bin/devkit.js check --root examples/deployment/notifications --config policy.json --template-only on --format github
```

## Architecture

```mermaid
flowchart TD
    B["Browser File API or built-in example"] --> BA["Browser adapter"]
    C["Node CLI: files or stdin"] --> CL["Options and JSON policy loader"]
    BA --> E["Shared parser and rule engine"]
    CL --> E
    E --> F["Findings: code, role, key and source lines"]
    F --> U["Browser report with fix hints"]
    F --> R["CLI formatter and exit status"]
    CL --> S["Optional JS/TS scan against template keys"]
    S -->|Undeclared keys with file and line| R
```

Both interfaces call `inspectSettings`. It parses each input independently and retains its declaration lines. The effective settings combine base and override values. Rules inspect those values in memory, and the adapters receive findings suitable for display. This lets a base file keep a duplicate finding even when an override supplies the final value. [Shared checker](src/settings.js) · [Browser adapter](src/browser-check.js) · [CLI adapter](src/check.js)

## Examples and supporting tools

| Try this | What it demonstrates |
| --- | --- |
| [Service onboarding](docs/service-onboarding.md) | A Node service with typed endpoints, production conventions, piped input, and six deliberate mistakes |
| [Background worker](docs/worker-setup.md) | Worker counts, bounds, authentication alternatives, and Markdown reports |
| [Notifications deployment](docs/deployment-setup.md) | Template-only checks, conditional email settings, and optional credentials |
| [API and worker compatibility pilots](docs/pilots.md) | FastAPI default-secret placeholders and a Paperless Redis broker URL, tested with dummy files derived from their settings contracts |

The CLI also includes `json` for formatting and validation, `url` for component and form encoding, `time` for Unix/UTC conversion, `base64` for UTF-8 text, `hash` for SHA-256, and `uuid` for UUID generation. Run `node bin/devkit.js --help` to list commands or pass `--help` to an individual command. [Toolkit reference](docs/toolkit.md)

## Repository map

| Location | Contents |
| --- | --- |
| [bin/](bin/) | CLI entry point and command dispatch |
| [action.yml](action.yml) | Composite GitHub Action that runs the CLI in a consumer repository |
| [src/](src/) | Dotenv parser, validation engine, policies, report formatters, browser adapter and loopback server |
| [ui/](ui/) | Inspector HTML, CSS, interactions, and locally served typeface |
| [examples/](examples/) | Committed dummy templates, policies, and passing and failing inputs |
| [test/](test/) | Node regression tests for checker behavior, report contracts, and examples |
| [scripts/](scripts/) | Static build, real-browser file tests, offline package checks, and integration fixtures |
| [docs/](docs/README.md) | Detailed guides, verification report, compatibility pilots, and policy schema |
| [.github/](.github/) | CI and deployment workflows, issue and pull request templates |

## Development and deployment

| Command | What it verifies or produces |
| --- | --- |
| `npm test` | Complete Node test suite |
| `npm run test:browser` | Fifteen real-file combinations in Chrome or Edge, including overlay removal, duplicate locations, private values and responsive layouts. Use `CHROME_BIN` for a nonstandard executable path. |
| `npm run test:package` | Builds a tarball, installs it offline in a temporary consumer, and exercises passing and failing checks. |
| `npm run test:demo`, `test:service`, `test:worker`, `test:deployment`, `test:layered` | Focused fixture walkthroughs. Run each script with `npm run`. |
| `npm run build:demo` | Creates an allowlisted static site in `dist/demo/` for a domain root or a repository subpath. |

```mermaid
flowchart LR
    PR["Pull request"] --> T["Node 22/24 tests on Linux and Windows"]
    PR --> I["Browser, fixtures, package and build checks"]
    T --> M["Reviewed merge to main"]
    I --> M
    M --> V["Vercel Git deployment"]
    M --> P["GitHub Actions Pages deployment"]
```

Both public hosts serve the same static build. The loopback UI serves the same asset list from a checkout or current package. [Vercel configuration](vercel.json) · [Pages workflow](.github/workflows/pages.yml)

For release history, planned work, or a contribution, see the [release notes](docs/release-notes.md), [roadmap](ROADMAP.md), and [contributing guide](CONTRIBUTING.md). Include a minimal dummy configuration when reporting a checker issue.

## License

Devkit Lab code and documentation are licensed under the [MIT License](LICENSE). The bundled Geist typeface is licensed separately under the [SIL Open Font License 1.1](ui/Geist-OFL.txt). Both notices ship with the package and static demo.

**Topics** · [dotenv](https://github.com/topics/dotenv) · [environment-variables](https://github.com/topics/environment-variables) · [configuration-validation](https://github.com/topics/configuration-validation) · [cli](https://github.com/topics/cli) · [nodejs](https://github.com/topics/nodejs) · [continuous-integration](https://github.com/topics/continuous-integration)
