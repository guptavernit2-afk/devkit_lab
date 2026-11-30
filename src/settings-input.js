import { readFileSync } from 'node:fs';
import { CheckInputError } from './settings.js';

export function readSettings(path, role) {
  const piped = path === '-';
  if (piped && process.stdin.isTTY) {
    throw new CheckInputError(`Pipe the ${role} settings into standard input or pass a file path.`);
  }

  let bytes;
  try {
    bytes = readFileSync(piped ? 0 : path);
  } catch (error) {
    if (piped) throw new CheckInputError(`Cannot read ${role} settings from standard input. Check the pipe or redirection.`);
    if (error.code === 'ENOENT') {
      throw new CheckInputError(`Cannot find the ${role} settings file. Check --${role} and --root.`);
    }
    throw new CheckInputError(`Cannot read the ${role} settings file. Choose a file and check its permissions.`);
  }

  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    const input = piped ? 'on standard input' : 'file';
    throw new CheckInputError(`The ${role} settings ${input} must use valid UTF-8 encoding.`);
  }
}
