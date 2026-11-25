import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

const example = 'TOKEN=\nPASSWORD=';
const policy = { optional: ['TOKEN', 'PASSWORD'], requireAny: [['TOKEN', 'PASSWORD']] };

test('at least one non-blank alternative is required even if both keys are optional', t => {
  for (const actual of ['TOKEN=dummy', 'PASSWORD=dummy', 'TOKEN=0\nPASSWORD=false']) {
    assert.equal(policyFixture(t, example, actual, policy)().exitCode, 0);
  }
  const run = policyFixture(t, example, "TOKEN='  '", policy);
  const report = run('--format', 'json');
  assert.equal(report.exitCode, 1);
  assert.deepEqual(JSON.parse(report.output).findings, [
    { code: 'require-any', role: 'env', keys: ['TOKEN', 'PASSWORD'] },
    { code: 'empty', role: 'env', key: 'TOKEN', line: 1 },
  ]);
  assert.match(run('--explain', 'on').output, /configure at least one/);
  assert.match(run('--format', 'markdown').output, /require-any \| TOKEN, PASSWORD/);
});

test('required alternatives combine with exclusive groups and reject invalid names or repetitions', t => {
  const exact = { ...policy, exclusive: policy.requireAny };
  assert.equal(policyFixture(t, example, 'TOKEN=dummy', exact)().exitCode, 0);
  const both = policyFixture(t, example, 'TOKEN=dummy\nPASSWORD=dummy', exact)('--format', 'json');
  assert.deepEqual(JSON.parse(both.output).findings.map(f => f.code), ['exclusive']);
  for (const requireAny of [[['TOKEN', 'UNKNOWN']], [['TOKEN']], [['TOKEN', 'TOKEN']], [['TOKEN', 'PASSWORD'], ['PASSWORD', 'TOKEN']]]) {
    assert.throws(() => policyFixture(t, example, '', { ...policy, requireAny })(), error => error.exitCode === 2);
  }
});
