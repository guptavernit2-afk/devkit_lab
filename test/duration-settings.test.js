import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('duration settings require explicit units and safe millisecond values', t => {
  const run = value => policyFixture(t, 'TIMEOUT=', "TIMEOUT='" + value + "'", { types: { TIMEOUT: 'duration' } });
  for (const value of ['0s', '1500ms', '30s', '2m', '1h', '1d', '9007199254740991ms', '9007199254740s']) {
    assert.equal(run(value)().exitCode, 0, value);
  }
  for (const value of ['1', '-1s', '+1m', '01s', '1.5m', '1 s', '1MS', '1w', ' 1s', '9007199254740992ms', '9007199254741s']) {
    const result = run(value)('--format', 'json', '--explain', 'on');
    assert.equal(result.exitCode, 1, value);
    const [finding] = JSON.parse(result.output).findings;
    assert.equal(finding.expected, 'duration');
    assert.match(finding.hint, /whole number followed by ms/);
  }
  assert.equal(run('2s')('--types', 'TIMEOUT:duration').exitCode, 0);
});
