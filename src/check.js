import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPolicy } from './policy.js';
import { markdownReport } from './markdown-report.js';
import { findingMessage } from './finding-message.js';
import { githubReport } from './github-report.js';
import { junitReport } from './junit-report.js';
import { settingTypes } from './types.js';
import { explainFindings } from './hints.js';
import { CheckInputError, inspectSettings } from './settings.js';

export { inspectSettings, parseSettings } from './settings.js';

const help = `Usage: devkit check [--example <path>] [--env <path>] [--format text|json|markdown|github|junit]

Compare .env.example with .env (the default paths).
Report missing settings, empty values, and duplicate keys without printing values.
Example keys are required unless optional. Files are read locally and never changed.
Output defaults to text; --format json emits a versioned report without values.
Use --format markdown for a table, github for Actions annotations, or junit for CI test reports.
Options: --root <dir> resolves relative input and policy paths under a project.
         --optional KEY1,KEY2 allows listed example keys to be absent.
         --config <path> loads policy rules from a JSON file; CLI rules override.
         --template-only on|off checks the example and policy without an env input.
         --overlay <path> checks an override file on top of the actual settings.
         --env -, --example -, or --overlay - reads one input from standard input.
         --types KEY:TYPE validates settings such as ${settingTypes.join(', ')}.
         --optional - or --types - clears the corresponding configured rules.
         --references check|ignore checks direct references (default: ignore).
         --extras allow|error rejects undeclared keys (default: allow).
         --profile none|node-production enables explicit deployment rules.
         --explain on|off adds value-free fix guidance (default: off).
Exit codes: 0 = clean, 1 = findings, 2 = invalid arguments or unreadable files.
Example: devkit check --example .env.example --env .env.production`;

function readSettings(path, role) {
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

export function checkCommand(args) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) return help;
  const options = new Map([['--example', '.env.example'], ['--env', '.env'], ['--overlay', ''], ['--format', 'text'], ['--optional', ''], ['--types', ''], ['--references', 'ignore'], ['--extras', 'allow'], ['--config', ''], ['--root', ''], ['--template-only', 'off'], ['--profile', 'none'], ['--explain', 'off']]);
  const seen = new Set();
  let allowed = new Map();
  let disallowed = new Map();
  let allowEmpty = [];
  let extraPrefixes = [];
  let ranges = new Map();
  let lengths = new Map();
  let dependsOn = new Map();
  let requiresWhenTrue = new Map();
  let exclusive = [];
  let requireAny = [];
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i];
    const value = args[i + 1];
    if (!options.has(flag) || seen.has(flag) || !value || value.startsWith('--')) {
      throw new CheckInputError(help);
    }
    options.set(flag, value);
    seen.add(flag);
  }
  const root = options.get('--root');
  const inputPath = flag => {
    const path = options.get(flag);
    if (!root || (path === '-' && flag !== '--config')) return path;
    return resolve(root, path);
  };
  if (options.get('--config')) {
    for (const [flag, value] of loadPolicy(inputPath('--config'))) {
      if (flag === '--allowed') allowed = value;
      else if (flag === '--disallowed') disallowed = value;
      else if (flag === '--allowEmpty') allowEmpty = value;
      else if (flag === '--extraPrefixes') extraPrefixes = value;
      else if (flag === '--ranges') ranges = value;
      else if (flag === '--lengths') lengths = value;
      else if (flag === '--dependsOn') dependsOn = value;
      else if (flag === '--requiresWhenTrue') requiresWhenTrue = value;
      else if (flag === '--exclusive') exclusive = value;
      else if (flag === '--requireAny') requireAny = value;
      else if (!seen.has(flag)) options.set(flag, value);
    }
  }
  if (!['text', 'json', 'markdown', 'github', 'junit'].includes(options.get('--format'))) {
    throw new CheckInputError('Format must be text, json, markdown, github, or junit.');
  }
  const optional = options.get('--optional') && options.get('--optional') !== '-' ? options.get('--optional').split(',') : [];
  if (optional.some(key => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) || new Set(optional).size !== optional.length) {
    throw new CheckInputError('Optional keys must be unique valid names separated by commas.');
  }
  const types = new Map();
  for (const rule of options.get('--types') && options.get('--types') !== '-' ? options.get('--types').split(',') : []) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*):([a-z-]+)$/.exec(rule);
    if (!match || !settingTypes.includes(match[2]) || types.has(match[1])) throw new CheckInputError(`Types must be unique KEY:TYPE rules using ${settingTypes.join(', ')}.`);
    types.set(match[1], match[2]);
  }
  if (!['check', 'ignore'].includes(options.get('--references'))) throw new CheckInputError('References must be check or ignore.');
  if (!['allow', 'error'].includes(options.get('--extras'))) throw new CheckInputError('Extras must be allow or error.');
  if (!['none', 'node-production'].includes(options.get('--profile'))) throw new CheckInputError('Profile must be none or node-production.');
  if (!['on', 'off'].includes(options.get('--explain'))) throw new CheckInputError('Explain must be on or off.');
  const templateMode = options.get('--template-only');
  if (!['on', 'off'].includes(templateMode)) throw new CheckInputError('Template-only must be on or off.');
  const templateOnly = templateMode === 'on';
  if (templateOnly && (seen.has('--env') || seen.has('--overlay'))) throw new CheckInputError('Template-only mode does not accept --env or --overlay.');
  if (['--example', '--env', '--overlay'].filter(flag => options.get(flag) === '-').length > 1) {
    throw new CheckInputError('Only one settings input can use standard input.');
  }
  const explain = options.get('--explain') === 'on';
  const exampleText = readSettings(inputPath('--example'), 'example');
  const envText = templateOnly ? undefined : readSettings(inputPath('--env'), 'env');
  const overlayText = seen.has('--overlay') ? readSettings(inputPath('--overlay'), 'overlay') : undefined;
  const report = inspectSettings(exampleText, envText, {
    templateOnly, explain, optional, allowEmpty, types, allowed, disallowed, ranges, lengths,
    dependsOn, requiresWhenTrue, exclusive, requireAny, overlayText,
    references: options.get('--references') === 'check', extras: options.get('--extras') === 'error',
    extraPrefixes, profile: options.get('--profile'),
  });
  if (explain) report.findings = explainFindings(report.findings);
  if (options.get('--format') === 'junit') return { output: junitReport(report.findings, templateOnly), exitCode: report.findings.length ? 1 : 0 };
  if (options.get('--format') === 'github') return { output: githubReport(report.findings, templateOnly), exitCode: report.findings.length ? 1 : 0 };
  if (options.get('--format') === 'markdown') return { output: markdownReport(report, templateOnly), exitCode: report.findings.length ? 1 : 0 };
  if (options.get('--format') === 'json') {
    return {
      output: JSON.stringify({
        schemaVersion: 1,
        ...(templateOnly ? { scope: 'template' } : {}),
        ...(overlayText !== undefined ? { layers: ['env', 'overlay'] } : {}),
        status: report.findings.length ? 'fail' : 'pass',
        required: report.required,
        issueCount: report.findings.length,
        findings: report.findings,
      }, null, 2),
      exitCode: report.findings.length ? 1 : 0,
    };
  }
  const output = [templateOnly ? 'devkit-lab — settings template check' : 'devkit-lab — project setup check', ''];
  for (const finding of report.findings) {
    output.push(findingMessage(finding));
    if (finding.hint) output.push(`  Fix: ${finding.hint}`);
  }
  output.push(report.findings.length
    ? `\n${report.findings.length} issue(s) found. Setting values are hidden.`
    : templateOnly ? `PASS: settings template and policy are valid (${report.required} required setting(s) declared).`
      : allowEmpty.length ? `PASS: ${report.required} required setting(s) present and valid under the policy.`
        : `PASS: ${report.required} required setting(s) present and non-empty; no duplicate or invalid declarations.`);
  return { output: output.join('\n'), exitCode: report.findings.length ? 1 : 0 };
}
