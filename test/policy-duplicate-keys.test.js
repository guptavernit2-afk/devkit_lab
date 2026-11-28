import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadPolicy } from '../src/policy.js';

test('duplicate policy properties fail safely at the top level and within rule maps', t => {
  const dir = mkdtempSync(join(tmpdir(), 'devkit-policy-duplicates-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'dummy-private-file.json');
  for (const content of [
    '{"schemaVersion":1,"extras":"allow","extras":"error"}',
    '{"schemaVersion":1,"types":{"PORT":"integer","\\u0050ORT":"port"}}',
    '{"schemaVersion":1,"ranges":{"X":{"min":1,"min":2}}}',
    '{"schemaVersion":1,"allowed":{"DUMMY_PRIVATE":["first"],"DUMMY_PRIVATE":["second"]}}',
  ]) {
    writeFileSync(path, content);
    assert.throws(() => loadPolicy(path), error => error.exitCode === 2
      && /duplicate JSON keys/.test(error.message)
      && !/dummy-private-file|DUMMY_PRIVATE|first|second/.test(error.message));
  }
  const choice = '{"x":1,"x":2}';
  writeFileSync(path, JSON.stringify({
    schemaVersion: 1, allowed: { X: [choice] },
    ranges: { X: { min: 1 }, Y: { min: 2 } },
  }));
  const rules = loadPolicy(path);
  assert.deepEqual(rules.get('--allowed').get('X'), [choice]);
  assert.deepEqual(rules.get('--ranges').get('Y'), { min: 2 });
});
