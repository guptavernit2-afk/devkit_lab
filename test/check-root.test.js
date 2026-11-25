import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));

test('root anchors default and explicit relative paths while retaining absolute paths and stdin', t => {
  const dir = mkdtempSync(join(tmpdir(), 'devkit-root-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const project = join(dir, 'sample app');
  mkdirSync(project);
  writeFileSync(join(project, '.env.example'), 'ACTIVE=');
  writeFileSync(join(project, '.env'), 'ACTIVE=true');
  writeFileSync(join(project, 'policy.json'), JSON.stringify({ schemaVersion: 1, types: { ACTIVE: 'boolean' } }));
  writeFileSync(join(project, '-'), 'ACTIVE=true');
  const absoluteInput = join(dir, 'alternate.env');
  writeFileSync(absoluteInput, 'ACTIVE=false');
  const run = (args, input) => spawnSync(process.execPath, [cli, 'check', '--root', 'sample app',
    '--config', 'policy.json', '--format', 'json', ...args], { cwd: dir, input, encoding: 'utf8' });

  for (const args of [[], ['--env', absoluteInput], ['--env', './-']]) {
    const runResult = run(args);
    assert.equal(runResult.status, 0, runResult.stderr);
    assert.equal(JSON.parse(runResult.stdout).status, 'pass');
  }
  const piped = run(['--env', '-'], 'ACTIVE=invalid');
  assert.equal(piped.status, 1, piped.stderr);
  assert.equal(JSON.parse(piped.stdout).findings[0].code, 'type');
});
