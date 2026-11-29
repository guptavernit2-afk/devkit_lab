# Project setup checker

Catch settings mistakes before starting or deploying an app. The checker reads
two UTF-8 files locally and never modifies them, loads them into your shell,
makes network requests, or prints their values.

## Try the included demo

From the repository directory:

```sh
node bin/devkit.js check --example examples/setup/.env.example --env examples/setup/broken.env
```

Expected report (exit code 1):

```text
devkit-lab — project setup check

DUPLICATE env: DEBUG (lines 3, 4)
MISSING env: EMAIL_API_KEY
EMPTY env: DATABASE_URL (line 2)

3 issue(s) found. Setting values are hidden.
```

Now check the corrected demo file:

```sh
node bin/devkit.js check --example examples/setup/.env.example --env examples/setup/ready.env
```

This passes with exit code 0. These are dummy settings: a pass means the file
structure is consistent, not that the credentials work or an app is deployable.

## Check your project

List all required names in `.env.example`. Empty example values are placeholders
and are allowed. Put actual values in `.env`, keeping that file out of Git.

```sh
node /path/to/devkit_lab/bin/devkit.js check
```

Run from your app directory; default paths are relative to the current working
directory. Alternatively, pass `--example <path>` and `--env <path>` explicitly.
Quote paths containing spaces. Each option may appear once. In a monorepo, run
`devkit check --root packages/api --config policy.json` to resolve default and
explicit relative paths under `packages/api`. Absolute paths and the stdin marker
`-` keep their usual meanings.

The report identifies:

- **MISSING:** a key in the example is absent from the actual file.
- **EMPTY:** an actual value is blank or whitespace-only, including `KEY=`,
  `KEY=""`, and `KEY='  '`. `0` and `false` are non-empty. Extra keys are allowed,
  but an extra key with an empty value is still flagged. A policy can permit
  empty values for selected declared keys as described below.
- **DUPLICATE:** a name appears more than once in either file, even if its values
  match. All declaration line numbers are shown. The last valid declaration
  determines the value checked for emptiness; the duplicate still fails.
- **INVALID:** a malformed declaration or an example defining no settings.

Names are case-sensitive on every platform. The shell environment is ignored,
so a missing file setting cannot be accidentally supplied by your terminal.
Reports show names and line numbers; values and malformed source lines are
omitted, including in error messages.

## Supported file syntax

Settings support single-line and quoted multiline declarations:

```dotenv
# Comments and blank lines are allowed.
export PORT = 3000
DEBUG=false # Inline comments are allowed.
MESSAGE="a # character inside quotes"
PATH_VALUE='literal\path'
```

- Names must match `[A-Za-z_][A-Za-z0-9_]*`.
- Spaces around names, `=`, and unquoted values are ignored. Whitespace before
  a quoted value is ignored consistently for single-line and multiline values.
- `#` starts a comment outside quotes; quote values containing literal `#`.
  Whitespace before a comment after the closing quote is ignored.
- Single-quoted values are literal. Double quotes support `\n`, `\r`, `\t`,
  `\"`, and `\\`; unknown backslash sequences are preserved.
- UTF-8 with one leading BOM and Windows or Unix line endings is accepted.
- Backtick quoting and shell commands are unsupported.
  Files are never executed. Variable references such as `${OTHER_KEY}` remain
  literal text; opt-in reference checks verify dependencies without expanding them.

This is a documented subset rather than a replacement for every dotenv loader.
By default it checks presence, emptiness, duplicates, and syntax. Optional
settings, boolean/port types, direct references, and unexpected keys can be
checked with the policies below. Recursively expanded values and credential
validity are not validated. HTTP endpoint syntax and production conventions require opting in
to the explicit profile described below.

## CI exit codes

### Unexpected settings

`devkit check --extras error` flags actual-file names not declared in the example,
which helps catch misspelled settings. Default `allow` preserves existing behavior.
Keys are case-sensitive; declare every allowed name, including optional ones,
before enabling this policy. JSON adds `unexpected` with `role`, `key`, and `line`.
Empty and duplicate checks still apply, and values remain hidden.
For platform-provided names, add `"extraPrefixes": ["PLATFORM_"]` to the
policy. Each unique prefix must start with an ASCII letter and end in `_`.
Only names with a nonempty suffix and matching case are exempt. This exception
applies only to unexpected findings. `--extras allow` still allows all extras.

### Direct variable references

`devkit check --references check` flags a setting containing `${NAME}` when the
referenced setting is missing or empty in the actual file. Default `ignore`
preserves previous behavior. Single-quoted literal values, comments, and
backslash-escaped references are ignored. Shell variables are never consulted.
The `unresolved` finding includes only `role`, `key`, and `line`; referenced names
and surrounding text are omitted. With `--explain on`, the hint distinguishes
missing and blank targets without naming them. Values are never expanded. This is a direct
presence check without recursive expansion. Unsupported `$NAME` and
`${NAME:-fallback}` syntax produces a finding. Type rules check literal values,
not expanded results.

Reference checks also detect circular dependencies, including self references.
Each participating key receives a `cycle` finding with its declaration line;
values and dependency paths are not printed. A key merely pointing into a cycle
is not itself reported as a cycle member. Values are never expanded.

### Explicit types

`devkit check --types DEBUG:boolean,PORT:port` validates selected example keys.
Boolean values must be exactly `true` or `false`; ports must be decimal integers
from 1 to 65535 without signs, leading zeros, spaces inside quotes, or exponents.
The `http-url` type is documented in HTTP endpoint rules below.
Unknown keys, types, or duplicate rules fail with exit 2. Absent optional keys
are not type-checked. Empty values produce the existing empty finding.
Type failures have code `type`, `key`, `role`, `line`, and `expected` in JSON;
the actual value is never included. No types are guessed from names or examples.

### Optional settings

`devkit check --optional ANALYTICS_KEY,EMAIL_FROM` allows those example keys to
be absent. Names must exist in the example, be unique and case-sensitive, with
no spaces in the comma-separated list. A typo fails with exit 2. Present optional
keys must still be non-empty and unique. `required` in JSON counts only required
keys when this option is used; without it, all example keys remain required.

For scripts and CI integrations, request a JSON report:

```sh
node bin/devkit.js check --format json
```

Stdout contains exactly one JSON object and a trailing newline. No heading or
text summary is mixed in. `--format text` explicitly selects the default report.
All input options can be combined in either order. Example success report:

```json
{
  "schemaVersion": 1,
  "status": "pass",
  "required": 3,
  "issueCount": 0,
  "findings": []
}
```

`required` counts unique non-optional names in the example. `status` is `pass` or `fail`, and
`issueCount` equals the findings array length. A finding has `code` and `role`
(`example` or `env`). Codes are `missing` (with `key`), `empty` (with `key` and
`line`), `duplicate` (with `key` and `lines`), `invalid` (with `line`), or
`no-requirements`. Line numbers start at 1. Values, paths, and source snippets
are excluded. Opt-in policies also add `type`, `unresolved`, or `unexpected`
codes as described above. Consumers should tolerate additive codes and fields.
`schemaVersion` allows consumers to check report compatibility.

Exit codes are unchanged in JSON mode. On argument or file errors (exit 2),
stdout is empty and stderr contains a readable error, not a JSON report. Settings
input errors distinguish a missing file, a read failure, and invalid UTF-8. The
message identifies the example or actual input without exposing its path or bytes. Check
the exit code before attempting to parse stdout. Help remains readable text.

| Code | Meaning |
| --- | --- |
| 0 | No findings, or help requested |
| 1 | Settings findings; inspect the report on stdout |
| 2 | Invalid arguments or unreadable/non-UTF-8 files; error on stderr |

The same command can fail a CI job. Provide files through your own CI setup;
the checker never uploads them. It is a preflight check, not a complete
deployment or security audit.

Quoted values can span physical lines. CRLF is normalized to LF inside values. Comments and assignments inside quotes remain literal content. Findings use the opening declaration line; unterminated quotes consume the remaining input and produce a syntax finding without exposing contents.

With `--references check`, bare `$NAME`, shell substitutions, fallback expressions
such as `${NAME:-default}`, and malformed braced references produce
`unsupported-reference`. Only the owning key and line are reported. Single-quote
literal text or escape a dollar to opt out; ordinary dollar amounts remain literal.
The checker never runs shell expressions or evaluates fallback values.

### Permit intentional blank settings

Add `"allowEmpty": ["CORS_ALLOWED_ORIGINS"]` to policy JSON when your app treats
a blank value as a valid choice. Each name must be declared in the example.
The key is still required unless it is also listed in `optional`. An empty or
whitespace-only value skips the ordinary empty finding and the value rules,
while a nonblank value still follows all configured type and value rules.

References, active companion rules, alternative groups, and deployment profiles
still apply. A blank companion permitted by `allowEmpty` reports its own line
when an active dependency requires a nonblank value. Duplicate declarations
still fail. Use the option only for settings whose blank behavior is documented
by your project.

### Save project rules in a policy file

Run `devkit check --config devkit-policy.json` with this versioned JSON file:

```json
{
  "schemaVersion": 1,
  "optional": ["ANALYTICS_KEY"],
  "types": { "PORT": "port", "DEBUG": "boolean" },
  "references": "check",
  "extras": "error"
}
```

For editor completion and basic shape checks, add
`"$schema": "./node_modules/devkit-lab/docs/policy.schema.json"` to your policy
if the CLI is installed locally. Adjust the path relative to the policy file
when using a source checkout or subdirectory. The checker treats `$schema` as
metadata and never reads or fetches it. The [schema](policy.schema.json) covers
structure. The CLI also checks duplicate keys, declared setting names, rule
order and combinations.

All fields except `schemaVersion` are optional. Optional/type names must exist in
`.env.example`. Unknown fields, invalid types, malformed JSON, or unreadable files
fail with exit 2 without echoing file contents. Files must be UTF-8 (BOM accepted).
Duplicate JSON property names are rejected at any object level, including rule
maps and bounds. Escaped spellings of the same property count as duplicates.
For a malformed supported section, the error names that top-level field. Unknown
field names and all policy contents remain hidden.
Only an explicitly supplied config is loaded; no parent-directory search occurs.
CLI rules override the corresponding entire config rule regardless of argument
order. For example, `--extras allow` overrides the file's extra-key restriction.
Paths remain CLI options relative to the working directory or explicit `--root`. Keep actual
settings and credentials out of the policy; it contains names and rules only.

### Validate a template in CI

Run `devkit check --template-only on --config policy.json` to validate the
example file and policy without an actual settings file. This detects invalid
or duplicate declarations, an example with no settings, unknown policy keys,
and policy contradictions. Blank placeholders are allowed. Exit codes and report
formats follow the normal contract. Template-only JSON includes
`"scope": "template"` on both pass and fail. In Markdown, the heading is
“Settings template check.” Both identify a check of the example declarations,
with no actual settings checked. The required count describes declarations in
the example. Use `--example -` for a generated template. The mode accepts
no `--env` argument. Run the standard check against actual settings before
starting or deploying the app.

### Check shared settings with an overlay

Use `devkit check --env defaults.env --overlay deployment.env` to check the
effective settings across two files. Where both files define the same key,
the overlay wins, even if its value is blank. Cross-file overrides are
expected. Malformed declarations and duplicates within either file still fail,
including declarations whose value is overridden.

Reports identify the source of value findings as `env` or `overlay`, with line
numbers local to that file. Exclusive-group findings include a `locations`
array in JSON in addition to the existing line list. Overlay JSON reports
include `"layers": ["env", "overlay"]` even when clean. Dependency findings
identify the trigger declaration with `triggerLocation` (role and line), even
when the required companion is missing. Relationship and reference
checks use the effective set of keys, without expanding values. Paths and values
are omitted from reports. `--root` applies to the overlay path as well.
Template-only mode does not accept an overlay.

### Check a piped settings file

Use `--env -`, `--example -`, or `--overlay -` to read that input from stdin. For example,
on a POSIX shell: `cat generated.env | node bin/devkit.js check --env -`.
On PowerShell: `Get-Content -Raw generated.env | node bin/devkit.js check --env -`.
This also lets another tool stream generated settings directly into the checker.
Only one settings input may use `-`; multiple uses fail with exit 2. A real file
named `-` can be selected with `./-`. Interactive terminal input is rejected;
use a pipe or redirection. Input must be UTF-8 and is read into memory, never
written to disk by the checker. Empty stdin is checked as an empty file. Reports
and exit codes are identical to file inputs, and values stay hidden.

### Opt into Node.js production conventions

Use `devkit check --profile node-production`, or add
`"profile": "node-production"` to your policy JSON. This requires `NODE_ENV` to
exist with the exact literal value `production`. If `DEBUG` is present, it must
be exactly `false`. Absent `DEBUG` is allowed by the profile, but your example
file still controls whether it is required. Optional keys cannot waive profile
requirements. Values are never expanded or read from the shell environment.

These are explicit project conventions, not universal rules for every Node.js
library: only opt in if your app treats `DEBUG` as a boolean. The profile does
not inspect application code or guarantee deployment security. Default `none`
preserves local development behavior; `--profile none` overrides a policy file.
Failures use JSON code `profile`, with the owning key, profile name, and line
when present. Existing empty/missing/type checks may also report the same key.
When combining `node-production` with `--extras error`, the example must
include `NODE_ENV` or exempt it with an applicable extra prefix. If neither applies,
both normal checks and template preflight
exit with code 2 because no actual file can satisfy both rules.

### HTTP endpoint rules

Use `--types API_URL:http-url` or `"types": { "API_URL": "http-url" }` in a
policy file to validate absolute HTTP/HTTPS endpoints. Localhost, IPv6, paths,
queries, and percent-encoded spaces are supported. Relative URLs, other schemes,
whitespace, backslashes, embedded credentials, invalid ports, and `${...}`
interpolation fail. Empty values retain the `empty` finding; absent optional
settings are skipped. Reports include `expected: "http-url"`, never the URL.
This is syntax validation only: no DNS, HTTP requests, or availability checks.
Do not use this type for database connection strings or interpolated endpoints.

### Redis broker URLs

Use `--types PAPERLESS_REDIS:redis-url` for a TCP Redis or TLS Redis broker.
The checker accepts an optional username/password, explicit port, and database
number such as `/0`. Query options, URL fragments and Unix sockets are outside
this rule's supported subset. It checks syntax locally, omits the entire URL
from reports, and does not test connectivity or credentials.

### Standalone host settings

Use `--types SMTP_HOST:host` or `"types": { "SMTP_HOST": "host" }` when the
application expects a host separately from its port. The rule accepts ASCII
hostnames such as `localhost` and `mail.example.test`, an optional trailing
DNS dot, and bare IPv4/IPv6 addresses. Use the ASCII form of internationalized
names. It rejects URLs, ports, bracketed or scoped IPs, and malformed numeric
addresses. No DNS or connection is attempted.

### Allowed values for project-specific settings

Policy JSON can declare exact choices, for example:

```json
{ "schemaVersion": 1, "allowed": { "LOG_LEVEL": ["debug", "info", "warn", "error"] } }
```

Each name must exist in the example. Lists must contain unique, non-blank strings;
comparisons are case-sensitive with no trimming or variable expansion. Present
non-empty values outside the list produce `allowed` findings. Missing, empty,
duplicate and type checks still apply; absent optional settings are skipped.
Allowed rules are config-only (no CLI value lists or override); edit the policy
to change them. Reports and errors never echo actual values or allowed choices.
Use these lists for non-secret configuration enums, not credential validation.

### Block known placeholder values

Add `"disallowed": { "SECRET_KEY": ["changethis"] }` to block an exact known
placeholder. Use this rule for published placeholders only. Keep real secrets
out of policy files. A match produces a `disallowed` finding without exposing
the value. Comparisons are case-sensitive, and the config still needs at least
one permitted choice when an `allowed` list is also defined.

### Explain how to fix findings

Add `--explain on` to show a short `Fix:` line after each text finding. In JSON
mode the same guidance appears as a `hint` field on each finding. Codes, counts,
line numbers, schema version, and exit status stay unchanged. Default `off`
preserves the original output shape. Hints omit setting values, reference
targets, and permitted policy choices. Syntax hints distinguish malformed
declarations, missing closing quotes, trailing text, and backtick quoting.

With `--extras error`, if exactly one missing required key and one unexpected
key differ only in capitalization, both hints connect those findings. For
example, if the template requires `API_PORT` and the actual file has
`api_port`, the missing-key hint gives the line for `api_port`. Ambiguous
matches keep their general hints. Names still compare case-sensitively.

Hints suggest manual changes. The checker does not edit files. Use finding codes
for automation, since human-readable wording may improve over time.

Reference escapes are interpreted from the original value before double-quoted
backslash decoding. An odd number of backslashes immediately before `$` escapes
it; an even number leaves the reference active. Single-quoted values remain
literal. Trailing comments are never scanned for references.

HTTP endpoint rules reject literal ASCII control characters (U+0000 through
U+001F and U+007F) before URL parsing can discard or encode them. Percent-encoded
sequences remain allowed: the checker validates syntax, not server-side decoding
or endpoint safety.

Policy loading errors distinguish unreadable files, invalid UTF-8, malformed
JSON, and unsupported schema/rules. Each still exits with code 2. Messages give
stage-specific guidance without repeating paths, unknown field names, parser
snippets, or policy values.

Use `--optional -` to clear a policy's optional list and make every example key
required. Use `--types -` to clear its type rules. Each dash replaces the entire
corresponding rule list, regardless of option order; it cannot be mixed with
comma-separated entries. Other policy checks remain enabled. This explicit
reset also works without a config file. Allowed-value rules remain config-only.

### Integer settings

Use `--types RETRIES:integer` or `"types": { "RETRIES": "integer" }` for decimal
integer settings. The accepted range is -9007199254740991 to 9007199254740991
(inclusive). Zero and negative numbers are allowed. Fractions, exponent notation,
plus signs, negative zero, leading zeros, and quoted whitespace are rejected.
This rule validates integer representation, not an application-specific range:
use allowed-value lists for a small fixed set of choices. Empty/optional behavior
matches other types, and `--explain on` includes integer-specific guidance.

### JSON inside settings

Use `--types FEATURES:json` or `"types": { "FEATURES": "json" }` in a policy.
Single-quote the dotenv value to preserve JSON double quotes and backslashes:

```dotenv
FEATURES='{"checkout":true,"regions":["local"]}'
```

Multiline JSON is supported inside single quotes. Any valid JSON value is
accepted, including arrays, strings, numbers, booleans and null. This checks
syntax only, not an object schema, number precision, or application meaning.
Single-quoted `${NAME}` text stays literal; no interpolation is performed.
Invalid JSON receives a normal `type` finding without native parser errors or
value snippets. Empty and absent optional settings follow existing rules.

When a key has both an allowed-value list and a type rule, at least one allowed
choice must satisfy that type. Otherwise the checker exits with input error 2
and asks you to align the rules, without exposing choices or values. This also
checks absent optional settings, so a contradictory policy cannot stay hidden.
Checks use effective rules after CLI overrides. Lists containing both valid and
invalid choices remain supported: actual settings must satisfy both rules.
This detects allowed/type contradictions only, not every possible policy conflict.

Physical dotenv lines are separated by LF, CRLF, or CR. Unicode line and paragraph
separators (U+2028/U+2029) inside values are preserved as data, including JSON
strings. They are also accepted inside comments and do not increment diagnostic
line numbers. Existing trimming rules for unquoted values still apply.

For object-shaped settings such as a map of feature names, use
`--types FEATURES:json-object` or `"types": { "FEATURES": "json-object" }`.
This accepts objects including `{}` and rejects arrays, scalars, and null.
The contents may contain any valid JSON properties. Use `json` when the app
accepts any JSON value.

Use `--types ALLOWED_ORIGINS:json-array` for a list-valued setting. For example,
`ALLOWED_ORIGINS='["https://app.example.test"]'` passes, and `[]` is a valid
empty list. The rule checks JSON syntax and the top-level array shape. It
does not check element types or contact any listed origin.

### Durations with units

Use `--types REQUEST_TIMEOUT:duration` or a `"duration"` policy type for apps
that accept whole-number unit-suffixed durations such as `1500ms`, `10s`, or
`2h`. Units are `ms`, `s`, `m`, `h`, and `d` in lowercase. Zero is valid
with a unit. The representation excludes signs, leading zeros, fractions,
spaces, and products exceeding the safe integer range in milliseconds.
The checker checks syntax only and leaves the setting unchanged. Choose this
type only when the app accepts this syntax.

### Numeric bounds

For counts such as worker concurrency, configure `"types": { "WORKERS": "integer" }`
and `"ranges": { "WORKERS": { "min": 1, "max": 8 } }`. Bounds are inclusive safe
integers; either bound may be omitted, but not both. Range rules require an
explicit integer/port type and an example key. Invalid integers produce `type`;
valid integers outside bounds produce `range`. Missing/empty rules still apply.
Optional absent keys are skipped. Impossible allowed/type/range combinations
and port ranges outside 1–65535 fail with exit 2. Rules are config-only; clearing
their required type with `--types -` is an input error. Reports omit values/bounds.

### Text-length bounds

Use `"lengths": { "SERVICE_LABEL": { "min": 2, "max": 30 } }` in policy JSON.
Counts are Unicode code points after dotenv decoding, including preserved quoted
spaces/newlines; they are not bytes or grapheme clusters. Bounds are inclusive
nonnegative safe integers; either may be omitted, but not both. Missing/empty
checks still apply even if min is zero. Absent optional keys are skipped.
Failures use `length` with key and line, without values or observed lengths.
Allowed lists must contain at least one choice satisfying all configured rules.
For `integer` and `port`, the type's permitted interval and any numeric bounds
must allow at least one representation that fits the text length. A minus sign
counts as one character. Contradictions fail with exit 2, even for absent optional
keys. Length is not a measure of credential strength. These rules are config-only.

### Companion settings

Configure `"dependsOn": { "SMTP_HOST": ["SMTP_USER"] }` to require SMTP_USER
when SMTP_HOST has a non-blank value. All names must be declared in the example.
Mark integration keys optional if the entire integration may be absent. A missing
optional companion produces `dependency` with `key` and `requiredBy`; ordinary
missing/empty findings cover required or empty companions without duplication.
The trigger is presence, so even literal false or zero activates a dependency.
Empty triggers already fail the empty check. Rules do not expand values or infer
boolean meaning. Mutual dependencies are permitted and do not recurse. Rules are
config-only; `required` remains the count of statically required example keys.

### Require settings when a feature is enabled

With `"types": { "EMAIL_ENABLED": "boolean" }` and
`"requiresWhenTrue": { "EMAIL_ENABLED": ["SMTP_HOST"] }`, the optional SMTP_HOST
setting is required when EMAIL_ENABLED is exactly `true`. An absent or false
flag leaves the companion optional. A non-boolean flag produces its normal
type finding. Use `dependsOn` when any populated trigger should require the
companion. Reports use `boolean-dependency` for a missing optional companion.
Required or declared-empty companions still use the normal missing or empty
findings. All names must be declared, and the effective trigger type must
remain boolean, including after CLI overrides.

### Mutually exclusive choices

Configure `"exclusive": [["AUTH_TOKEN", "AUTH_PASSWORD"]]` and normally mark both
keys optional. At most one may contain a non-blank value; zero is allowed.
Empty declarations still fail the empty check. A conflict emits one `exclusive`
finding per group, with populated `keys` and corresponding declaration `lines`.
These are names/locations only, not values. Groups must contain at least two
unique declared keys, cannot repeat in another order, and may contain at most
one key required to have a nonblank value. A key permitted to be blank by
`allowEmpty` can remain required by name. Production profile requirements and
CLI optional overrides participate in that check.
Overlapping groups are allowed. This is not an exactly-one rule or a complete
solver for interactions with dependency rules. All groups are config-only.

Production profiles are checked for direct policy contradictions before findings
are generated. Rules for NODE_ENV and DEBUG must permit their profile values,
including type, allowed-value and length rules—even if the key is optional or
absent. NODE_ENV counts as required in exclusive groups under node-production.
Contradictions exit 2 with value-free guidance. Use compatible rules or explicitly
select `--profile none`; this does not solve all cross-rule dependency conflicts.

### Require an alternative

Use `"requireAny": [["AUTH_TOKEN", "AUTH_PASSWORD"]]` to require at least one
non-blank setting in each group. Mark members optional if the individual keys
can be omitted. Pair the group with `exclusive` to require exactly one.
Groups contain two or more unique declared keys and cannot repeat in a
different order. Empty settings still receive ordinary empty findings.
Reports use `require-any` and include only the member names. The rule is
config-only and does not change the static required setting count.

An alternative group must have at least one member that can be nonblank. If
other keys that must be populated occupy exclusive groups and thereby block
every alternative, the checker returns exit 2. This check covers direct
contradictions and does not solve every interaction between conditional rules.

### Markdown reports

Use `--format markdown` for a human-readable table suitable for a CI artifact.
Add `--explain on` to include fix guidance. Markdown, text, and JSON use identical
findings and exit codes; argument/file errors still use stderr with exit 2.
Reports include setting names, groups and line numbers, but omit values and paths.
Table content is escaped. For machine consumers, keep using versioned JSON.
Shell redirection can save the output: `node bin/devkit.js check --format markdown > setup-report.md`.
The checker itself does not create or upload an artifact; preserve its nonzero
exit status when integrating with your CI job.

Duplicate diagnostics retain every declaration's opening line in source order,
including multiline values. Duplicate tracking appends line numbers without
copying all previous locations on each declaration, so generated files with many
repeated keys do not incur quadratic line-list copying. Reports still list every
duplicate location, and the final declaration supplies the checked value.
