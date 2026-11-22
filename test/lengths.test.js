import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { policyFixture } from './helpers/policy-fixture.js';
const rules = { lengths: new Map([['LABEL', { min: 2, max: 3 }]]) };
test('length rules count Unicode code points, decoded newlines and preserved quoted spaces', () => {
  for (const value of ['ab', 'abc', '😀x', ' x ']) assert.equal(inspectSettings('LABEL=', `LABEL='${value}'`, rules).findings.length, 0);
  for (const value of ['a', 'abcd']) assert.deepEqual(inspectSettings('LABEL=', `LABEL=${value}`, rules).findings.map(f => f.code), ['length']);
  assert.equal(inspectSettings('LABEL=', 'LABEL="a\\nb"', rules).findings.length, 0);
  assert.deepEqual(inspectSettings('LABEL=', 'LABEL=', rules).findings.map(f => f.code), ['empty']);
  assert.equal(inspectSettings('LABEL=', '', { ...rules, optional: ['LABEL'] }).findings.length, 0);
});
test('length policy rejects invalid bounds and impossible allowed lists', t => {
  for (const lengths of [[], { LABEL: {} }, { LABEL: { min: -1 } }, { LABEL: { min: 3, max: 2 } }, { TYPO: { max: 5 } }]) assert.throws(() => policyFixture(t, 'LABEL=', 'LABEL=ok', { lengths })(), e => e.exitCode === 2);
  assert.throws(() => inspectSettings('LABEL=', '', { ...rules, allowed: new Map([['LABEL', ['toolong']]]) }), e => e.exitCode === 2);
  const run = policyFixture(t, 'LABEL=', 'LABEL=private-value', { lengths: { LABEL: { max: 3 } } });
  assert.equal(JSON.parse(run('--format', 'json', '--explain', 'on').output).findings[0].code, 'length');
  assert.match(run('--explain', 'on').output, /Unicode code points/);
  assert.doesNotMatch(run().output, /private-value/);
});
