import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../bin/devkit.js';

function project(t, example) {
  const root = mkdtempSync(join(tmpdir(), 'devkit-cli-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, '.env.example'), example);
  return root;
}

test('init generates a usable value-free policy and protects existing files', async t => {
  const root = project(t, 'REDIS_URL=private-probe\nPORT=\nMODE=\nCACHE_TTL=\nDATABASE_URL=\nUSE_SSL=\nPOOL_LIMIT=\nAPI_HOST=\nAPI_ENDPOINT=\n');
  const args = ['init', '--root', root];
  const output = await run(args);
  const read = () => readFileSync(join(root, 'policy.json'), 'utf8');
  const policy = JSON.parse(read());
  assert.equal(policy.schemaVersion, 1);
  assert.deepEqual(policy.types, { REDIS_URL: 'redis-url', PORT: 'port', CACHE_TTL: 'duration', USE_SSL: 'boolean',
    POOL_LIMIT: 'integer', API_HOST: 'host', API_ENDPOINT: 'http-url' });
  assert.ok(policy.allowed.MODE.includes('dev'));
  assert.match(output, /DATABASE_URL — untyped/);
  assert.doesNotMatch(output + read(), /private-probe/);
  assert.equal((await run(['check', '--root', root, '--template-only', 'on', '--config', 'policy.json'])).exitCode, 0);
  assert.throws(() => run(args), { exitCode: 2 });
  await run([...args, '--force']);
  assert.throws(() => run([...args, '--out', '.env.example', '--force']), { exitCode: 2 });
  writeFileSync(join(root, '.env.example'), 'bad line');
  assert.throws(() => run([...args, '--force']), { exitCode: 2 });
  assert.deepEqual(JSON.parse(read()), policy);
});

test('scan reports literal references, skips ignored inputs, and clears after template repair', async t => {
  const root = project(t, 'PORT=\n');
  const src = join(root, 'src');
  mkdirSync(join(src, 'node_modules'), { recursive: true });
  writeFileSync(join(src, 'node_modules/lib.js'), 'process.env.SKIP');
  writeFileSync(join(src, 'large.js'), 'process.env.SKIP'.padEnd(1024 * 1024 + 1));
  writeFileSync(join(src, 'app.ts'), [
    '// process.env.COMMENT', '"process.env.QUOTED"; /* process.env.COMMENT */',
    'process.env.PORT; process.env.CI;', 'fetch(import.meta.env.API_URL);',
    "process.env['QUEUE']; process.env['QUEUE']; process.env[dynamic];",
  ].join('\r\n'));
  const args = ['check', '--root', root, '--template-only', 'on', '--scan', 'src', '--scan', 'src'];
  const result = await run([...args, '--format', 'json']);
  assert.equal(result.exitCode, 1);
  const report = JSON.parse(result.output);
  assert.equal(report.schemaVersion, 1);
  assert.deepEqual(report.findings, ['API_URL', 'QUEUE'].map((key, i) => ({
    code: 'undeclared', role: 'code', key, file: 'src/app.ts', line: 4 + i,
  })));
  for (const format of ['text', 'github', 'markdown', 'junit']) {
    const formatted = await run([...args, '--format', format]);
    assert.equal(formatted.exitCode, 1);
    assert.match(formatted.output, /src\/app\.ts/);
    assert.match(formatted.output, /API\\?_URL/);
  }
  assert.throws(() => run([...args, '--scan', '..']), { exitCode: 2 });
  assert.throws(() => run([...args, '--scan', 'absent']), { exitCode: 2 });
  writeFileSync(join(root, '.env.example'), 'PORT=\nAPI_URL=\nQUEUE=\n');
  assert.equal((await run(args)).exitCode, 0);
});

test('Vite built-ins do not mask application settings with the same name', async t => {
  const root = project(t, 'VITE_API_URL=\n');
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'src', 'config.ts'), [
    'import.meta.env.DEV; import.meta.env.PROD; import.meta.env["MODE"];',
    "import.meta.env.BASE_URL; import.meta.env['SSR'];",
    'process.env.MODE; import.meta.env.VITE_ANALYTICS_ID;',
  ].join('\n'));
  const args = ['check', '--root', root, '--template-only', 'on', '--scan', 'src', '--format', 'json'];
  const result = await run(args);
  assert.equal(result.exitCode, 1);
  assert.deepEqual(JSON.parse(result.output).findings.map(f => [f.key, f.line]), [['MODE', 3], ['VITE_ANALYTICS_ID', 3]]);
  writeFileSync(join(root, '.env.example'), 'VITE_API_URL=\nMODE=\nVITE_ANALYTICS_ID=\n');
  assert.equal((await run(args)).exitCode, 0);
});
