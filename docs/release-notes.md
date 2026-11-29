# Devkit Lab 0.1.0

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
