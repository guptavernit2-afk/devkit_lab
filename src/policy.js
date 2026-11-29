import { readFileSync } from 'node:fs';
import { settingTypes } from './types.js';
import { validChoices } from './allowed.js';
import { validBounds } from './bounds.js';
import { validDependencyTargets, validExtraPrefixes, validKeyGroups, validKeyList } from './relationships.js';

const name = /^[A-Za-z_][A-Za-z0-9_]*$/;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

const ruleMap = valid => value => object(value)
  && Object.entries(value).every(([key, rule]) => name.test(key) && valid(rule, key));

const fields = new Map([
  ['$schema', value => typeof value === 'string' && value.trim() !== ''],
  ['schemaVersion', value => value === 1],
  ['extraPrefixes', validExtraPrefixes],
  ['allowEmpty', value => validKeyList(value, 0)],
  ['exclusive', validKeyGroups],
  ['requireAny', validKeyGroups],
  ['dependsOn', ruleMap((keys, key) => validDependencyTargets(key, keys))],
  ['requiresWhenTrue', ruleMap((keys, key) => validDependencyTargets(key, keys))],
  ['lengths', ruleMap(rule => validBounds(rule, true))],
  ['ranges', ruleMap(rule => validBounds(rule))],
  ['allowed', ruleMap(validChoices)],
  ['disallowed', ruleMap(validChoices)],
  ['optional', value => validKeyList(value, 0)],
  ['types', ruleMap(type => settingTypes.includes(type))],
  ['references', value => ['check', 'ignore'].includes(value)],
  ['extras', value => ['allow', 'error'].includes(value)],
  ['profile', value => ['none', 'node-production'].includes(value)],
]);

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
  let invalidField;
  try {
    const bytes = readFileSync(path);
    stage = 'encoding';
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    stage = 'json';
    const policy = JSON.parse(text);
    stage = 'duplicates';
    if (hasDuplicateKeys(text)) throw new Error();
    stage = 'schema';
    if (!object(policy) || Object.keys(policy).some(key => !fields.has(key))) throw new Error();
    if (!Object.hasOwn(policy, 'schemaVersion')) {
      invalidField = 'schemaVersion';
      throw new Error();
    }
    for (const [field, value] of Object.entries(policy)) {
      if (!fields.get(field)(value)) {
        invalidField = field;
        throw new Error();
      }
    }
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
    if (policy.disallowed !== undefined) options.set('--disallowed', new Map(Object.entries(policy.disallowed)));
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
      schema: invalidField
        ? `Policy schema is invalid for field "${invalidField}". Check its shape in the checker guide.`
        : 'Policy schema is invalid. Use schemaVersion 1 and supported fields from the checker guide.',
    };
    const error = new Error(messages[stage]);
    error.exitCode = 2;
    throw error;
  }
}
