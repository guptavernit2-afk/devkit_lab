import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { buildDemo } from '../scripts/build-demo.js';

test('the static demo builds with browser-only modules and no runtime API', async t => {
  const fixture = mkdtempSync(join(tmpdir(), 'devkit-static-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  writeFileSync(join(fixture, 'package.json'), '{"type":"module"}');
  const output = join(fixture, 'site');
  buildDemo(output);
  buildDemo(output);
  assert.deepEqual(readdirSync(output).sort(), ['Geist-OFL.txt', 'Geist.woff2', 'LICENSE.txt', 'app.js', 'core', 'index.html', 'style.css']);
  const index = readFileSync(join(output, 'index.html'), 'utf8');
  assert.match(index, /connect-src 'none'/);
  assert.match(index, /font-src 'self'/);
  assert.equal(readFileSync(join(output, 'Geist.woff2')).subarray(0, 4).toString(), 'wOF2');
  assert.match(index, /href="\.\/style\.css"/);
  assert.match(index, /src="\.\/app\.js" type="module"/);
  const app = readFileSync(join(output, 'app.js'), 'utf8');
  assert.doesNotMatch(app, /\bfetch\s*\(/);
  const pending = [join(output, 'app.js')];
  const seen = new Set();
  while (pending.length) {
    const path = pending.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    const source = readFileSync(path, 'utf8');
    for (const [, dependency] of source.matchAll(/\bfrom ['"]([^'"]+)['"]/g)) {
      assert.ok(dependency.startsWith('./'), dependency);
      pending.push(join(dirname(path), dependency));
    }
  }
  assert.ok(seen.has(join(output, 'core', 'settings.js')));
  const { checkBrowserInput } = await import(pathToFileURL(join(output, 'core', 'browser-check.js')));
  assert.equal(checkBrowserInput({ example: 'PORT=', actual: 'PORT=' }).findings.length, 1);
  writeFileSync(join(output, '.env'), 'DUMMY=not-for-the-site');
  assert.throws(() => buildDemo(output), /unexpected files/);
});
