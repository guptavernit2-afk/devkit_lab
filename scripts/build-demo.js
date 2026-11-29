import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { uiFiles } from '../src/ui-files.js';

const allowedFiles = new Set(uiFiles.map(([path]) => path));
const root = fileURLToPath(new URL('../', import.meta.url));

export function buildDemo(target) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(target, { recursive: true, withFileTypes: true })) {
    const path = relative(target, join(entry.parentPath, entry.name)).replaceAll('\\', '/');
    if (entry.isDirectory() ? path !== 'core' : !entry.isFile() || !allowedFiles.has(path)) {
      throw new Error('The demo output directory contains unexpected files. Build into a clean directory.');
    }
  }
  for (const [path, source] of uiFiles) {
    const destination = join(target, path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(root, source), destination);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildDemo(join(root, 'dist', 'demo'));
  console.log('Static demo built in dist/demo.');
}
