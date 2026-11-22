import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { policyFixture } from './helpers/policy-fixture.js';
const example = 'HOST=\nUSER=';
const rules = { optional: ['HOST', 'USER'], dependsOn: new Map([['HOST', ['USER']]]) };
test('configured optional integrations require companions without value interpretation', () => {
  assert.equal(inspectSettings(example, '', rules).findings.length, 0);
  for (const value of ['mail.example.test', 'false', '0']) assert.deepEqual(inspectSettings(example, `HOST=${value}`, rules).findings, [{ code: 'dependency', role: 'env', key: 'USER', requiredBy: 'HOST' }]);
  assert.equal(inspectSettings(example, 'HOST=ok\nUSER=dummy', rules).findings.length, 0);
  assert.deepEqual(inspectSettings(example, 'HOST=ok\nUSER=', rules).findings.map(f => f.code), ['empty']);
  assert.deepEqual(inspectSettings(example, 'HOST=', rules).findings.map(f => f.code), ['empty']);
  assert.deepEqual(inspectSettings(example, 'HOST=ok', { ...rules, optional: [] }).findings.map(f => f.code), ['missing']);
});
test('dependency config validates names and provides safe text/JSON findings', t => {
  for (const dependsOn of [[], { HOST: [] }, { HOST: ['HOST'] }, { HOST: ['USER', 'USER'] }, { HOST: ['TYPO'] }, { TYPO: ['USER'] }]) assert.throws(() => policyFixture(t, example, '', { optional: ['HOST', 'USER'], dependsOn })(), e => e.exitCode === 2);
  const run = policyFixture(t, example, 'HOST=private-host', { optional: ['HOST', 'USER'], dependsOn: { HOST: ['USER'] } });
  assert.equal(JSON.parse(run('--format', 'json').output).findings[0].requiredBy, 'HOST');
  assert.match(run('--explain', 'on').output, /companion setting/);
  assert.doesNotMatch(run().output, /private-host/);
});
test('mutual dependency declarations are satisfiable and do not recurse', () => {
  const dependsOn = new Map([['HOST', ['USER']], ['USER', ['HOST']]]);
  assert.equal(inspectSettings(example, 'HOST=ok\nUSER=ok', { ...rules, dependsOn }).findings.length, 0);
});
