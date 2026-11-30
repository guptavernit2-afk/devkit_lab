import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDemo } from './build-demo.js';
import { uiFiles } from '../src/ui-files.js';

const npmPath = process.env.npm_execpath;
assert.ok(npmPath, 'Run this check with npm run test:package.');
const source = fileURLToPath(new URL('../', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'devkit-package-'));

function npm(cwd, args, expectedStatus = 0) {
  const result = spawnSync(process.execPath, [npmPath, ...args], { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, expectedStatus, result.stderr || result.stdout);
  return result.stdout;
}

try {
  const [packed] = JSON.parse(npm(source, ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', scratch]));
  const contents = packed.files.map(file => file.path);
  assert.ok(contents.includes('LICENSE'));
  assert.ok(contents.includes('bin/devkit.js'));
  assert.ok(contents.includes('src/check.js'));
  assert.ok(contents.includes('docs/setup-checker.md'));
  assert.ok(contents.includes('docs/policy.schema.json'));
  for (const asset of ['ui/index.html', 'ui/app.js', 'ui/style.css', 'ui/Geist.woff2', 'ui/Geist-OFL.txt']) assert.ok(contents.includes(asset));
  assert.ok(contents.every(path => /^(?:LICENSE|README\.md|package\.json|bin\/devkit\.js|src\/[^/]+\.js|docs\/(?:[^/]+\.md|policy\.schema\.json)|ui\/(?:index\.html|app\.js|style\.css|Geist\.woff2|Geist-OFL\.txt))$/.test(path)));

  const consumer = join(scratch, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({
    name: 'devkit-package-fixture', version: '1.0.0', private: true,
    scripts: { check: 'devkit check --format json' },
  }));
  npm(consumer, ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false', join(scratch, packed.filename)]);
  writeFileSync(join(consumer, '.env.example'), 'PORT=\nMODE=');
  const candidate = join(consumer, '.env');
  writeFileSync(candidate, 'PORT=3000');
  const failure = JSON.parse(npm(consumer, ['run', '--silent', 'check'], 1));
  assert.deepEqual(failure.findings, [{ code: 'missing', role: 'env', key: 'MODE' }]);
  writeFileSync(candidate, 'PORT=3000\nMODE=dummy-mode');
  const success = JSON.parse(npm(consumer, ['run', '--silent', 'check']));
  assert.equal(success.status, 'pass');
  assert.equal(success.issueCount, 0);

  npm(consumer, ['exec', '--offline', '--', 'devkit', 'init']);
  mkdirSync(join(consumer, 'src'));
  writeFileSync(join(consumer, 'src', 'worker.ts'), 'process.env.QUEUE_URL;');
  const scanArgs = ['exec', '--offline', '--', 'devkit', 'check', '--config', 'policy.json', '--scan', 'src', '--template-only', 'on', '--format', 'json'];
  assert.equal(JSON.parse(npm(consumer, scanArgs, 1)).findings[0].key, 'QUEUE_URL');
  writeFileSync(join(consumer, '.env.example'), 'PORT=\nMODE=\nQUEUE_URL=');
  assert.equal(JSON.parse(npm(consumer, scanArgs)).status, 'pass');

  const demo = join(scratch, 'demo');
  buildDemo(demo);
  const modulePath = join(consumer, 'node_modules', packed.name, 'src', 'ui.js');
  const { startUi } = await import(pathToFileURL(modulePath).href);
  const { server, url } = await startUi();
  try {
    for (const [route] of uiFiles) {
      const response = await fetch(new URL(route, url));
      assert.equal(response.status, 200, route);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync(join(demo, route)), route);
    }
  } finally {
    await new Promise(done => server.close(done));
  }

  console.log('Packaged CLI verified: offline install, setup checks and byte-identical demo assets.');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
