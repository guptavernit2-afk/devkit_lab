import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('GitHub output emits one safe annotation per finding and preserves the exit status', t => {
  const run = policyFixture(t, 'PORT=\nTOKEN=', 'PORT=invalid-dummy\nbad-private-line', { types: { PORT: 'port' } });
  const annotations = run('--format', 'github', '--explain', 'on');
  assert.equal(annotations.exitCode, 1);
  assert.deepEqual(annotations.output.split('\n').map(line => line.split('::').at(-1).split(' ').at(0)),
    ['INVALID', 'MISSING', 'TYPE']);
  assert.equal(annotations.output.split('\n').filter(line => line.startsWith('::error title=devkit-lab setup check::')).length, 3);
  assert.match(annotations.output, /TYPE env: PORT \(line 1\).*Fix:.*65535/);
  assert.doesNotMatch(annotations.output, /invalid-dummy|bad-private-line/);
  const plain = run('--format', 'github');
  assert.doesNotMatch(plain.output, /Fix:/);

  const passed = policyFixture(t, 'PORT=', 'PORT=8080', {})('--format', 'github');
  assert.equal(passed.exitCode, 0);
  assert.equal(passed.output, 'devkit-lab setup check passed.');
});
