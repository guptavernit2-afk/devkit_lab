import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownReport } from '../src/markdown-report.js';
import { policyFixture } from './helpers/policy-fixture.js';
test('Markdown reports retain status and findings without values or paths', t => {
  const run = policyFixture(t, 'API_URL=\nMISSING=', 'API_URL=private-invalid', { types: { API_URL: 'http-url' } });
  const result = run('--format', 'markdown', '--explain', 'on');
  assert.equal(result.exitCode, run('--format', 'json').exitCode);
  assert.match(result.output, /\*\*Status:\*\* FAIL/);
  assert.match(result.output, /\| missing \| MISSING/);
  assert.match(result.output, /absolute HTTP\/HTTPS/);
  assert.doesNotMatch(result.output, /private-invalid|devkit-rule-/);
  const passed = policyFixture(t, 'A=', 'A=ok', {})('--format', 'markdown');
  assert.equal(passed.exitCode, 0);
  assert.match(passed.output, /No findings/);
});
test('Markdown supports grouped and dependency findings and escapes table content', () => {
  const report = markdownReport({ required: 0, findings: [
    { code: 'exclusive', role: 'env', keys: ['A', 'B'], lines: [1, 2] },
    { code: 'dependency', role: 'env', key: 'C', requiredBy: 'A' },
    { code: 'invalid', role: 'env', line: 3, hint: '<tag>|[link](target)\nnext' },
  ] });
  assert.match(report, /A, B \| env \| 1, 2/);
  assert.match(report, /C \(required by A\)/);
  assert.ok(report.includes('&lt;tag&gt;\\|\\[link\\](target) next'));
  assert.equal(report.split('\n').filter(line => line.startsWith('|')).length, 5);
});
