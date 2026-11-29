import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';
import { junitReport } from '../src/junit-report.js';

test('JUnit output has stable pass and failure cases without paths or values', t => {
  const run = policyFixture(t, 'PORT=\nMODE=', 'PORT=dummy-private-port\ninvalid-dummy-line', { types: { PORT: 'port' } });
  const fail = run('--format', 'junit', '--explain', 'on');
  assert.equal(fail.exitCode, 1);
  assert.match(fail.output, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<testsuites>/);
  assert.match(fail.output, /tests="1" failures="1"/);
  assert.match(fail.output, /<testcase classname="devkit-lab" name="Project setup check">/);
  assert.match(fail.output, /<failure message="3 setup finding\(s\)">/);
  for (const text of ['INVALID env', 'MISSING env: MODE', 'TYPE env: PORT', 'Fix:']) assert.ok(fail.output.includes(text));
  assert.doesNotMatch(fail.output, /dummy-private-port|invalid-dummy-line|devkit-rule-/);

  const pass = policyFixture(t, 'PORT=', 'PORT=3000', {})('--format', 'junit');
  assert.equal(pass.exitCode, 0);
  assert.match(pass.output, /tests="1" failures="0"/);
  assert.match(pass.output, /name="Project setup check"\/>/);
  assert.doesNotMatch(pass.output, /<failure/);
});

test('JUnit uses a distinct template name and escapes XML text', () => {
  const report = junitReport([{ code: 'missing', role: 'env', key: 'PORT', hint: 'Use <value> & keep it literal.' }], true);
  assert.match(report, /name="Settings template check"/);
  assert.match(report, /&lt;value&gt; &amp; keep it literal/);
});
