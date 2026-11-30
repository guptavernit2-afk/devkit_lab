# Generate a policy and check source declarations

From your app directory, run `devkit init` against an existing `.env.example`. Review `policy.json`, then run `devkit check --config policy.json --scan src --template-only on`. With the GitHub release installed locally, prefix each command with `npm exec --offline --`.

The generator infers ports, booleans, Redis and HTTP URLs, hosts, durations and integer counts from key names. It suggests allowed lists for NODE_ENV, MODE and LOG_LEVEL. It lists untyped keys and keeps template values out of the policy. Use `--root`, `--example` and `--out` for other paths. Replacing an existing policy requires `--force`.

## Reproduce a missing setting

1. Start with a template containing `PORT=` and a JavaScript or TypeScript file in `src` that reads `process.env.QUEUE_URL`.
2. Run the template-only command above. The checker exits 1 and identifies the file and line using QUEUE_URL.
3. Add `QUEUE_URL=` to the template and repeat the command. The check exits 0. To check deployment values too, omit `--template-only on` and supply your settings file.

The scanner recognizes uppercase literal keys in dot and quoted bracket accesses on `process.env` and `import.meta.env`. It uses text patterns. Aliases, destructuring, computed keys and expressions inside template literals are outside its coverage. Code-like text in regular expressions or JSX can match. It ignores common runtime keys (NODE_ENV, PATH, HOME, CI, PWD, USER, TZ), symlink entries, dependency/build directories and files larger than 1 MiB. Vite supplies `DEV`, `PROD`, `MODE`, `BASE_URL`, and `SSR` on `import.meta.env`. The scanner checks same-named `process.env` settings against the template. [Vite environment constants](https://vite.dev/guide/env-and-mode#built-in-constants)

Repeat `--scan` for multiple directories under the project root. Source findings include project-relative paths and line numbers.

## Real source pilots

The [CI workflow](../.github/workflows/action-demo.yml) fetches one pinned configuration file from each project and scans it with a deliberately incomplete template. Each job verifies the GitHub annotation before adding the missing key and repeating the same Action check.

| Configuration source | Omitted key | Observed lines |
| --- | --- | --- |
| [Parse Server defaults](https://github.com/parse-community/parse-server/blob/84aa456e532167992b3d17993faa4492e9befb9d/src/defaults.js#L8) | PARSE_SERVER_LOGS_FOLDER | 8 and 9 |
| [Graphile Worker config](https://github.com/graphile/worker/blob/b6d167b00eadb1c2c717fa058df36ebebf5b31cd/src/config.ts#L55) | GRAPHILE_WORKER_SCHEMA | 55 |

The pilots exercise configuration source and dummy templates without starting either upstream service.

## GitHub Action

Use `guptavernit2-afk/devkit_lab@v0.4.0` after checkout. The Action sets up Node 22 and accepts `root`, `example`, `env`, `overlay`, `config`, `template-only`, `extras`, `references`, `profile`, `explain`, `format`, and one `scan` directory. Input names and values follow the CLI. GitHub annotations are the default output. Exit 1 signals findings and exit 2 signals input or usage errors.
