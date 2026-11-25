# Notifications deployment preflight

This example models a service inside a larger project. The policy requires one
authentication option, a JSON object for feature settings, and an SMTP host
whenever email is enabled. All settings in the example are dummy values.

From the repository root, validate the committed template and policy:

```sh
node bin/devkit.js check --root examples/deployment/notifications --config policy.json --template-only on
```

This exits 0 without needing an actual settings file. Use the same command in
pull request CI when credentials are available only at deployment time.

Check a candidate deployment file:

```sh
node bin/devkit.js check --root examples/deployment/notifications --config policy.json --env broken.env --explain on
```

It exits 1 and reports three things to fix:

- Set either `AUTH_TOKEN` or `AUTH_PASSWORD`. The policy pairs `requireAny`
  with `exclusive` so exactly one choice must be populated.
- Supply `SMTP_HOST` when `EMAIL_ENABLED=true`.
- Set `FEATURES` to a JSON object with named properties.

Run the same command with `--env ready.env` to check an enabled configuration
or `--env email-disabled.env` to verify that the SMTP host can be omitted.
Both return 0. The checker validates syntax and policy locally.

Run `npm run test:deployment` to reproduce these cases. For machine-readable
results add `--format json`. Reports include setting names and finding codes.
