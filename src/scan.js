import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { CheckInputError } from './settings.js';

const skipped = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.next', 'venv', '__pycache__']);
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts']);
const builtins = new Set(['NODE_ENV', 'PATH', 'HOME', 'CI', 'PWD', 'USER', 'TZ']);

const viteBuiltins = new Set(['DEV', 'PROD', 'MODE', 'BASE_URL', 'SSR']);

// Skip comments and quoted text. Capture literal accesses only, never source snippets.
const tokens = /\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|\'(?:\\[\s\S]|[^'\\])*\'|\x60(?:\\[\s\S]|[^\x60\\])*\x60|(?<![\w$.])(?:process\.env|import\.meta\.env)(?:\.([A-Z][A-Z0-9_]*)(?![\w$])|\[\s*(["'])([A-Z][A-Z0-9_]*)\2\s*\])/g;

function inspectSource(text, file, declared, findings) {
  let cursor = 0;
  let line = 1;
  const seen = new Set();
  for (const match of text.matchAll(tokens)) {
    const key = match[1] ?? match[3];
    if (!key || builtins.has(key) || declared.has(key)) continue;
    if (match[0].startsWith('import.meta.env') && viteBuiltins.has(key)) continue;
    line += (text.slice(cursor, match.index).match(/\r\n|[\r\n\u2028\u2029]/g) ?? []).length;
    cursor = match.index;
    const location = line + ':' + key;
    if (!seen.has(location)) findings.push({ code: 'undeclared', role: 'code', key, file, line });
    seen.add(location);
  }
}

export function scanSources(project, directories, declared) {
  const findings = [];
  const visited = new Set();
  function visit(path, root, top) {
    const info = lstatSync(path);
    if (top && !info.isDirectory()) throw new CheckInputError('--scan requires a directory inside the project.');
    if (visited.has(path) || info.isSymbolicLink()) return;
    visited.add(path);
    if (info.isDirectory()) {
      for (const entry of readdirSync(path).sort()) {
        if (!skipped.has(entry)) visit(join(path, entry), root, false);
      }
    } else if (info.isFile() && info.size <= 1024 * 1024 && extensions.has(extname(path))) {
      const file = relative(root, path).split(sep).join('/');
      if (/[\x00-\x1f\x7f]/.test(file)) throw new CheckInputError('Unsupported control character in source filename.');
      inspectSource(readFileSync(path, 'utf8'), file, declared, findings);
    }
  }
  try {
    const root = realpathSync(project || '.');
    for (const directory of directories) {
      const path = resolve(root, directory);
      const rel = relative(root, realpathSync(path));
      if (isAbsolute(rel) || rel.split(sep)[0] === '..') throw new CheckInputError('--scan must stay inside the project root.');
      if (rel.split(sep).some(part => skipped.has(part))) continue;
      visit(path, root, true);
    }
  } catch (error) {
    if (error instanceof CheckInputError) throw error;
    throw new CheckInputError('Could not read source directory. Check --root, --scan, and file permissions.');
  }
  return findings;
}
