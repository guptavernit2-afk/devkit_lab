import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../examples/', import.meta.url));
const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));

function check(args, expected) {
  const result = spawnSync(process.execPath, [cli, 'check', '--root', 'layered',
    '--config', 'policy.json', '--explain', 'on', ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, expected, result.stderr || result.stdout);
  assert.doesNotMatch(result.stdout, /dummy-invalid|dummy-app|dummy-west|mail\.example\.test/);
  return result.stdout;
}

test('layered deployment validates its template, rejected overrides, and corrected release', () => {
  const preflight = JSON.parse(check(['--template-only', 'on', '--format', 'json'], 0));
  assert.equal(preflight.scope, 'template');
  const env = ['--env', 'defaults.env'];
  const broken = JSON.parse(check([...env, '--overlay', 'broken.env', '--format', 'json'], 1));
  assert.deepEqual(broken.findings.map(({ code, role, key, line, expected }) => [code, role, key, line, expected]), [
    ['boolean-dependency', 'env', 'SMTP_HOST', undefined, undefined],
    ['type', 'overlay', 'ALLOWED_ORIGINS', 3, 'json-array'],
    ['type', 'overlay', 'REQUEST_TIMEOUT', 2, 'duration'],
  ]);
  const annotations = check([...env, '--overlay', 'broken.env', '--format', 'github'], 1);
  assert.equal(annotations.trimEnd().split('\n').length, 3);
  assert.match(annotations, /::error .*::TYPE overlay: REQUEST_TIMEOUT \(line 2\)/);
  assert.equal(JSON.parse(check([...env, '--overlay', 'ready.env', '--format', 'json'], 0)).status, 'pass');
});
