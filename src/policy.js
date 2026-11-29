import { readFileSync } from 'node:fs';
import { settingTypes } from './types.js';
import { validChoices } from './allowed.js';
import { validBounds } from './bounds.js';
import { validDependencyTargets, validExtraPrefixes, validKeyGroups, validKeyList } from './relationships.js';

const name = /^[A-Za-z_][A-Za-z0-9_]*$/;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Run after JSON.parse, so a string followed by a colon is always an object key.
function hasDuplicateKeys(source) {
  const tokens = /("(?:[^"\\]|\\.)*")([ \t\r\n]*:)?|[{}]/g;
  const objects = [];
  for (const [token, quoted, colon] of source.matchAll(tokens)) {
    if (token === '{') objects.push(new Set());
    else if (token === '}') objects.pop();
    else if (colon) {
      const keys = objects.at(-1);
      const key = JSON.parse(quoted);
      if (keys.has(key)) return true;
      keys.add(key);
    }
  }
  return false;
}

// Only policy rules belong here: paths and file contents stay outside the config.
export function loadPolicy(path) {
  let stage = 'read';
  try {
    const bytes = readFileSync(path);
    stage = 'encoding';
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    stage = 'json';
    const policy = JSON.parse(text);
    stage = 'duplicates';
    if (hasDuplicateKeys(text)) throw new Error();
    stage = 'schema';
    if (!object(policy) || policy.schemaVersion !== 1 || Object.keys(policy).some(key => !['$schema', 'schemaVersion', 'optional', 'types', 'references', 'extras', 'profile', 'allowed', 'ranges', 'lengths', 'dependsOn', 'exclusive', 'requireAny', 'requiresWhenTrue', 'allowEmpty', 'extraPrefixes'].includes(key))) throw new Error();
    if (policy.$schema !== undefined && (typeof policy.$schema !== 'string' || !policy.$schema.trim())) throw new Error();
    if (policy.extraPrefixes !== undefined && !validExtraPrefixes(policy.extraPrefixes)) throw new Error();
    if (policy.allowEmpty !== undefined && !validKeyList(policy.allowEmpty, 0)) throw new Error();
    if (policy.exclusive !== undefined && !validKeyGroups(policy.exclusive)) throw new Error();
    if (policy.requireAny !== undefined && !validKeyGroups(policy.requireAny)) throw new Error();
    for (const rules of [policy.dependsOn, policy.requiresWhenTrue]) {
      if (rules !== undefined && (!object(rules) || Object.entries(rules).some(([key, keys]) => !validDependencyTargets(key, keys)))) throw new Error();
    }
    if (policy.lengths !== undefined && (!object(policy.lengths) || Object.entries(policy.lengths).some(([key, rule]) => !name.test(key) || !validBounds(rule, true)))) throw new Error();
    if (policy.ranges !== undefined && (!object(policy.ranges) || Object.entries(policy.ranges).some(([key, rule]) => !name.test(key) || !validBounds(rule)))) throw new Error();
    if (policy.allowed !== undefined && (!object(policy.allowed) || Object.entries(policy.allowed).some(([key, values]) => !name.test(key) || !validChoices(values)))) throw new Error();
    if (policy.optional !== undefined && (!Array.isArray(policy.optional) || policy.optional.some(key => typeof key !== 'string' || !name.test(key)) || new Set(policy.optional).size !== policy.optional.length)) throw new Error();
    if (policy.types !== undefined && (!object(policy.types) || Object.entries(policy.types).some(([key, type]) => !name.test(key) || !settingTypes.includes(type)))) throw new Error();
    if (policy.references !== undefined && !['check', 'ignore'].includes(policy.references)) throw new Error();
    if (policy.extras !== undefined && !['allow', 'error'].includes(policy.extras)) throw new Error();
    if (policy.profile !== undefined && !['none', 'node-production'].includes(policy.profile)) throw new Error();
    const options = new Map();
    if (policy.extraPrefixes !== undefined) options.set('--extraPrefixes', policy.extraPrefixes);
    if (policy.allowEmpty !== undefined) options.set('--allowEmpty', policy.allowEmpty);
    if (policy.requireAny !== undefined) options.set('--requireAny', policy.requireAny);
    if (policy.exclusive !== undefined) options.set('--exclusive', policy.exclusive);
    if (policy.dependsOn !== undefined) options.set('--dependsOn', new Map(Object.entries(policy.dependsOn)));
    if (policy.requiresWhenTrue !== undefined) options.set('--requiresWhenTrue', new Map(Object.entries(policy.requiresWhenTrue)));
    if (policy.lengths !== undefined) options.set('--lengths', new Map(Object.entries(policy.lengths)));
    if (policy.ranges !== undefined) options.set('--ranges', new Map(Object.entries(policy.ranges)));
    if (policy.allowed !== undefined) options.set('--allowed', new Map(Object.entries(policy.allowed)));
    if (policy.optional !== undefined) options.set('--optional', policy.optional.join(','));
    if (policy.types !== undefined) options.set('--types', Object.entries(policy.types).map(([key, type]) => `${key}:${type}`).join(','));
    for (const key of ['references', 'extras', 'profile']) if (policy[key] !== undefined) options.set(`--${key}`, policy[key]);
    return options;
  } catch {
    const messages = {
      read: 'Cannot read policy file. Check the path and permissions.',
      encoding: 'Policy file must use valid UTF-8 encoding.',
      json: 'Policy file must contain valid JSON. Check commas, quotes, and brackets.',
      duplicates: 'Policy file contains duplicate JSON keys. Keep one occurrence of each key per object.',
      schema: 'Policy schema is invalid. Use schemaVersion 1, supported rule fields, and valid rule shapes from the checker guide.',
    };
    const error = new Error(messages[stage]);
    error.exitCode = 2;
    throw error;
  }
}
