import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const parent = fileURLToPath(new URL('../examples/deployment/', import.meta.url));
const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));

function deploymentCheck(args, expectedStatus) {
  const result = spawnSync(process.execPath, [cli, 'check', '--root', 'notifications',
    '--config', 'policy.json', '--format', 'json', '--explain', 'on', ...args],
  { cwd: parent, encoding: 'utf8' });
  assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
  assert.doesNotMatch(result.stdout, /dummy-feature|dummy-demo-|mail\.example\.test/);
  return JSON.parse(result.stdout);
}

test('notifications deployment preflight validates templates, catches mistakes, and accepts both feature states', () => {
  const template = deploymentCheck(['--template-only', 'on'], 0);
  assert.equal(template.status, 'pass');
  assert.equal(template.required, 2);

  const broken = deploymentCheck(['--env', 'broken.env'], 1);
  assert.equal(broken.status, 'fail');
  assert.deepEqual(broken.findings.map(({ code, key }) => [code, key]), [
    ['require-any', undefined],
    ['boolean-dependency', 'SMTP_HOST'],
    ['type', 'FEATURES'],
  ]);
  assert.deepEqual(broken.findings[0].keys, ['AUTH_TOKEN', 'AUTH_PASSWORD']);
  assert.equal(broken.findings[1].requiredBy, 'EMAIL_ENABLED');
  assert.equal(broken.findings[2].expected, 'json-object');
  assert.ok(broken.findings.every(finding => finding.hint));

  for (const file of ['ready.env', 'email-disabled.env']) {
    assert.deepEqual(deploymentCheck(['--env', file], 0).findings, []);
  }
});
