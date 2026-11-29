import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('reference hints separate missing and blank targets without identifying them', t => {
  const example = 'COMBINED=';
  const prefix = ['COMBINED=prefix-', '{ABSENT_TARGET}'].join('$');
  const alsoBlank = ['-', '{BLANK_TARGET}'].join('$');
  for (const [actual, expectedHint] of [
    [prefix, /Declare the missing/],
    [['COMBINED=', '{BLANK_TARGET}\nBLANK_TARGET='].join('$'), /Fill in the referenced settings/],
    [prefix + alsoBlank + '\nBLANK_TARGET=', /Add missing.*blank ones/],
  ]) {
    const run = policyFixture(t, example, actual, { references: 'check' });
    const output = run('--format', 'json', '--explain', 'on').output;
    const { hint, ...finding } = JSON.parse(output).findings.find(f => f.code === 'unresolved');
    assert.deepEqual(finding, { code: 'unresolved', role: 'env', key: 'COMBINED', line: 1 });
    assert.match(hint, expectedHint);
    assert.doesNotMatch(hint, /ABSENT_TARGET|BLANK_TARGET|prefix-/);
    assert.ok(!Object.hasOwn(JSON.parse(run('--format', 'json').output).findings[0], 'hint'));
  }
});
