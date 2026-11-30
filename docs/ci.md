# Using the checker in CI

The repository runs [setup-demo.yml](../.github/workflows/setup-demo.yml) on push
and pull requests. It needs read-only repository permissions and no secrets or
package downloads beyond the Node runtime. It checks our dummy corrected file
passes and our broken file fails with exactly the intended findings. It also
runs `npm run test:package` on Linux and Windows with Node 22. The package test
installs the tarball offline in a temporary project and checks npm's Unix
symlink and Windows command shim in their respective environments.

Run the same integration example locally:

```sh
npm run test:demo
```

The demonstration failure is asserted inside the script, so the CI job itself
passes only when both passing and failing behavior are correct.

The [service onboarding example](service-onboarding.md) extends this with a
versioned policy, HTTP endpoints, allowed values, production rules and fix hints.
Run `npm run test:service`; it is also covered by the main `npm test` CI matrix.

The [worker setup example](worker-setup.md) adds numeric/length bounds, companion
keys, exclusive choices, and Markdown output. `npm run test:worker` verifies
passing and failing fixtures across all report formats and stdin. It also runs
under the existing test matrix. Markdown is a presentation format; retain JSON
for machine consumers and preserve nonzero exit codes when saving reports.

## Show findings in GitHub Actions

Use `--format github` in a workflow step to emit one
[error annotation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#setting-an-error-message)
per finding. Add `--explain on` for fix hints. Annotations name the file role
and line when available. With `--scan`, undeclared source references identify the source file and line. Setting values stay hidden. The step still uses
exit code 1 for findings and exit code 2 for input errors.

## Save JUnit results

Use `--format junit` to add setup validation to a CI test dashboard such as
[GitLab unit test reports](https://docs.gitlab.com/ci/testing/unit_test_reports/).
The XML contains one testcase for the entire check and lists every finding in
its failure text. Template-only checks have a distinct testcase name. Findings
use exit 1, and input errors use exit 2 with empty stdout. Keep the command's
exit status when redirecting its output to a report file.

```sh
devkit check --format junit --explain on > setup-report.xml
```

## Add a real preflight step

In a checkout containing devkit-lab and your project's example and candidate
settings files, a normal workflow step can run:

```yaml
- name: Check candidate settings
  run: node bin/devkit.js check --example path/to/.env.example --env path/to/candidate.env --format json --types DEBUG:boolean,PORT:port --references check --extras error
```

Adjust paths and type rules to your project. If devkit-lab is checked out into a
subdirectory, update the script path too. This is a CLI example, not a published
GitHub Action or npm package. Do not enable continue-on-error for a deployment
gate: exit 1 means findings and exit 2 means an invalid check. Both must block it.

For pull requests without actual settings, use `--template-only on` to validate
the example and policy. JSON reports from this mode include `"scope": "template"`.
If you consume reports as a deployment gate, accept a passing full setup check
and reject template scope even when its status is `pass`.

Provide candidate files through your existing trusted deployment setup. Do not
commit real `.env` files, echo their contents into logs, or pass secrets in command
arguments. Do not expose deployment secrets to untrusted pull requests; use
dummy fixture checks for PRs and trusted, protected jobs for private inputs.
The checker reports names and lines only; reports still contain configuration
metadata, so review artifact access before storing them.

All example keys are required unless listed with `--optional`. Use JSON output
for tooling. For exit 2, stdout is empty and stderr is readable text. A passing
check proves structural consistency and selected policies, not credential
validity, remote connectivity, or deployment readiness.
