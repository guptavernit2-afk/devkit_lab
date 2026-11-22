import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkCommand } from '../../src/check.js';

export function policyFixture(t, example, actual, policy) {
  const dir = mkdtempSync(join(tmpdir(), 'devkit-rule-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [file, content] of [['example', example], ['actual', actual], ['policy.json', JSON.stringify({ schemaVersion: 1, ...policy })]]) writeFileSync(join(dir, file), content);
  return (...args) => checkCommand(['--example', join(dir, 'example'), '--env', join(dir, 'actual'), '--config', join(dir, 'policy.json'), ...args]);
}
