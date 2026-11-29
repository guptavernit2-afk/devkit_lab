import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('JSON array settings accept lists and reject other valid JSON values', t => {
  const run = value => policyFixture(t, 'ORIGINS=', "ORIGINS='" + value + "'", { types: { ORIGINS: 'json-array' } });
  for (const array of ['[]', '["https://app.example.test"]', '[1, {"local": true}, null]']) {
    assert.equal(run(array)().exitCode, 0);
  }
  for (const value of ['null', '{}', '42', '"dummy-private"', '[broken]']) {
    const report = run(value)('--format', 'json', '--explain', 'on');
    assert.equal(report.exitCode, 1);
    assert.equal(JSON.parse(report.output).findings[0].expected, 'json-array');
    assert.match(report.output, /JSON array/);
    assert.doesNotMatch(report.output, /dummy-private|broken/);
  }
  assert.equal(run('{}')('--types', 'ORIGINS:json').exitCode, 0);
  assert.equal(run('[]')('--types', 'ORIGINS:json-array').exitCode, 0);
});
