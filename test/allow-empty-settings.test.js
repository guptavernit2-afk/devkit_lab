import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

const findings = run => JSON.parse(run('--format', 'json').output).findings;

test('explicit blank permission preserves presence, nonblank validation, and duplicate checks', t => {
  const example = 'CORS_ALLOWED_ORIGINS=\nCAPACITY=';
  const policy = { allowEmpty: ['CORS_ALLOWED_ORIGINS', 'CAPACITY'], types: { CAPACITY: 'integer' } };
  const run = (actual, extra = {}) => policyFixture(t, example, actual, { ...policy, ...extra });
  const clean = run("CORS_ALLOWED_ORIGINS='  '\nCAPACITY=");
  assert.deepEqual(findings(clean), []);
  assert.match(clean().output, /required setting\(s\) present and valid under the policy/);
  assert.deepEqual(findings(run('CAPACITY=')).map(f => f.code), ['missing']);
  assert.deepEqual(findings(run('CAPACITY=', { optional: ['CORS_ALLOWED_ORIGINS'] })), []);
  assert.deepEqual(findings(run('CORS_ALLOWED_ORIGINS=\nCAPACITY=invalid')).map(f => f.code), ['type']);
  assert.deepEqual(findings(run('CORS_ALLOWED_ORIGINS=\nCORS_ALLOWED_ORIGINS=\nCAPACITY=')).map(f => f.code), ['duplicate']);
  for (const allowEmpty of ['CAPACITY', ['CAPACITY', 'CAPACITY'], ['UNKNOWN']]) {
    assert.throws(run('CORS_ALLOWED_ORIGINS=\nCAPACITY=', { allowEmpty }), e => e.exitCode === 2);
  }
});

test('a permitted blank still fails when another rule needs a nonblank value', t => {
  const example = 'HOST=\nURL=\nSEND_EMAIL=';
  const actual = 'HOST=\nURL=${HOST}\nSEND_EMAIL=true';
  const policy = {
    allowEmpty: ['HOST'],
    types: { SEND_EMAIL: 'boolean' },
    references: 'check',
    dependsOn: { URL: ['HOST'] },
    requiresWhenTrue: { SEND_EMAIL: ['HOST'] },
    requireAny: [['HOST', 'URL']],
  };
  const run = policyFixture(t, example, actual, policy);
  assert.deepEqual(findings(run), [
    { code: 'dependency', role: 'env', key: 'HOST', requiredBy: 'URL', line: 1 },
    { code: 'boolean-dependency', role: 'env', key: 'HOST', requiredBy: 'SEND_EMAIL', line: 1 },
    { code: 'unresolved', role: 'env', key: 'URL', line: 2 },
  ]);
  assert.match(run().output, /DEPENDENCY env: HOST \(line 1\)/);
  const production = policyFixture(t, 'NODE_ENV=', 'NODE_ENV=', {
    allowEmpty: ['NODE_ENV'], profile: 'node-production',
  });
  assert.deepEqual(findings(production).map(f => f.code), ['profile']);
});
