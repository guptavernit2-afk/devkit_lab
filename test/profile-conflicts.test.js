import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { policyFixture } from './helpers/policy-fixture.js';
const example = 'NODE_ENV=\nDEBUG=\nOTHER=';
test('production profile rejects rules that exclude its fixed values', () => {
  for (const policy of [
    { types: new Map([['NODE_ENV', 'boolean']]) },
    { allowed: new Map([['NODE_ENV', ['private-mode']]]) },
    { allowed: new Map([['DEBUG', ['true']]]) },
    { lengths: new Map([['NODE_ENV', { max: 2 }]]) },
    { lengths: new Map([['DEBUG', { min: 6 }]]) },
  ]) assert.throws(() => inspectSettings(example, '', { optional: ['NODE_ENV', 'DEBUG', 'OTHER'], profile: 'node-production', ...policy }), e => e.exitCode === 2 && /Conflicting production/.test(e.message) && !e.message.includes('private-mode'));
  assert.throws(() => inspectSettings(example, '', { optional: ['NODE_ENV', 'DEBUG'], profile: 'node-production', exclusive: [['NODE_ENV', 'OTHER']] }), e => e.exitCode === 2);
});
test('strict extra-key rules must allow mandatory production profile settings', t => {
  const profile = { profile: 'node-production', extras: 'error' };
  const run = policyFixture(t, 'APP_NAME=', 'APP_NAME=fixture\nNODE_ENV=production', profile);
  assert.throws(() => run('--format', 'json'), error => error.exitCode === 2 && /declare NODE_ENV/.test(error.message));
  assert.equal(run('--extras', 'allow').exitCode, 0);
  assert.equal(run('--profile', 'none', '--extras', 'allow').exitCode, 0);

  assert.throws(() => inspectSettings('APP_NAME=', undefined,
    { profile: 'node-production', extras: true, templateOnly: true }), error => error.exitCode === 2);
  const valid = policyFixture(t, 'NODE_ENV=\nAPP_NAME=', 'NODE_ENV=production\nAPP_NAME=fixture', profile);
  assert.equal(valid().exitCode, 0);
});

test('compatible production policies pass, and profile none can disable the fixed-value constraint', t => {
  const policy = { optional: ['DEBUG', 'OTHER'], profile: 'node-production', types: { DEBUG: 'boolean' }, allowed: { NODE_ENV: ['production', 'development'] }, lengths: { NODE_ENV: { min: 10, max: 11 } } };
  assert.equal(policyFixture(t, example, 'NODE_ENV=production', policy)().exitCode, 0);
  const run = policyFixture(t, example, 'NODE_ENV=development', { ...policy, allowed: { NODE_ENV: ['development'] } });
  assert.throws(run, e => e.exitCode === 2);
  assert.equal(run('--profile', 'none').exitCode, 0);
});
