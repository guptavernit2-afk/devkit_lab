import { cycleMembers, inspectReferences, unresolvedReferenceKind } from './references.js';
import { settingTypes, matchesType } from './types.js';
import { validChoices } from './allowed.js';
import { findingHint } from './hints.js';
import { integerLengthFits, validBounds, withinBounds } from './bounds.js';
import { validDependencyTargets, validExtraPrefixes, validKeyGroups, validKeyList } from './relationships.js';
import { nodeProductionRules } from './profiles.js';

export class CheckInputError extends Error {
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
      if (!/^\s*(?:#[\s\S]*)?$/.test(text.slice(i + 1))) return { error: 'trailing-text' };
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

export function inspectSettings(exampleText, envText, { optional = [], allowEmpty = [], types = new Map(), allowed = new Map(), disallowed = new Map(), ranges = new Map(), lengths = new Map(), dependsOn = new Map(), requiresWhenTrue = new Map(), exclusive = [], requireAny = [], references = false, extras = false, extraPrefixes = [], profile = 'none', templateOnly = false, explain = false, includeTemplateLocations = false, overlayText } = {}) {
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
  const invalidExclusive = () => new CheckInputError('Exclusive groups require unique lists of at least two declared keys with at most one key that must be nonblank.');
  if (!validKeyGroups(exclusive)) throw invalidExclusive();
  const blockedAlternatives = new Set();
  for (const group of exclusive) {
    const mandatory = group.filter(mustBePopulated);
    if (mandatory.length > 1 || group.some(key => !example.settings.has(key))) throw invalidExclusive();
    if (mandatory.length === 1) {
      for (const key of group) if (key !== mandatory[0]) blockedAlternatives.add(key);
    }
  }
  if (requireAny.some(group => group.every(key => blockedAlternatives.has(key)))) {
    throw new CheckInputError('Conflicting policy rules: exclusive groups block every member of a required alternative group.');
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
  for (const [key, values] of disallowed) {
    if (!example.settings.has(key) || !validChoices(values)) throw new CheckInputError('Disallowed-value rules require example keys and non-empty lists of unique non-blank strings.');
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
    if (!values.some(value => !disallowed.get(key)?.includes(value) && (!type || matchesType(value, type)) && (!ranges.has(key) || withinBounds(Number(value), ranges.get(key))) && (!lengths.has(key) || withinBounds([...value].length, lengths.get(key))))) {
      throw new CheckInputError('Conflicting policy rules: an allowed-value list has no value that satisfies its value, type, numeric, and length rules. Align these rules.');
    }
  }
  if (profile === 'node-production') {
    for (const [key, expected, required] of nodeProductionRules) {
      if (required && !acceptsKey(key)) {
        throw new CheckInputError(`Conflicting production policy: declare ${key} in the example when using node-production with extras error.`);
      }
      if ((types.has(key) && !matchesType(expected, types.get(key)))
        || (allowed.has(key) && !allowed.get(key).includes(expected))
        || disallowed.get(key)?.includes(expected)
        || (ranges.has(key) && !withinBounds(Number(expected), ranges.get(key)))
        || (lengths.has(key) && !withinBounds([...expected].length, lengths.get(key)))) {
        throw new CheckInputError('Conflicting production policy: a configured value rule excludes a profile-required value. Align the rules or select profile none.');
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
      const triggerLocation = overlay ? { role: roleFor(requiredBy), line: actual.get(requiredBy).lines.at(-1) } : undefined;
      findings.push({
        code, role: roleFor(target), key: target, requiredBy,
        ...(entry ? { line: entry.lines.at(-1) } : {}),
        ...(triggerLocation ? { triggerLocation } : {}),
      });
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
  for (const [key, entry] of example.settings) {
    if (optionalKeys.has(key) || actual.has(key)) continue;
    const finding = { code: 'missing', role: 'env', key };
    if (includeTemplateLocations) finding.templateLine = entry.lines[0];
    findings.push(finding);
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
    if (value.trim() && disallowed.get(key)?.includes(value)) {
      findings.push({ code: 'disallowed', role, key, line: entry.lines.at(-1) });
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
