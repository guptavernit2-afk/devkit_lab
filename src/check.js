import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cycleMembers, inspectReferences, unresolvedReferenceKind } from './references.js';
import { loadPolicy } from './policy.js';
import { settingTypes, matchesType } from './types.js';
import { validChoices } from './allowed.js';
import { explainFindings, findingHint } from './hints.js';
import { integerLengthFits, validBounds, withinBounds } from './bounds.js';
import { validDependencyTargets, validExtraPrefixes, validKeyGroups, validKeyList } from './relationships.js';
import { nodeProductionRules } from './profiles.js';
import { formatFindingLines, markdownReport } from './markdown-report.js';

const help = `Usage: devkit check [--example <path>] [--env <path>] [--format text|json|markdown]

Compare .env.example with .env (the default paths).
Report missing settings, empty values, and duplicate keys without printing values.
Example keys are required unless optional. Files are read locally and never changed.
Output defaults to text; --format json emits a versioned report without values.
Use --format markdown for a shareable table; exit codes remain unchanged.
Options: --root <dir> resolves relative input and policy paths under a project.
         --optional KEY1,KEY2 allows listed example keys to be absent.
         --config <path> loads policy rules from a JSON file; CLI rules override.
         --template-only on|off checks the example and policy without an env input.
         --overlay <path> checks an override file on top of the actual settings.
         --env -, --example -, or --overlay - reads one input from standard input.
         --types KEY:TYPE validates settings such as ${settingTypes.join(', ')}.
         --optional - or --types - clears the corresponding configured rules.
         --references check|ignore checks direct references (default: ignore).
         --extras allow|error rejects undeclared keys (default: allow).
         --profile none|node-production enables explicit deployment rules.
         --explain on|off adds value-free fix guidance (default: off).
Exit codes: 0 = clean, 1 = findings, 2 = invalid arguments or unreadable files.
Example: devkit check --example .env.example --env .env.production`;

class CheckInputError extends Error {
  exitCode = 2;
}

function parseValue(source) {
  const text = source.trimEnd();
  const quote = text[0];
  if (quote === '`') return { error: 'backtick' };
  if (quote !== '"' && quote !== "'") {
    const value = text.split('#')[0].trim();
    return { value, referenceSource: value, literal: false };
  }
  let value = '';
  for (let i = 1; i < text.length; i++) {
    const char = text[i];
    if (char === quote) {
      if (!/^[ \t]*(?:#[\s\S]*)?$/.test(text.slice(i + 1))) return { error: 'trailing-text' };
      return { value, referenceSource: text.slice(1, i), literal: quote === "'" };
    }
    if (quote === '"' && char === '\\' && i + 1 < text.length) {
      const next = text[++i];
      value += ({ n: '\n', r: '\r', t: '\t', '"': '"', '\\': '\\' })[next] ?? `\\${next}`;
    } else {
      value += char;
    }
  }
  return { error: 'unclosed-quote' };
}

function parseDeclarations(source) {
  const settings = new Map();
  const invalid = [];
  const lines = source.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const startLine = index + 1;
    if (/^\s*(?:#[\s\S]*)?$/.test(line)) continue;
    const match = /^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=([\s\S]*)$/.exec(line);
    let raw = match?.[2].trimStart();
    if (raw?.[0] === "'" || raw?.[0] === '"') {
      const quote = raw[0];
      const chunks = [raw];
      let text = raw;
      let offset = 1;
      let closed = false;
      while (!closed) {
        for (let i = offset; i < text.length; i++) {
          if (quote === '"' && text[i] === '\\') { i++; continue; }
          if (text[i] === quote) { closed = true; break; }
        }
        if (closed || index + 1 >= lines.length) break;
        text = lines[++index];
        chunks.push(text);
        offset = 0;
      }
      raw = chunks.join('\n');
    }
    const parsed = match ? parseValue(raw) : { error: 'declaration' };
    if (parsed.error) {
      invalid.push({ line: startLine, reason: parsed.error });
      continue;
    }
    const key = match[1];
    const previous = settings.get(key);
    const referenceInfo = parsed.literal ? { references: [], unsupported: false } : inspectReferences(parsed.referenceSource);
    const declarationLines = previous?.lines ?? [];
    declarationLines.push(startLine);
    settings.set(key, { value: parsed.value, ...referenceInfo, lines: declarationLines });
  }
  return { settings, invalid };
}

export function parseSettings(source) {
  const { settings, invalid } = parseDeclarations(source);
  return { settings, invalidLines: invalid.map(issue => issue.line) };
}

function appendDeclarationFindings(findings, role, parsed, explain) {
  for (const { line, reason } of parsed.invalid) {
    const finding = { code: 'invalid', role, line };
    if (explain) finding.hint = findingHint(finding, reason);
    findings.push(finding);
  }
  for (const [key, entry] of parsed.settings) {
    if (entry.lines.length > 1) findings.push({ code: 'duplicate', role, key, lines: entry.lines });
  }
}

export function inspectSettings(exampleText, envText, { optional = [], allowEmpty = [], types = new Map(), allowed = new Map(), ranges = new Map(), lengths = new Map(), dependsOn = new Map(), requiresWhenTrue = new Map(), exclusive = [], requireAny = [], references = false, extras = false, extraPrefixes = [], profile = 'none', templateOnly = false, explain = false, overlayText } = {}) {
  if (!['none', 'node-production'].includes(profile)) throw new CheckInputError('Profile must be none or node-production.');
  const example = parseDeclarations(exampleText);
  if (!validExtraPrefixes(extraPrefixes)) throw new CheckInputError('Extra prefixes must be unique names starting with a letter and ending in an underscore.');
  const acceptsKey = key => !extras || example.settings.has(key)
    || extraPrefixes.some(prefix => key.length > prefix.length && key.startsWith(prefix));
  const optionalKeys = new Set(optional);
  if (!validKeyList(allowEmpty, 0) || allowEmpty.some(key => !example.settings.has(key))) {
    throw new CheckInputError('Allow-empty rules require unique keys declared in the example.');
  }
  const emptyAllowed = new Set(allowEmpty);
  if (!validKeyGroups(requireAny) || requireAny.some(group => group.some(key => !example.settings.has(key)))) {
    throw new CheckInputError('Required alternative groups need unique lists of at least two declared example keys.');
  }
  const mustBePopulated = key => {
    const profileRule = profile === 'node-production' ? nodeProductionRules.find(([name]) => name === key) : undefined;
    if (profileRule?.[2]) return true;
    return !optionalKeys.has(key) && (!emptyAllowed.has(key) || Boolean(profileRule));
  };
  if (!validKeyGroups(exclusive) || exclusive.some(group => group.some(key => !example.settings.has(key)) || group.filter(mustBePopulated).length > 1)) {
    throw new CheckInputError('Exclusive groups require unique lists of at least two declared keys with at most one key that must be nonblank.');
  }
  for (const [key, keys] of dependsOn) {
    if (!example.settings.has(key) || !validDependencyTargets(key, keys) || keys.some(target => !example.settings.has(target))) throw new CheckInputError('Dependency rules require distinct declared example keys and non-empty unique key lists.');
  }
  for (const [key, keys] of requiresWhenTrue) {
    if (!example.settings.has(key) || types.get(key) !== 'boolean' || !validDependencyTargets(key, keys) || keys.some(target => !example.settings.has(target))) {
      throw new CheckInputError('Boolean dependency rules require a declared boolean trigger and distinct declared companion keys.');
    }
  }
  for (const [key, rule] of lengths) {
    if (!example.settings.has(key) || !validBounds(rule, true)) throw new CheckInputError('Length rules require example keys and ordered nonnegative integer bounds.');
  }
  for (const [key, rule] of ranges) {
    if (!example.settings.has(key) || !validBounds(rule) || !['integer', 'port'].includes(types.get(key))) throw new CheckInputError('Range rules require example keys, integer or port types, and ordered safe integer bounds.');
    if (types.get(key) === 'port' && ((rule.max ?? 65535) < 1 || (rule.min ?? 1) > 65535)) throw new CheckInputError('Range rules must overlap the port interval.');
  }
  for (const [key, values] of allowed) {
    if (!example.settings.has(key) || !validChoices(values)) throw new CheckInputError('Allowed-value rules require example keys and non-empty lists of unique non-blank strings.');
  }
  for (const [key, type] of types) {
    if (!example.settings.has(key) || !settingTypes.includes(type)) {
      throw new CheckInputError(`Type rules require example keys and supported types: ${settingTypes.join(', ')}.`);
    }
  }
  for (const [key, rule] of lengths) {
    const type = types.get(key);
    if (type !== 'integer' && type !== 'port') continue;
    const [min, max] = type === 'port' ? [1, 65535] : [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER];
    const range = ranges.get(key);
    if (!integerLengthFits(Math.max(min, range?.min ?? min), Math.min(max, range?.max ?? max), rule)) {
      throw new CheckInputError('Conflicting policy rules: an integer or port interval cannot satisfy its text-length bounds.');
    }
  }
  for (const key of optionalKeys) {
    if (!example.settings.has(key)) throw new CheckInputError('Optional keys must be defined in the example file.');
  }
  for (const [key, values] of allowed) {
    const type = types.get(key);
    if (!values.some(value => (!type || matchesType(value, type)) && (!ranges.has(key) || withinBounds(Number(value), ranges.get(key))) && (!lengths.has(key) || withinBounds([...value].length, lengths.get(key))))) {
      throw new CheckInputError('Conflicting policy rules: an allowed-value list has no value matching its type, numeric bounds, and length bounds. Align these rules.');
    }
  }
  if (profile === 'node-production') {
    for (const [key, expected, required] of nodeProductionRules) {
      if (required && !acceptsKey(key)) {
        throw new CheckInputError(`Conflicting production policy: declare ${key} in the example when using node-production with extras error.`);
      }
      if ((types.has(key) && !matchesType(expected, types.get(key)))
        || (allowed.has(key) && !allowed.get(key).includes(expected))
        || (ranges.has(key) && !withinBounds(Number(expected), ranges.get(key)))
        || (lengths.has(key) && !withinBounds([...expected].length, lengths.get(key)))) {
        throw new CheckInputError('Conflicting production policy: a type, allowed-value, range, or length rule excludes a profile-required value. Align the rules or select profile none.');
      }
    }
  }
  const findings = [];
  const required = example.settings.size - optionalKeys.size;
  if (templateOnly) {
    appendDeclarationFindings(findings, 'example', example, explain);
    if (!example.settings.size) findings.push({ code: 'no-requirements', role: 'example' });
    return { required, findings };
  }

  const base = parseDeclarations(envText);
  const overlay = overlayText === undefined ? undefined : parseDeclarations(overlayText);
  const actual = overlay ? new Map([...base.settings, ...overlay.settings]) : base.settings;
  const roleFor = key => overlay?.settings.has(key) ? 'overlay' : 'env';
  for (const keys of requireAny) {
    if (!keys.some(key => actual.get(key)?.value.trim())) findings.push({ code: 'require-any', role: 'env', keys });
  }
  for (const group of exclusive) {
    const keys = group.filter(key => actual.get(key)?.value.trim());
    if (keys.length > 1) {
      const lines = keys.map(key => actual.get(key).lines.at(-1));
      const locations = overlay ? keys.map((key, index) => ({ role: roleFor(key), line: lines[index] })) : undefined;
      findings.push({ code: 'exclusive', role: 'env', keys, lines, ...(locations ? { locations } : {}) });
    }
  }
  const reportDependency = (code, target, requiredBy) => {
    const entry = actual.get(target);
    // Ordinary missing/empty findings cover keys without a relevant exemption.
    if (entry ? emptyAllowed.has(target) && !entry.value.trim() : optionalKeys.has(target)) {
      findings.push({ code, role: roleFor(target), key: target, requiredBy, ...(entry ? { line: entry.lines.at(-1) } : {}) });
    }
  };
  for (const [key, keys] of dependsOn) {
    if (!actual.get(key)?.value.trim()) continue;
    for (const target of keys) {
      reportDependency('dependency', target, key);
    }
  }
  for (const [key, keys] of requiresWhenTrue) {
    if (actual.get(key)?.value !== 'true') continue;
    const unconditional = new Set(dependsOn.get(key));
    for (const target of keys) {
      if (!unconditional.has(target)) reportDependency('boolean-dependency', target, key);
    }
  }
  const cycles = references ? cycleMembers(actual) : new Set();
  appendDeclarationFindings(findings, 'example', example, explain);
  appendDeclarationFindings(findings, 'env', base, explain);
  if (overlay) appendDeclarationFindings(findings, 'overlay', overlay, explain);
  if (example.settings.size === 0) findings.push({ code: 'no-requirements', role: 'example' });
  for (const key of example.settings.keys()) {
    if (!optionalKeys.has(key) && !actual.has(key)) findings.push({ code: 'missing', role: 'env', key });
  }
  for (const [key, entry] of actual) {
    const role = roleFor(key);
    if (references && entry.unsupported) findings.push({ code: 'unsupported-reference', role, key, line: entry.lines.at(-1) });
    if (cycles.has(key)) findings.push({ code: 'cycle', role, key, line: entry.lines.at(-1) });
    if (!acceptsKey(key)) findings.push({ code: 'unexpected', role, key, line: entry.lines.at(-1) });
    const unresolved = references && unresolvedReferenceKind(entry.references, actual);
    if (unresolved) {
      const finding = { code: 'unresolved', role, key, line: entry.lines.at(-1) };
      if (explain) finding.hint = findingHint(finding, unresolved);
      findings.push(finding);
    }
    if (!entry.value.trim() && !emptyAllowed.has(key)) findings.push({ code: 'empty', role, key, line: entry.lines.at(-1) });
    const type = types.get(key);
    const value = entry.value;
    if (lengths.has(key) && value.trim() && !withinBounds([...value].length, lengths.get(key))) findings.push({ code: 'length', role, key, line: entry.lines.at(-1) });
    if (ranges.has(key) && value.trim() && matchesType(value, type) && !withinBounds(Number(value), ranges.get(key))) findings.push({ code: 'range', role, key, line: entry.lines.at(-1) });
    if (allowed.has(key) && value.trim() && !allowed.get(key).includes(value)) {
      findings.push({ code: 'allowed', role, key, line: entry.lines.at(-1) });
    }
    if (type && value.trim() && !matchesType(value, type)) {
      findings.push({ code: 'type', role, key, line: entry.lines.at(-1), expected: type });
    }
  }
  if (profile === 'node-production') {
    for (const [key, expected, required] of nodeProductionRules) {
      const entry = actual.get(key);
      if ((!entry && required) || (entry && entry.value !== expected)) {
        findings.push({ code: 'profile', role: roleFor(key), key, ...(entry ? { line: entry.lines.at(-1) } : {}), profile });
      }
    }
  }
  return { required, findings };
}

function readSettings(path, role) {
  const piped = path === '-';
  if (piped && process.stdin.isTTY) {
    throw new CheckInputError(`Pipe the ${role} settings into standard input or pass a file path.`);
  }

  let bytes;
  try {
    bytes = readFileSync(piped ? 0 : path);
  } catch (error) {
    if (piped) throw new CheckInputError(`Cannot read ${role} settings from standard input. Check the pipe or redirection.`);
    if (error.code === 'ENOENT') {
      throw new CheckInputError(`Cannot find the ${role} settings file. Check --${role} and --root.`);
    }
    throw new CheckInputError(`Cannot read the ${role} settings file. Choose a file and check its permissions.`);
  }

  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    const input = piped ? 'on standard input' : 'file';
    throw new CheckInputError(`The ${role} settings ${input} must use valid UTF-8 encoding.`);
  }
}

export function checkCommand(args) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) return help;
  const options = new Map([['--example', '.env.example'], ['--env', '.env'], ['--overlay', ''], ['--format', 'text'], ['--optional', ''], ['--types', ''], ['--references', 'ignore'], ['--extras', 'allow'], ['--config', ''], ['--root', ''], ['--template-only', 'off'], ['--profile', 'none'], ['--explain', 'off']]);
  const seen = new Set();
  let allowed = new Map();
  let allowEmpty = [];
  let extraPrefixes = [];
  let ranges = new Map();
  let lengths = new Map();
  let dependsOn = new Map();
  let requiresWhenTrue = new Map();
  let exclusive = [];
  let requireAny = [];
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    const value = args[i + 1];
    if (!options.has(flag) || seen.has(flag) || !value || value.startsWith('--')) {
      throw new CheckInputError(help);
    }
    options.set(flag, value);
    seen.add(flag);
  }
  const root = options.get('--root');
  const inputPath = flag => {
    const path = options.get(flag);
    if (!root || (path === '-' && flag !== '--config')) return path;
    return resolve(root, path);
  };
  if (options.get('--config')) {
    for (const [flag, value] of loadPolicy(inputPath('--config'))) {
      if (flag === '--allowed') allowed = value;
      else if (flag === '--allowEmpty') allowEmpty = value;
      else if (flag === '--extraPrefixes') extraPrefixes = value;
      else if (flag === '--ranges') ranges = value;
      else if (flag === '--lengths') lengths = value;
      else if (flag === '--dependsOn') dependsOn = value;
      else if (flag === '--requiresWhenTrue') requiresWhenTrue = value;
      else if (flag === '--exclusive') exclusive = value;
      else if (flag === '--requireAny') requireAny = value;
      else if (!seen.has(flag)) options.set(flag, value);
    }
  }
  if (!['text', 'json', 'markdown'].includes(options.get('--format'))) {
    throw new CheckInputError('Format must be text, json, or markdown.');
  }
  const optional = options.get('--optional') && options.get('--optional') !== '-' ? options.get('--optional').split(',') : [];
  if (optional.some(key => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) || new Set(optional).size !== optional.length) {
    throw new CheckInputError('Optional keys must be unique valid names separated by commas.');
  }
  const types = new Map();
  for (const rule of options.get('--types') && options.get('--types') !== '-' ? options.get('--types').split(',') : []) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*):([a-z-]+)$/.exec(rule);
    if (!match || !settingTypes.includes(match[2]) || types.has(match[1])) throw new CheckInputError(`Types must be unique KEY:TYPE rules using ${settingTypes.join(', ')}.`);
    types.set(match[1], match[2]);
  }
  if (!['check', 'ignore'].includes(options.get('--references'))) throw new CheckInputError('References must be check or ignore.');
  if (!['allow', 'error'].includes(options.get('--extras'))) throw new CheckInputError('Extras must be allow or error.');
  if (!['none', 'node-production'].includes(options.get('--profile'))) throw new CheckInputError('Profile must be none or node-production.');
  if (!['on', 'off'].includes(options.get('--explain'))) throw new CheckInputError('Explain must be on or off.');
  const templateMode = options.get('--template-only');
  if (!['on', 'off'].includes(templateMode)) throw new CheckInputError('Template-only must be on or off.');
  const templateOnly = templateMode === 'on';
  if (templateOnly && (seen.has('--env') || seen.has('--overlay'))) throw new CheckInputError('Template-only mode does not accept --env or --overlay.');
  if (['--example', '--env', '--overlay'].filter(flag => options.get(flag) === '-').length > 1) {
    throw new CheckInputError('Only one settings input can use standard input.');
  }
  const explain = options.get('--explain') === 'on';
  const exampleText = readSettings(inputPath('--example'), 'example');
  const envText = templateOnly ? undefined : readSettings(inputPath('--env'), 'env');
  const overlayText = seen.has('--overlay') ? readSettings(inputPath('--overlay'), 'overlay') : undefined;
  const report = inspectSettings(exampleText, envText, {
    templateOnly, explain, optional, allowEmpty, types, allowed, ranges, lengths,
    dependsOn, requiresWhenTrue, exclusive, requireAny, overlayText,
    references: options.get('--references') === 'check', extras: options.get('--extras') === 'error',
    extraPrefixes, profile: options.get('--profile'),
  });
  if (explain) report.findings = explainFindings(report.findings);
  if (options.get('--format') === 'markdown') return { output: markdownReport(report, templateOnly), exitCode: report.findings.length ? 1 : 0 };
  if (options.get('--format') === 'json') {
    return {
      output: JSON.stringify({
        schemaVersion: 1,
        ...(templateOnly ? { scope: 'template' } : {}),
        status: report.findings.length ? 'fail' : 'pass',
        required: report.required,
        issueCount: report.findings.length,
        findings: report.findings,
      }, null, 2),
      exitCode: report.findings.length ? 1 : 0,
    };
  }
  const output = [templateOnly ? 'devkit-lab — settings template check' : 'devkit-lab — project setup check', ''];
  for (const finding of report.findings) {
    const { code, role, key, line, lines } = finding;
    if (code === 'invalid') output.push(`INVALID ${role}: line ${line} — expected a valid KEY=value declaration.`);
    if (code === 'duplicate') output.push(`DUPLICATE ${role}: ${key} (lines ${lines.join(', ')})`);
    if (code === 'missing') output.push(`MISSING env: ${key}`);
    if (code === 'empty') output.push(`EMPTY ${role}: ${key} (line ${line})`);
    if (code === 'cycle') output.push(`CYCLE ${role}: ${key} (line ${line}) — circular setting reference.`);
    if (code === 'unsupported-reference') output.push(`UNSUPPORTED REFERENCE ${role}: ${key} (line ${line}) — use braced names or single-quote literal text.`);
    if (code === 'profile') output.push(`PROFILE ${role}: ${key}${line ? ` (line ${line})` : ''} — ${finding.profile} requires NODE_ENV=production and DEBUG=false when DEBUG is present.`);
    if (code === 'unexpected') output.push(`UNEXPECTED ${role}: ${key} (line ${line}) — not declared in the example.`);
    if (code === 'unresolved') output.push(`UNRESOLVED ${role}: ${key} (line ${line}) — a referenced setting is missing or empty.`);
    if (code === 'type') output.push(`TYPE ${role}: ${key} (line ${line}) — expected ${finding.expected}.`);
    if (code === 'allowed') output.push(`ALLOWED ${role}: ${key} (line ${line}) — choose a value permitted by the project policy.`);
    if (code === 'range') output.push(`RANGE ${role}: ${key} (line ${line}) — outside the configured numeric bounds.`);
    if (code === 'length') output.push(`LENGTH ${role}: ${key} (line ${line}) — outside the configured text-length bounds.`);
    if (code === 'dependency') output.push(`DEPENDENCY ${role}: ${key}${line ? ` (line ${line})` : ''} — required when ${finding.requiredBy} is configured.`);
    if (code === 'boolean-dependency') output.push(`DEPENDENCY ${role}: ${key}${line ? ` (line ${line})` : ''} — required when ${finding.requiredBy} is true.`);
    if (code === 'require-any') output.push(`REQUIRE ANY env: ${finding.keys.join(', ')} — configure at least one key from this group.`);
    if (code === 'exclusive') output.push(`EXCLUSIVE env: ${finding.keys.join(', ')} (lines ${formatFindingLines(finding)}) — configure at most one key from this group.`);
    if (code === 'no-requirements') output.push('INVALID example: no settings defined; add the required keys.');
    if (finding.hint) output.push(`  Fix: ${finding.hint}`);
  }
  output.push(report.findings.length
    ? `\n${report.findings.length} issue(s) found. Setting values are hidden.`
    : templateOnly ? `PASS: settings template and policy are valid (${report.required} required setting(s) declared).`
      : allowEmpty.length ? `PASS: ${report.required} required setting(s) present and valid under the policy.`
        : `PASS: ${report.required} required setting(s) present and non-empty; no duplicate or invalid declarations.`);
  return { output: output.join('\n'), exitCode: report.findings.length ? 1 : 0 };
}
