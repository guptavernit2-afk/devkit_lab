# Release notes

## v0.4.0

Generate a starter policy with `devkit init`. Use `devkit check --scan src` or the reusable GitHub Action to catch literal source references missing from a template. [CLI workflow and pilot results](cli-workflow.md)

## v0.3.0

Select a finding to highlight its source lines. Duplicate settings highlight
each declaration in the example, and a missing key points to the line in the
template that requires it. Compare **With mistakes** and **Corrected** side by
side and switch between their reports.

On a phone, the selected finding shows its source lines underneath. **Show
files** opens the full example. When checking your own files, the inspector
shows the filename, line numbers, and setting keys while keeping values hidden.

Download `devkit-lab-0.3.0.tgz` and `SHA256SUMS.txt` from the
[GitHub release](https://github.com/guptavernit2-afk/devkit_lab/releases/tag/v0.3.0).

## v0.2.0

The downloadable CLI now serves the same inspector as the public demos. Run
`npm exec --offline -- devkit ui` after installing the tarball, then open the
loopback address. Files are checked in-browser. Reports identify each input
by role and filename, link sample findings to source lines, and collapse long
duplicate lists. You can remove an override and rerun with the original inputs.

- The package contains the inspector, shared checker modules, styles, and locally served Geist font.
- The offline package test compares every inspector asset served by the installed package with the static demo build.
- Devkit Lab code and documentation are MIT-licensed. The font retains its SIL Open Font License.
- Download `devkit-lab-0.2.0.tgz` and `SHA256SUMS.txt` from the [GitHub release](https://github.com/guptavernit2-afk/devkit_lab/releases/tag/v0.2.0).

## v0.1.0

The first release includes the setup checker CLI, a local browser UI,
versioned project policies, overlays, and reports for CI. The FastAPI and
Paperless compatibility pilots cover deployment placeholders and broker URLs.

- Use `devkit check` to check required names and apply a policy.
- Use `devkit ui` to try the checker with files selected in a local browser.
- Use `--template-only on` for CI when deployment inputs are unavailable.
- Use `--format github` for Actions annotations or `--format junit` for CI dashboards.

For installation and examples, start with the [README](../README.md). The
tarball contains the CLI, local UI and text guides. Examples and test fixtures
are available in the source checkout.
