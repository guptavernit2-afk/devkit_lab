# Browser setup checker

[Open on Vercel](https://devkit-lab-beta.vercel.app/) · [Open on GitHub Pages](https://guptavernit2-afk.github.io/devkit_lab/)

## Try the built-in example

**Example** opens with a template, a settings file, and three findings. The
repeated `PORT` points to lines 1 and 2. The template requires `MODE`, which
is missing, and `MAIL_HOST` has a blank value. Choose **Corrected** to see the
updated file and a passing report. All displayed file contents are dummy data.

## Check your files

1. Select **Your files**. Choose the template (usually `.env.example`) and the
   settings file (usually `.env`).
2. Open **Override file & extra checks** if you have a deployment override,
   want to flag keys outside the template, or want to check variable references.
   An override takes precedence for the keys it declares.
3. Select **Check settings**. Each finding names its source and, when available,
   the key and line numbers. A missing key has no line in the settings file.
4. Fix the source file in your editor, select the updated file, and check again.
   Changing a selected input or check option clears the previous report.

The browser reads UTF-8 files up to 256 KiB each in memory. File contents stay
on your device. The UI shows a count and up to 25 findings at a time. Choose
**Show more findings** to continue through a longer report. Use the
[CLI](setup-checker.md) for JSON policy rules, template-only checks, or CI output.

## Run locally or publish

From a current source checkout, run `node bin/devkit.js ui` and open the local
address it prints. Press Ctrl+C to stop the server. The two public hosts and the
local server use the same browser assets. The v0.1.0 release predates this
browser-only interface and includes the earlier loopback UI.

To publish your own copy, use Node.js 22 or later.

```sh
npm run build:demo
```

Serve `dist/demo/` as static files. The build includes the UI and its browser
modules. It uses relative asset URLs so the same output can live at a domain
root or a repository subpath. Vercel reads the build command and output
directory from [vercel.json](../vercel.json). GitHub Pages deploys the artifact
with the [Pages workflow](../.github/workflows/pages.yml).
