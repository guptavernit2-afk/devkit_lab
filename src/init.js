import { linkSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { CheckInputError, parseSettings } from './settings.js';
import { readSettings } from './settings-input.js';

const help = 'Usage: devkit init [--root dir] [--example path] [--out policy.json] [--force]';
const patterns = [
  [/^(?:PORT|.*_PORT)$/, 'port'],
  [/^(?:DEBUG|.*_ENABLE[D]?|USE_.+)$/, 'boolean'],
  [/^REDIS_URL$/, 'redis-url'],
  [/(?:_URL|_ENDPOINT)$/, 'http-url'],
  [/_HOST$/, 'host'],
  [/_(?:TIMEOUT|TTL|INTERVAL)$/, 'duration'],
  [/_(?:COUNT|WORKERS|LIMIT)$/, 'integer'],
];
const choices = new Map([
  ['NODE_ENV', ['development', 'test', 'production']],
  ['MODE', ['dev', 'test', 'prod']],
  ['LOG_LEVEL', ['trace', 'debug', 'info', 'warn', 'error', 'fatal']],
]);

export function initCommand(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) return help;
  const opts = new Map([['--root', '.'], ['--example', '.env.example'], ['--out', 'policy.json']]);
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new CheckInputError(help);
    seen.add(flag);
    if (flag === '--force') continue;
    if (!opts.has(flag) || !args[i + 1] || args[i + 1].startsWith('--')) throw new CheckInputError(help);
    opts.set(flag, args[++i]);
  }
  const input = resolve(opts.get('--root'), opts.get('--example'));
  const out = resolve(opts.get('--root'), opts.get('--out'));
  const { settings, invalidLines } = parseSettings(readSettings(input, 'example'));
  if (invalidLines.length || !settings.size || [...settings.values()].some(entry => entry.lines.length > 1)) {
    throw new CheckInputError('Fix invalid, duplicate, or missing template declarations before generating a policy.');
  }
  const types = Object.create(null);
  const allowed = Object.create(null);
  const summary = [];
  for (const key of settings.keys()) {
    // Connection strings and queue URLs use several protocols.
    const type = /(?:DATABASE|BROKER|QUEUE)_URL$/.test(key) ? undefined : patterns.find(([pattern]) => pattern.test(key))?.[1];
    if (type) types[key] = type;
    if (choices.has(key)) allowed[key] = choices.get(key);
    summary.push(key + ' — ' + (type ?? (choices.has(key) ? 'allowed list' : 'untyped')));
  }
  const policy = { $schema: 'https://raw.githubusercontent.com/guptavernit2-afk/devkit_lab/v0.4.0/docs/policy.schema.json',
    schemaVersion: 1, types, allowed };
  const temp = out + '.' + randomUUID() + '.tmp';
  let staged = false;
  try {
    if (out === input) throw new CheckInputError('Choose an output file separate from the template.');
    try {
      if (realpathSync(out) === realpathSync(input)) throw new CheckInputError('Choose an output file separate from the template.');
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    writeFileSync(temp, JSON.stringify(policy, null, 2) + '\n', { flag: 'wx' });
    staged = true;
    if (seen.has('--force')) renameSync(temp, out);
    else linkSync(temp, out);
  } catch (error) {
    if (error instanceof CheckInputError) throw error;
    throw new CheckInputError(error.code === 'EEXIST' ? 'Policy already exists. Use --force to replace it.' : 'Could not write the policy file.');
  } finally {
    if (staged) {
      try { unlinkSync(temp); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }
  return ['Starter policy written. Review the inferred rules.', ...summary].join('\n');
}
