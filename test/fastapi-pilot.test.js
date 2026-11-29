import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { checkCommand } from '../src/check.js';
import { policyFixture } from './helpers/policy-fixture.js';

test('the FastAPI pilot catches default deployment secrets and accepts replaced values', () => {
  const root = fileURLToPath(new URL('../examples/pilots/fastapi/', import.meta.url));
  const args = ['--root', root, '--config', 'policy.json', '--format', 'json', '--explain', 'on'];
  const failed = checkCommand([...args, '--env', 'placeholder.env']);
  assert.equal(failed.exitCode, 1);
  assert.deepEqual(JSON.parse(failed.output).findings.map(({ code, key }) => [code, key]),
    [['disallowed', 'SECRET_KEY'], ['disallowed', 'FIRST_SUPERUSER_PASSWORD']]);
  assert.doesNotMatch(failed.output, /changethis/);
  assert.equal(checkCommand([...args, '--env', 'replaced.env']).exitCode, 0);
});

test('allowlists and profiles cannot require blocked values', t => {
  const run = policyFixture(t, 'MODE=', 'MODE=dummy', { allowed: { MODE: ['dummy'] }, disallowed: { MODE: ['dummy'] } });
  assert.throws(run, error => error.exitCode === 2 && !error.message.includes('dummy'));
  const production = policyFixture(t, 'NODE_ENV=', 'NODE_ENV=production',
    { profile: 'node-production', disallowed: { NODE_ENV: ['production'] } });
  assert.throws(production, error => error.exitCode === 2);
});
