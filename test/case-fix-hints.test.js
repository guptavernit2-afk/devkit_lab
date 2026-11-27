import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('strict setup checks connect unambiguous case-only mismatches in all report formats', t => {
  const run = policyFixture(t, 'API_PORT=\nAPP_NAME=', 'APP_NAME=dummy-app\napi_port=12345\ninvalid-dummy-line', {});
  const regular = run('--extras', 'error', '--format', 'json');
  const explained = run('--extras', 'error', '--format', 'json', '--explain', 'on');
  assert.equal(explained.exitCode, 1);
  const findings = JSON.parse(explained.output).findings;
  assert.deepEqual(findings.map(({ hint, ...finding }) => finding), JSON.parse(regular.output).findings);
  assert.match(findings.find(f => f.code === 'missing').hint, /api_port on env line 2 differs only in capitalization.*API_PORT/);
  assert.match(findings.find(f => f.code === 'unexpected').hint, /API_PORT.*match the capitalization/);
  assert.match(findings.find(f => f.code === 'invalid').hint, /Start the name/);
  for (const format of ['json', 'text', 'markdown']) {
    const output = run('--extras', 'error', '--format', format, '--explain', 'on').output;
    assert.match(output, /differs only in capitalization/);
    assert.doesNotMatch(output, /dummy-app|12345|invalid-dummy-line/);
  }
  const allow = run('--format', 'json', '--explain', 'on');
  assert.match(JSON.parse(allow.output).findings.find(f => f.code === 'missing').hint, /^Add this key/);
});

test('ambiguous case groups and other misspellings keep their ordinary hints', t => {
  for (const [example, actual] of [
    ['API_PORT=', 'Api_Port=dummy\napi_port=dummy'],
    ['API_PORT=\nApi_Port=', 'api_port=dummy'],
    ['API_PORT=', 'API_PROT=dummy'],
  ]) {
    const run = policyFixture(t, example, actual, {});
    const output = run('--extras', 'error', '--format', 'json', '--explain', 'on').output;
    for (const finding of JSON.parse(output).findings) {
      assert.match(finding.hint, /^(Add this key|Correct a misspelled name)/);
    }
  }
});
