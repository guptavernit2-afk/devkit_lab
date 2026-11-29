# Local setup checker UI

Run `node bin/devkit.js ui` from a checkout or `devkit ui` from a local install.
Open the address printed by the command. Use **Try demo** to see an example, or
choose a template and actual settings file. An optional override wins for keys it
defines. The report contains names and source locations without values. Press
Ctrl+C in the terminal to stop the local service when finished.

The UI listens on the loopback address and does not upload or save its inputs.
Selected UTF-8 files are read in memory, each up to 256 KiB. Use the CLI for
JSON policy rules, template-only checks, and machine-readable CI reports.
