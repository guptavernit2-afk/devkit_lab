import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSettings, inspectSettings } from '../src/check.js';

test('large duplicate sets retain every declaration line and the final value', () => {
  const count = 15000;
  const source = Array.from({ length: count }, (_, i) => `A=dummy-${i}`).join('\n');
  const parsed = parseSettings(source);
  assert.deepEqual(parsed.invalidLines, []);
  assert.equal(parsed.settings.size, 1);
  assert.equal(parsed.settings.get('A').value, `dummy-${count - 1}`);
  assert.deepEqual(parsed.settings.get('A').lines, Array.from({ length: count }, (_, i) => i + 1));
  const report = inspectSettings('A=', source);
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'duplicate');
  assert.equal(report.findings[0].lines.length, count);
  assert.doesNotMatch(JSON.stringify(report), /dummy-/);
});

test('duplicate tracking preserves multiline opening lines and final reference metadata', () => {
  const source = 'A="first\nsecond"\nB=ok\nA=${MISSING}\nA=final';
  const parsed = parseSettings(source);
  assert.deepEqual(parsed.settings.get('A').lines, [1, 4, 5]);
  assert.deepEqual(parsed.settings.get('B').lines, [3]);
  assert.deepEqual(parsed.settings.get('A').references, []);
  assert.deepEqual(inspectSettings('A=\nB=', source, { references: true }).findings.map(f => f.code), ['duplicate']);
  assert.deepEqual(parseSettings('A=separate').settings.get('A').lines, [1]);
});
