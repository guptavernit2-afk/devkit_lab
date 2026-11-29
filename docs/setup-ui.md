# Local setup checker UI

Run `node bin/devkit.js ui` from a checkout or `devkit ui` from a local install.
Open the address printed by the command. Use **Try demo** to see an example, or
choose a template and actual settings file. An optional override wins for keys it
defines. The report contains names and source locations without values. Press
Ctrl+C in the terminal to stop the local service when finished.

Both the [online demo](https://guptavernit2-afk.github.io/devkit_lab/) and the
installed UI run checks in your browser. Selected UTF-8 files are read in
memory, each up to 256 KiB. Files are never sent to the host. Use the CLI for
JSON policy rules, template-only checks, and machine-readable CI reports.

## Host the same demo

Run `npm run build:demo` with Node.js 22 or later. Serve the `dist/demo`
directory as static files. The build copies only the demo assets and browser
checker modules. GitHub Pages deploys the directory from `main`.

For [Vercel](https://vercel.com/docs/project-configuration), import this
repository into a Vercel project. The included `vercel.json` selects the
static build command and output directory. No environment variables or
functions are needed.
