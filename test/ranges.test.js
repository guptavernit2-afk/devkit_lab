import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { validBounds } from '../src/bounds.js';
const rules = { types: new Map([['WORKERS', 'integer']]), ranges: new Map([['WORKERS', { min: 1, max: 8 }]]) };
test('worker bounds accept endpoints and distinguish range, type and empty failures', () => {
  for (const value of ['1', '8']) assert.equal(inspectSettings('WORKERS=', `WORKERS=${value}`, rules).findings.length, 0);
  for (const [value, code] of [['0', 'range'], ['9', 'range'], ['1.5', 'type'], ['', 'empty']]) assert.deepEqual(inspectSettings('WORKERS=', `WORKERS=${value}`, rules).findings.map(f => f.code), [code]);
  assert.equal(inspectSettings('WORKERS=', '', { ...rules, optional: ['WORKERS'] }).findings.length, 0);
});
test('invalid or impossible range policies fail before checking values', () => {
  for (const rule of [{}, [], null, { min: 2, max: 1 }, { min: 1.5 }, { max: Infinity }, { typo: 1 }]) assert.equal(validBounds(rule), false);
  assert.throws(() => inspectSettings('WORKERS=', '', { ...rules, types: new Map() }), e => e.exitCode === 2);
  assert.throws(() => inspectSettings('WORKERS=', '', { ...rules, allowed: new Map([['WORKERS', ['0']]]) }), e => e.exitCode === 2);
  assert.throws(() => inspectSettings('WORKERS=', '', { types: new Map([['WORKERS', 'port']]), ranges: new Map([['WORKERS', { max: 0 }]]) }), e => e.exitCode === 2);
});

import { policyFixture } from './helpers/policy-fixture.js';
test('range config loading validates shapes and renders safe JSON/text guidance', t => {
  const run = policyFixture(t, 'WORKERS=', 'WORKERS=99', { types: { WORKERS: 'integer' }, ranges: { WORKERS: { min: 1, max: 8 } } });
  const report = JSON.parse(run('--format', 'json', '--explain', 'on').output);
  assert.equal(report.findings[0].code, 'range');
  assert.match(run('--explain', 'on').output, /RANGE env: WORKERS/);
  assert.doesNotMatch(run().output, /99/);
  for (const ranges of [[], { WORKERS: {} }, { WORKERS: { min: 'private' } }, { 'BAD-NAME': { min: 1 } }]) {
    assert.throws(() => policyFixture(t, 'WORKERS=', 'WORKERS=1', { ranges })(), e => e.exitCode === 2 && !e.message.includes('private'));
  }
});
