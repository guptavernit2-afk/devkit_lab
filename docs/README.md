# Devkit Lab documentation

| Goal | Guide |
| --- | --- |
| Check files in your browser or serve the demo yourself | [Browser checker](setup-ui.md) |
| Check files locally, configure rules, or choose a report format | [CLI and policy reference](setup-checker.md) |
| Review the multi-file browser test results and reproduce them | [Verification report](browser-verification.md) |
| Validate a policy in your editor | [JSON Schema](policy.schema.json) |
| Check a pull request or gate a deployment | [CI integration](ci.md) |
| Understand the components, source layout, and deployment lifecycle | [Architecture and repository map](../README.md#architecture) |

## Worked examples

| Example | What to look for |
| --- | --- |
| [Service onboarding](service-onboarding.md) | An endpoint, a versioned policy, and fix hints |
| [Background worker](worker-setup.md) | Companion settings, bounds, and mutually exclusive options |
| [Notifications deployment](deployment-setup.md) | Required alternatives and feature flags |
| [Layered deployment](layered-deployment.md) | Shared defaults overridden for a deployment |
| [Compatibility pilots](pilots.md) | FastAPI placeholder settings and a Paperless Redis broker URL |

The [toolkit index](toolkit.md) covers the other CLI commands. For the packaged
version and current priorities, see the [release notes](release-notes.md) and
[roadmap](../ROADMAP.md).
