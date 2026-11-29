import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { inspectSettings } from '../src/check.js';

test('overlay values win and point to the source of effective findings', () => {
  const template = 'PORT=\nHOST=\nURL=\nTOKEN=\nPASSWORD=';
  const base = ['PORT=invalid-dummy-port\nURL=', '{HOST}\nTOKEN=dummy-token'].join('$');
  const options = { types: new Map([['PORT', 'port']]), references: true, optional: ['TOKEN', 'PASSWORD'], exclusive: [['TOKEN', 'PASSWORD']] };
  assert.deepEqual(inspectSettings(template, base, { ...options, overlayText: 'HOST=mail.test\nPORT=8080' }).findings, []);
  const result = inspectSettings(template, base, { ...options, overlayText: 'HOST=\nPORT=bad-overlay\nPASSWORD=dummy-password\nPASSWORD=other-dummy' });
  assert.deepEqual(result.findings, [
    { code: 'exclusive', role: 'env', keys: ['TOKEN', 'PASSWORD'], lines: [3, 4], locations: [{ role: 'env', line: 3 }, { role: 'overlay', line: 4 }] },
    { code: 'duplicate', role: 'overlay', key: 'PASSWORD', lines: [3, 4] },
    { code: 'type', role: 'overlay', key: 'PORT', line: 2, expected: 'port' },
    { code: 'unresolved', role: 'env', key: 'URL', line: 2 },
    { code: 'empty', role: 'overlay', key: 'HOST', line: 1 },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /dummy|bad-overlay/);
});

test('overlay paths and stdin work in the CLI, and parse errors stay visible in both files', t => {
  const dir = mkdtempSync(join(tmpdir(), 'devkit-overlay-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of [
    ['.env.example', 'OK='], ['.env', 'bad-base-line\nOK=dummy\nOK=another-dummy'],
    ['override.env', 'bad-overlay-line\nOK='],
  ]) writeFileSync(join(dir, name), text);
  const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));
  const run = (args, input) => spawnSync(process.execPath, [cli, 'check', '--root', dir, ...args], { input, encoding: 'utf8' });
  const markdown = run(['--overlay', 'override.env', '--format', 'markdown']);
  assert.equal(markdown.status, 1, markdown.stderr);
  assert.match(markdown.stdout, /\| duplicate \| OK \| env \| 2, 3 \|/);
  assert.match(markdown.stdout, /\| invalid \| — \| overlay \| 1 \|/);
  assert.match(markdown.stdout, /\| empty \| OK \| overlay \| 2 \|/);
  assert.doesNotMatch(markdown.stdout, /bad-base-line|bad-overlay-line|dummy/);
  const piped = run(['--overlay', '-'], 'OK=ready');
  assert.equal(piped.status, 1, piped.stderr);
  assert.match(piped.stdout, /DUPLICATE env: OK/);
  assert.doesNotMatch(piped.stdout, /EMPTY overlay/);
  writeFileSync(join(dir, 'clean.env'), 'OK=dummy-base');
  const clean = run(['--overlay', '-', '--env', 'clean.env', '--format', 'json'], 'OK=ready');
  assert.equal(clean.status, 0, clean.stderr);
  assert.deepEqual(JSON.parse(clean.stdout).layers, ['env', 'overlay']);
  assert.equal(run(['--overlay', '-', '--env', '-'], '').status, 2);
  assert.equal(run(['--overlay', 'override.env', '--template-only', 'on']).status, 2);
});
