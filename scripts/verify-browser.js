import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { startUi } from '../src/ui.js';
import { cases } from './browser-cases.js';

// Use the installed Chromium browser and its native file controls.
const binary = process.env.CHROME_BIN || [
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
if (!binary || !existsSync(binary)) throw new Error('Set CHROME_BIN to a Chrome or Edge executable.');

const root = mkdtempSync(join(tmpdir(), 'devkit-file-qa-'));
const profile = join(root, 'profile');
const local = process.env.DEVKIT_DEMO_VERIFY_URL ? null : await startUi();
const url = local?.url ?? process.env.DEVKIT_DEMO_VERIFY_URL;
const browser = spawn(binary, ['--headless=new', '--no-first-run', '--disable-sync',
  '--disable-background-networking', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
{ windowsHide: true, stdio: 'ignore' });
let socket;
try {
  const activePort = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(activePort) && i < 150 && browser.exitCode === null; i++) await delay(100);
  assert.ok(existsSync(activePort), 'Browser did not open its debug port');
  const port = readFileSync(activePort, 'utf8').split('\n')[0];
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });
  let nextId = 0;
  let requests = 0;
  socket.addEventListener('message', event => {
    if (JSON.parse(event.data).method === 'Network.requestWillBeSent') requests++;
  });
  function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((ok, fail) => {
      const receive = event => {
        const reply = JSON.parse(event.data);
        if (reply.id !== id) return;
        socket.removeEventListener('message', receive);
        clearTimeout(timer);
        if (reply.error) fail(new Error(reply.error.message));
        else ok(reply.result);
      };
      const timer = setTimeout(() => {
        socket.removeEventListener('message', receive);
        fail(new Error('Timed out waiting for ' + method));
      }, 10000);
      socket.addEventListener('message', receive);
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async function page(fn, ...args) {
    const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  const state = () => page(() => document.querySelector('#summary')?.dataset.state);
  async function waitForState(choices) {
    for (let i = 0; i < 160; i++) {
      const current = await state();
      if (choices.includes(current)) return current;
      await delay(50);
    }
    throw new Error('Timed out waiting for ' + choices.join(' / '));
  }
  async function layouts() {
    for (const width of [320, 390, 768, 1240]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: width < 740 });
      assert.ok(await page(() => document.documentElement.scrollWidth === document.documentElement.clientWidth), 'Overflow at ' + width);
    }
  }
  await send('Network.enable');
  await send('Page.navigate', { url });
  await waitForState(['findings']);
  const localFontReady = await page(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(font => font.family === 'Geist' && font.status === 'loaded');
  });
  assert.ok(localFontReady, 'The bundled inspector font must load');
  await delay(250);
  const initialRequests = requests;
  await layouts();
  const locations = await page(() => [...document.querySelectorAll('#findings a')].map(link => {
    link.click();
    return [document.activeElement.id, document.querySelectorAll('.code-line.marked').length];
  }));
  assert.deepEqual(locations, [['settings-1', 2], ['template-3', 1], ['settings-3', 1]]);
  await page(() => { const s = document.querySelector('#scenario'); s.value = 'fixed'; s.dispatchEvent(new Event('change')); });
  assert.equal(await state(), 'pass');
  await page(() => { document.querySelector('#files-mode').click(); document.querySelector('#options').open = true; });
  const doc = (await send('DOM.getDocument')).root.nodeId;
  const inputs = {};
  for (const id of ['example', 'actual', 'overlay']) {
    inputs[id] = (await send('DOM.querySelector', { nodeId: doc, selector: '#' + id })).nodeId;
  }
  for (const [index, item] of cases.entries()) {
    const names = { Template: index + '-template.env.example', Settings: index + '-worker.local.env', Override: index + '-worker.release.env' };
    for (const [id, role] of [['example', 'Template'], ['actual', 'Settings'], ['overlay', 'Override']]) {
      if (item[id] === undefined) {
        await page(() => { const button = document.querySelector('#remove-overlay'); if (!button.hidden) button.click(); });
        continue;
      }
      const path = join(root, names[role]);
      writeFileSync(path, Array.isArray(item[id]) ? Buffer.from(item[id]) : item[id]);
      await send('DOM.setFileInputFiles', { nodeId: inputs[id], files: [path] });
    }
    await page((strict, refs) => {
      for (const [id, enabled] of [['strict', strict], ['references', refs]]) {
        const input = document.getElementById(id);
        if (input.checked !== enabled) input.click();
      }
    }, !!item.strict, !!item.references);
    assert.equal(await state(), 'idle', item.name + ' must clear the previous report');
    await page(() => document.querySelector('#run').click());
    const result = await waitForState(['error', 'pass', 'findings']);
    const report = await page(() => ({
      text: document.querySelector('.results').innerText,
      detail: document.querySelector('#detail').textContent,
      rows: [...document.querySelectorAll('#findings li')].map(row => ({
        kind: row.querySelector('.kind').textContent, key: row.querySelector('h4').textContent,
        role: row.querySelector('.file-role').textContent, name: row.querySelector('.file-name').textContent,
        lines: (row.querySelector('.line-range')?.textContent ?? '').replace(/^lines? /, ''),
      })),
    }));
    assert.doesNotMatch(report.text, /private-probe/, item.name);
    for (const row of report.rows) assert.equal(row.name, names[row.role], item.name);
    if (item.error) {
      assert.equal(result, 'error', item.name);
      assert.equal(report.detail, item.error);
      assert.equal(report.rows.length, 0);
    } else if (item.manyLines) {
      assert.equal(result, 'findings');
      assert.deepEqual(report.rows, [{ kind: 'Duplicate', key: 'PORT', role: 'Settings', name: names.Settings, lines: '1, 2, 3, 4…' }]);
      const height = await page(() => document.querySelector('#findings li').offsetHeight);
      assert.ok(height < 220, 'Collapsed duplicate report was ' + height + ' px tall');
      console.log('Collapsed duplicate row: ' + height + ' px');
      await layouts();
      await page(() => document.querySelector('.line-list summary').click());
      for (let i = 0; !(await page(() => document.querySelector('.line-list div').textContent)) && i < 30; i++) await delay(25);
      const allLines = await page(() => document.querySelector('.line-list div').textContent);
      assert.equal(allLines, Array.from({ length: 2000 }, (_, i) => i + 1).join(', '));
    } else {
      assert.equal(result, item.expected.length ? 'findings' : 'pass', item.name);
      const rows = report.rows.map(r => [r.kind, r.key, r.role, r.lines]);
      assert.deepEqual(rows.sort(), item.expected.slice().sort(), item.name);
    }
    if (item.removeAndRecheck) {
      await page(() => document.querySelector('#remove-overlay').click());
      assert.equal(await state(), 'idle');
      const selected = await page(() => ['example', 'actual', 'overlay'].map(id => document.getElementById(id).files[0]?.name ?? null));
      assert.deepEqual(selected, [names.Template, names.Settings, null]);
      await page(() => document.querySelector('#run').click());
      assert.equal(await waitForState(['findings', 'pass', 'error']), 'pass');
    }
    console.log('PASS ' + item.name);
  }
  assert.equal(requests - initialRequests, 0, 'Checks made a network request');
  console.log(cases.length + ' file combinations passed with zero check-time requests.');
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
    for (let i = 0; browser.exitCode === null && i < 50; i++) await delay(100);
  }
  socket?.close();
  if (browser.exitCode === null && !browser.signalCode) browser.kill();
  if (local) await new Promise(done => local.server.close(done));
  assert.equal(dirname(resolve(root)), resolve(tmpdir()));
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
