import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('JSON object type rejects arrays and scalars without printing contents', t => {
  const run = policyFixture(t, 'FEATURES=', 'FEATURES=\'["sample-marker"]\'', { types: { FEATURES: 'json-object' } });
  const report = run('--format', 'json', '--explain', 'on');
  assert.equal(report.exitCode, 1);
  assert.doesNotMatch(report.output, /sample-marker/);
  const [finding] = JSON.parse(report.output).findings;
  assert.equal(finding.code, 'type');
  assert.equal(finding.expected, 'json-object');
  assert.match(finding.hint, /JSON object/);
  assert.equal(run('--types', 'FEATURES:json').exitCode, 0);
});

test('JSON object type accepts objects and excludes null', t => {
  for (const [actual, exitCode] of [['{}', 0], ['{"local":true}', 0], ['null', 1], ['true', 1], ['{bad}', 1]]) {
    const run = policyFixture(t, 'FEATURES=', "FEATURES='" + actual + "'", {});
    assert.equal(run('--types', 'FEATURES:json-object').exitCode, exitCode);
  }
});
