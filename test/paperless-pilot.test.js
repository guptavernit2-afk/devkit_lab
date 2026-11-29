import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { checkCommand } from '../src/check.js';
import { matchesType } from '../src/types.js';

test('Paperless worker preflight validates a broker URL without exposing credentials', () => {
  const root = fileURLToPath(new URL('../examples/pilots/paperless/', import.meta.url));
  const args = ['--root', root, '--config', 'policy.json', '--format', 'json', '--explain', 'on'];
  const failed = checkCommand([...args, '--env', 'broken.env']);
  assert.equal(failed.exitCode, 1);
  const [finding] = JSON.parse(failed.output).findings;
  assert.equal(finding.key, 'PAPERLESS_REDIS');
  assert.equal(finding.expected, 'redis-url');
  assert.doesNotMatch(failed.output, /dummy-broker-password|redis:\/\/:/);
  assert.equal(checkCommand([...args, '--env', 'ready.env']).exitCode, 0);
});

test('Redis syntax accepts hosts, IPv6, encoded credentials and safe indexes', () => {
  for (const value of ['redis://broker', 'redis://:dummy%40pass@broker:6379/0', 'rediss://[::1]:6380/2']) {
    assert.equal(matchesType(value, 'redis-url'), true);
  }
  for (const value of ['https://broker', 'redis:///0', 'redis://broker:0/0', 'redis://broker:65536',
    'redis://broker:', 'redis://broker/-1', 'redis://broker/9007199254740992', 'redis://broker/a/0',
    'redis://:bad%zz@broker', 'redis://broker?db=0', 'redis://broker#test', 'redis://broken host']) {
    assert.equal(matchesType(value, 'redis-url'), false, value);
  }
});
