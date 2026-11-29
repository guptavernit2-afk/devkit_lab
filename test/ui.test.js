import test from 'node:test';
import assert from 'node:assert/strict';
import { startUi, uiCommand } from '../src/ui.js';

test('local UI serves assets and a value-free overlay report', async t => {
  const { server, url } = await startUi();
  t.after(() => new Promise(resolve => server.close(resolve)));
  assert.equal(server.address().address, '127.0.0.1');
  const get = await fetch(url);
  assert.equal(get.status, 200);
  assert.match(get.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await get.text(), /Project setup checker/);
  assert.equal((await fetch(url + '/app.js')).status, 200);
  assert.equal((await fetch(url + '/style.css')).status, 200);
  assert.equal((await fetch(url + '/package.json')).status, 404);

  const input = { example: 'API_PORT=\nHOST=', actual: 'API_PORT=3000\nHOST=dummy-value',
    overlay: 'api_port=4000\nHOST=', strict: true };
  const check = (origin, body) => fetch(url + '/check', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await check('https://different.example.test', input)).status, 403);
  assert.equal((await check(url, { example: 'A=' })).status, 400);
  const result = await check(url, input);
  assert.equal(result.status, 200);
  const report = await result.json();
  assert.equal(report.required, 2);
  assert.equal(report.findings.length, 2);
  assert.ok(report.findings.some(finding => /EMPTY overlay: HOST/.test(finding.message)));
  assert.ok(report.findings.some(finding => /UNEXPECTED overlay: api_port/.test(finding.message)));
  assert.doesNotMatch(JSON.stringify(report), /dummy-value|3000|4000/);
  const clean = await check(url, { example: 'A=', actual: 'A=ready' });
  assert.deepEqual(await clean.json(), { required: 1, findings: [] });
  assert.match(await uiCommand(['--help']), /Usage: devkit ui/);
});
