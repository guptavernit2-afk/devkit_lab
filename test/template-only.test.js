import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));

test('template checks validate placeholders and policy with no actual env file', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'devkit-template-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, '.env.example'), 'PORT=\nLABEL=');
  const policy = { schemaVersion: 1, types: { PORT: 'port' }, optional: ['LABEL'] };
  const writePolicy = config => writeFileSync(join(cwd, 'policy.json'), JSON.stringify(config));
  writePolicy(policy);
  const run = (...args) => spawnSync(process.execPath, [cli, 'check', '--config', 'policy.json', ...args],
    { cwd, encoding: 'utf8' });
  const mode = ['--template-only', 'on'];

  const clean = run(...mode, '--format', 'json');
  assert.equal(clean.status, 0, clean.stderr);
  assert.deepEqual(JSON.parse(clean.stdout), { schemaVersion: 1, scope: 'template', status: 'pass', required: 1, issueCount: 0, findings: [] });
  const markdown = run(...mode, '--format', 'markdown');
  assert.equal(markdown.status, 0, markdown.stderr);
  assert.match(markdown.stdout, /^# Settings template check/);
  assert.ok(markdown.stdout.includes('**Required settings declared:** 1'));
  assert.match(run(...mode).stdout, /settings template and policy are valid/);
  assert.equal(run().status, 2);
  assert.equal(run(...mode, '--env', '-').status, 2);
  assert.equal(run('--template-only', 'yes').status, 2);

  writeFileSync(join(cwd, '.env.example'), 'PORT=\ninvalid-dummy-text\nPORT=');
  writePolicy({ ...policy, optional: [] });
  const broken = run(...mode, '--format', 'json');
  assert.equal(broken.status, 1, broken.stderr);
  assert.doesNotMatch(broken.stdout, /invalid-dummy-text/);
  const brokenReport = JSON.parse(broken.stdout);
  assert.equal(brokenReport.scope, 'template');
  assert.equal(brokenReport.status, 'fail');
  assert.deepEqual(brokenReport.findings, [
    { code: 'invalid', role: 'example', line: 2 },
    { code: 'duplicate', role: 'example', key: 'PORT', lines: [1, 3] },
  ]);
  writePolicy({ ...policy, optional: ['UNKNOWN'] });
  const invalidPolicy = run(...mode, '--format', 'json');
  assert.equal(invalidPolicy.status, 2);
  assert.equal(invalidPolicy.stdout, '');
});
