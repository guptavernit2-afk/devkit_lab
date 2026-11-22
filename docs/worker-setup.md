# Worker service setup walkthrough

This example models a worker configuration contract using dummy values only.
It does not launch a worker, contact SMTP, or test authentication.

From the repository root:

```sh
node bin/devkit.js check --example examples/worker/.env.example --env examples/worker/broken.env --config examples/worker/policy.json --explain on
```

The command exits 1 with four findings:

| Finding | Problem | Correction |
| --- | --- | --- |
| exclusive | Token and password alternatives are both configured | Remove the unused alternative |
| dependency | SMTP_HOST is configured without SMTP_USER | Add the companion key, or remove the unused integration |
| range | WORKERS is outside 1–8 | Use a count within those bounds |
| length | SERVICE_LABEL is shorter than three code points | Choose a label of 3–24 code points |

Replace `broken.env` with `ready.env` to see a passing configuration. Both files
also exercise integer and JSON types, optional keys, extra-key rejection and the
Node.js production profile. These conventions belong to this sample; adapt them
to your own application's actual requirements.

Add `--format markdown` for a readable table, or `--format json` for automation.
Use `--env -` for piped input. Reports omit values and paths, but still contain
configuration key names and relationships, so choose artifact access accordingly.

Run the complete regression demonstration:

```sh
npm run test:worker
```

It asserts all four findings, successful corrected settings, consistent status
across all report formats, file/stdin parity, hidden dummy values and unchanged
input files. The same regression runs in `npm test` on the existing Windows/Linux
Node 22/24 CI matrix, including execution from outside the repository directory.
In a deployment gate, run the checker directly and block on any nonzero exit;
the demonstration intentionally asserts a known broken fixture's failure.

Limitations: lengths count code points, dependencies use non-blank presence,
exclusive groups allow zero choices, and validation never expands values or
checks remote services. The policy checks catch direct contradictions, not all
possible interactions between dependencies and exclusive groups.
