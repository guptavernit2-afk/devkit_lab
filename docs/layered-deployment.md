# Check a layered deployment

The example models an application with shared defaults and a generated
deployment override. Its policy allows platform-managed keys under
`PLATFORM_`, requires `SMTP_HOST` when email is enabled, and validates
the origins list and timeout. All values are dummy data.

From the repository root, check the template and policy without an actual file.

```sh
node bin/devkit.js check --root examples/layered --config policy.json --template-only on
```

Then run the deployment preflight.

```sh
node bin/devkit.js check --root examples/layered --config policy.json --env defaults.env --overlay broken.env --explain on
```

The broken override exits 1. It enables email without an SMTP host and replaces
two valid defaults with an origins object and a timeout without units.
Replace `broken.env` with `ready.env` to see a passing check. Add
`--format github` in a GitHub Actions step for annotations or `--format json`
for a machine-readable report.

Run `npm run test:layered` to exercise the full example. The regular CI suite
runs it too. A passing check covers the effective file settings and policy.
It does not attempt to run the app or contact any configured host.
