# Browser setup checker

[Open on Vercel](https://devkit-lab-beta.vercel.app/) · [Open on GitHub Pages](https://guptavernit2-afk.github.io/devkit_lab/)

## Try the built-in example

**Example** opens with a template, a settings file, and three findings. The
repeated `PORT` points to lines 1 and 2. The template requires `MODE`, which
is missing, and `MAIL_HOST` has a blank value. Choose **Corrected** to see the
updated file and a passing report. Select a line link to highlight the matching
source. A missing setting links to its declaration in the template. All file
contents shown in the example are dummy data.

## Check your files

1. Select **Your files**. Choose the template (usually `.env.example`) and the
   settings file (usually `.env`).
2. Select an optional override, or use **Remove override** to keep only the
   template and base settings. Under **Check options**, you can flag keys outside
   the template and check variable references.
3. Select **Check settings**. Each finding names the file role and actual
   filename. A missing key has no line in the settings file. For a key declared
   more than four times, expand **All … line numbers** to see every location.
4. Fix the source file in your editor, select the updated file, and check again.
   Changing a selected input or check option clears the previous report.

The browser reads UTF-8 files up to 256 KiB each in memory. File contents stay
on your device. The UI shows a count and up to 25 findings at a time. Choose
**Show more findings** to continue through a longer report. Use the
[CLI](setup-checker.md) for JSON policy rules, template-only checks, or CI output.

## Run locally or publish

From a current source checkout, run `node bin/devkit.js ui` and open the local
address it prints. Press Ctrl+C to stop the server. After installing the v0.2.0 release tarball, run `npm exec --offline -- devkit ui`
from the consumer project. Both public hosts and the installed server use the
same browser assets.

To publish your own copy, use Node.js 22 or later.

```sh
npm run build:demo
```

Serve `dist/demo/` as static files. The build includes the UI and its browser
modules. It uses relative asset URLs so the same output can live at a domain
root or a repository subpath. Vercel reads the build command and output
directory from [vercel.json](../vercel.json). GitHub Pages deploys the artifact
with the [Pages workflow](../.github/workflows/pages.yml).
