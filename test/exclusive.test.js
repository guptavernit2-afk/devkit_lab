import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { policyFixture } from './helpers/policy-fixture.js';
const example = 'TOKEN=\nPASSWORD=';
const rules = { optional: ['TOKEN', 'PASSWORD'], exclusive: [['TOKEN', 'PASSWORD']] };
test('exclusive groups allow zero or one populated alternative and report all conflicting keys', () => {
  for (const actual of ['', 'TOKEN=dummy', 'PASSWORD=dummy']) assert.equal(inspectSettings(example, actual, rules).findings.length, 0);
  assert.deepEqual(inspectSettings(example, 'TOKEN=private-token\nPASSWORD=private-password', rules).findings, [{ code: 'exclusive', role: 'env', keys: ['TOKEN', 'PASSWORD'], lines: [1, 2] }]);
  assert.deepEqual(inspectSettings(example, 'TOKEN=ok\nPASSWORD=', rules).findings.map(f => f.code), ['empty']);
  assert.equal(inspectSettings(example, 'TOKEN=ok', { ...rules, optional: ['PASSWORD'] }).findings.length, 0);
});
test('required alternative names can remain blank when unused', t => {
  const policy = { allowEmpty: ['TOKEN', 'PASSWORD'], exclusive: rules.exclusive, requireAny: rules.exclusive };
  const run = actual => policyFixture(t, example, actual, policy)('--format', 'json');
  assert.equal(run('TOKEN=dummy\nPASSWORD=').exitCode, 0);
  assert.deepEqual(JSON.parse(run('TOKEN=dummy').output).findings.map(f => f.code), ['missing']);
  assert.deepEqual(JSON.parse(run('TOKEN=\nPASSWORD=').output).findings.map(f => f.code), ['require-any']);
  assert.deepEqual(JSON.parse(run('TOKEN=dummy\nPASSWORD=dummy').output).findings.map(f => f.code), ['exclusive']);

  const production = {
    profile: 'node-production', allowEmpty: ['DEBUG'], exclusive: [['NODE_ENV', 'DEBUG']],
  };
  const check = policyFixture(t, 'NODE_ENV=\nDEBUG=', 'NODE_ENV=production', production);
  assert.throws(check, error => error.exitCode === 2 && /nonblank/.test(error.message));
  assert.equal(check('--optional', 'DEBUG').exitCode, 0);
});

test('exclusive config rejects impossible required groups, bad shapes and repeated groups', t => {
  for (const exclusive of [{}, [['TOKEN']], [['TOKEN', 'TOKEN']], [['TOKEN', 'TYPO']], [['TOKEN', 'PASSWORD'], ['PASSWORD', 'TOKEN']]]) {
    assert.throws(() => policyFixture(t, example, '', { optional: rules.optional, exclusive })(), e => e.exitCode === 2);
  }
  assert.throws(() => inspectSettings(example, '', { exclusive: rules.exclusive }), e => e.exitCode === 2);
  const run = policyFixture(t, example, 'TOKEN=private-token\nPASSWORD=private-password', { optional: rules.optional, exclusive: rules.exclusive });
  assert.equal(JSON.parse(run('--format', 'json').output).findings[0].code, 'exclusive');
  assert.match(run('--explain', 'on').output, /at most one/);
  assert.doesNotMatch(run().output, /private-token|private-password/);
});
