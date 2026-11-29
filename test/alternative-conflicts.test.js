import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';

const template = 'MAIN=\nBACKUP_A=\nBACKUP_B=';
const rules = { optional: ['BACKUP_A', 'BACKUP_B'], exclusive: [['MAIN', 'BACKUP_A'], ['MAIN', 'BACKUP_B']], requireAny: [['BACKUP_A', 'BACKUP_B']] };

test('template and full validation reject alternatives blocked by mandatory settings', () => {
  for (const options of [rules, { ...rules, templateOnly: true }]) {
    assert.throws(() => inspectSettings(template, 'MAIN=dummy', options),
      e => e.exitCode === 2 && /block every member/.test(e.message));
  }
  for (const options of [{ ...rules, allowEmpty: ['MAIN'] }, { ...rules, optional: ['MAIN', ...rules.optional] }]) {
    assert.deepEqual(inspectSettings(template, 'MAIN=\nBACKUP_A=dummy', { ...options, allowEmpty: ['MAIN'] }).findings, []);
  }
  assert.deepEqual(inspectSettings(template, 'MAIN=dummy\nBACKUP_B=dummy', { ...rules, exclusive: [['MAIN', 'BACKUP_A']] }).findings, []);
  const production = { ...rules, profile: 'node-production', optional: ['NODE_ENV', ...rules.optional], exclusive: [['NODE_ENV', 'BACKUP_A'], ['NODE_ENV', 'BACKUP_B']] };
  assert.throws(() => inspectSettings(template.replace('MAIN', 'NODE_ENV'), '', production), e => e.exitCode === 2);
});
