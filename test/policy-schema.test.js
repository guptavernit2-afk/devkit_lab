import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { settingTypes } from '../src/types.js';
import { policyFixture } from './helpers/policy-fixture.js';

test('policy schema metadata is optional and never loaded by the checker', t => {
  const run = $schema => policyFixture(t, 'PORT=', 'PORT=3000', { $schema, types: { PORT: 'port' } });
  assert.equal(run('./does-not-exist.json')().exitCode, 0);
  assert.equal(run('https://schema.invalid/policy.json')().exitCode, 0);
  for (const bad of [null, [], 5, ' ']) assert.throws(run(bad), e => e.exitCode === 2);
});

test('the schema offers the same setting types as the checker', () => {
  const schema = JSON.parse(readFileSync(new URL('../docs/policy.schema.json', import.meta.url), 'utf8'));
  assert.deepEqual(schema.properties.types.additionalProperties.enum, settingTypes);
});
