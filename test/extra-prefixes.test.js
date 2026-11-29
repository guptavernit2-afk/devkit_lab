import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('strict extra checks exempt only matching prefixes and still check syntax and emptiness', t => {
  const policy = { extras: 'error', extraPrefixes: ['PLATFORM_'] };
  const run = policyFixture(t, 'PORT=', 'PORT=3000\nPLATFORM_ROUTE=dummy\nPLATFORM_ROUTE=\nplatform_zone=dummy\nPLATFORM_=dummy\nPROT=3000', policy);
  const result = run('--format', 'json');
  assert.deepEqual(JSON.parse(result.output).findings.map(f => [f.code, f.key]), [
    ['duplicate', 'PLATFORM_ROUTE'], ['empty', 'PLATFORM_ROUTE'], ['unexpected', 'platform_zone'],
    ['unexpected', 'PLATFORM_'], ['unexpected', 'PROT'],
  ]);
  assert.deepEqual(JSON.parse(run('--format', 'json', '--extras', 'allow').output).findings.map(f => f.code), ['duplicate', 'empty']);
  for (const extraPrefixes of [['PLATFORM'], ['_'], ['9_'], ['A_', 'A_'], ['A-*'], 'PLATFORM_']) {
    assert.throws(policyFixture(t, 'PORT=', 'PORT=3000', { ...policy, extraPrefixes }), e => e.exitCode === 2);
  }
  const production = policyFixture(t, 'PORT=', 'PORT=3000\nNODE_ENV=production',
    { profile: 'node-production', extras: 'error', extraPrefixes: ['NODE_'] });
  assert.equal(production().exitCode, 0);
});
