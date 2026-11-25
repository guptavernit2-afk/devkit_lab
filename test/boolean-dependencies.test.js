import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

const example = 'EMAIL_ENABLED=\nSMTP_HOST=';
const policy = {
  optional: ['EMAIL_ENABLED', 'SMTP_HOST'],
  types: { EMAIL_ENABLED: 'boolean' },
  requiresWhenTrue: { EMAIL_ENABLED: ['SMTP_HOST'] },
};
const findings = run => JSON.parse(run('--format', 'json').output).findings;

test('only a valid true flag requires the optional companion', t => {
  const run = actual => policyFixture(t, example, actual, policy);
  for (const actual of ['', 'EMAIL_ENABLED=false', 'EMAIL_ENABLED=true\nSMTP_HOST=mail.test']) {
    assert.equal(run(actual)().exitCode, 0);
  }
  assert.deepEqual(findings(run("EMAIL_ENABLED='true'")), [
    { code: 'boolean-dependency', role: 'env', key: 'SMTP_HOST', requiredBy: 'EMAIL_ENABLED' },
  ]);
  assert.deepEqual(findings(run('EMAIL_ENABLED=TRUE')).map(f => f.code), ['type']);
  assert.deepEqual(findings(run('EMAIL_ENABLED=true\nSMTP_HOST=')).map(f => f.code), ['empty']);
  assert.match(run('EMAIL_ENABLED=true')('--explain', 'on').output, /required when EMAIL_ENABLED is true/);
});

test('conditional rules compose with ordinary requirements and type overrides', t => {
  const run = policyFixture(t, example, 'EMAIL_ENABLED=true', { ...policy, dependsOn: policy.requiresWhenTrue });
  assert.deepEqual(findings(run).map(f => f.code), ['dependency']);
  assert.deepEqual(JSON.parse(run('--optional', '-', '--format', 'json').output).findings.map(f => f.code), ['missing']);
  assert.throws(() => run('--types', '-'), e => e.exitCode === 2);
  for (const requiresWhenTrue of [{ EMAIL_ENABLED: ['EMAIL_ENABLED'] }, { EMAIL_ENABLED: ['TYPO'] }, { SMTP_HOST: ['EMAIL_ENABLED'] }]) {
    assert.throws(() => policyFixture(t, example, '', { ...policy, requiresWhenTrue })(), e => e.exitCode === 2);
  }
});
