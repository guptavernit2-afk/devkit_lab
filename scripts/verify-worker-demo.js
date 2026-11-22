import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/devkit.js', import.meta.url));
const fixture = name => fileURLToPath(new URL(`../examples/worker/${name}`, import.meta.url));
const files = ['.env.example', 'policy.json', 'broken.env', 'ready.env'];
const before = new Map(files.map(name => [name, readFileSync(fixture(name))]));
function run(name, format = 'json', piped = false) {
  const result = spawnSync(process.execPath, [cli, 'check', '--example', fixture('.env.example'), '--env', piped ? '-' : fixture(name),
    '--config', fixture('policy.json'), '--format', format, '--explain', 'on'],
  { encoding: 'utf8', timeout: 10000, input: piped ? before.get(name) : undefined });
  assert.equal(result.error, undefined, 'Checker process must finish');
  assert.equal(result.stderr, '');
  assert.doesNotMatch(result.stdout, /dummy-mail|dummy-token|dummy-password|dummy-user|demo-worker/);
  return result;
}
const broken = run('broken.env');
assert.equal(broken.status, 1);
const report = JSON.parse(broken.stdout);
assert.equal(report.required, 4);
assert.equal(report.issueCount, 4);
assert.deepEqual(report.findings.map(f => f.code), ['exclusive', 'dependency', 'range', 'length']);
assert.ok(report.findings.every(f => typeof f.hint === 'string'));
const ready = run('ready.env');
assert.equal(ready.status, 0);
assert.deepEqual(JSON.parse(ready.stdout).findings, []);
for (const [name, expected] of [['broken.env', broken], ['ready.env', ready]]) {
  const piped = run(name, 'json', true);
  assert.equal(piped.status, expected.status);
  assert.equal(piped.stdout, expected.stdout);
  for (const format of ['text', 'markdown']) assert.equal(run(name, format).status, expected.status);
}
const markdown = run('broken.env', 'markdown').stdout;
for (const code of ['exclusive', 'dependency', 'range', 'length']) assert.ok(markdown.includes(`| ${code} |`));
for (const name of files) assert.deepEqual(readFileSync(fixture(name)), before.get(name), 'Input fixtures must remain unchanged');
console.log('Worker setup verified: four mistakes caught; corrected configuration passes in text, JSON, Markdown and stdin flows.');
