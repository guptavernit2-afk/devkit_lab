import test from 'node:test';
import assert from 'node:assert/strict';
import { startUi, uiCommand } from '../src/ui.js';
import { checkBrowserInput } from '../src/browser-check.js';

test('the installed UI serves only static browser assets on loopback', async t => {
  const { server, url } = await startUi();
  t.after(() => new Promise(resolve => server.close(resolve)));
  assert.equal(server.address().address, '127.0.0.1');
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.match(await page.text(), /Project setup checker/);
  for (const path of ['/app.js', '/style.css', '/core/browser-check.js', '/core/settings.js']) {
    assert.equal((await fetch(url + path)).status, 200);
  }
  assert.equal((await fetch(url + '/package.json')).status, 404);
  const post = await fetch(url + '/check', { method: 'POST' });
  assert.equal(post.status, 404);
  assert.match(await uiCommand(['--help']), /Usage: devkit ui/);
});

test('browser checks analyze overlays and return no settings values', () => {
  const input = { example: 'API_PORT=\nHOST=', actual: 'API_PORT=3000\nHOST=dummy-value',
    overlay: 'api_port=4000\nHOST=', strict: true };
  const report = checkBrowserInput(input);
  assert.equal(report.required, 2);
  assert.equal(report.findings.length, 2);
  const blank = report.findings.find(finding => finding.code === 'empty');
  assert.deepEqual([blank.role, blank.key, blank.line], ['overlay', 'HOST', 2]);
  const duplicate = checkBrowserInput({ example: 'X=', actual: 'X=one\nX=two' }).findings[0];
  assert.deepEqual([duplicate.code, duplicate.lines], ['duplicate', [1, 2]]);
  assert.ok(report.findings.some(finding => /EMPTY overlay: HOST/.test(finding.message)));
  assert.ok(report.findings.some(finding => /UNEXPECTED overlay: api_port/.test(finding.message)));
  assert.doesNotMatch(JSON.stringify(report), /dummy-value|3000|4000/);
  assert.deepEqual(checkBrowserInput({ example: 'A=', actual: 'A=ready' }), { required: 1, findings: [] });
  assert.throws(() => checkBrowserInput({ example: 'A=' }), /Select a template and an actual/);
});
