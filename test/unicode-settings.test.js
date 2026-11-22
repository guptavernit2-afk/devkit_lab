import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSettings, inspectSettings } from '../src/check.js';

test('Unicode line/paragraph separators inside values are data, not physical dotenv lines', () => {
  for (const separator of ['\u2028', '\u2029']) {
    for (const quote of ['', "'", '"']) {
      const parsed = parseSettings(`A=${quote}left${separator}right${quote}\nB=ready`);
      assert.deepEqual(parsed.invalidLines, []);
      assert.equal(parsed.settings.get('A').value, `left${separator}right`);
      assert.deepEqual(parsed.settings.get('B').lines, [2]);
    }
    const source = `# dummy${separator}comment\nA="ok" # dummy${separator}comment\nB=ok # dummy${separator}comment`;
    assert.deepEqual(parseSettings(source).invalidLines, []);
    assert.equal(parseSettings(source).settings.get('B').value, 'ok');
  }
});

test('structured Unicode JSON and following findings retain correct line numbers', () => {
  const source = 'OPTIONS=\'{"text":"left\u2028right\u2029end"}\'\r\nEMPTY=\r\n';
  const report = inspectSettings('OPTIONS=\nEMPTY=', source, { types: new Map([['OPTIONS', 'json']]) });
  assert.deepEqual(report.findings, [{ code: 'empty', role: 'env', key: 'EMPTY', line: 2 }]);
  assert.doesNotMatch(JSON.stringify(report), /left|right|end/);
});
