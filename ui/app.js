import { checkBrowserInput } from './core/browser-check.js';

const byId = id => document.getElementById(id);
const form = byId('check-form');
const sample = byId('sample');
const findings = byId('findings');
const more = byId('more');
const status = byId('status');
const run = byId('run');

const template = 'PORT=\nMAIL_HOST=\nMODE=';
const scenarios = {
  broken: 'PORT=3000\nPORT=3001\nMAIL_HOST=',
  fixed: 'PORT=3000\nMAIL_HOST=mail.example\nMODE=dev',
};
const roleLabels = { example: 'Template', env: 'Settings', overlay: 'Override' };
const kindLabels = {
  empty: 'Blank', missing: 'Missing', duplicate: 'Duplicate', invalid: 'Syntax',
  unexpected: 'Unexpected', cycle: 'Reference cycle', unresolved: 'Unresolved reference',
  'unsupported-reference': 'Unsupported reference', 'no-requirements': 'Empty template',
};
let revision = 0;
let reportFindings = [];
let shown = 0;

async function readFile(id, label) {
  const file = byId(id).files[0];
  if (!file) return undefined;
  if (file.size > 256 * 1024) throw new Error(label + ' exceeds 256 KiB.');
  let bytes;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new Error('Could not read the ' + label.toLowerCase() + '. Choose it again.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(label + ' must use UTF-8 encoding.');
  }
}

function summary(state, title, detail) {
  byId('summary').dataset.state = state;
  byId('status-icon').textContent = { idle: '·', busy: '…', findings: '!', error: '!', pass: '✓' }[state];
  status.textContent = title;
  byId('detail').textContent = detail;
}

function clearFindings() {
  reportFindings = [];
  shown = 0;
  findings.replaceChildren();
  more.hidden = true;
}

function appendFindings(moveFocus = false) {
  const batch = reportFindings.slice(shown, shown + 25);
  const start = shown;
  for (const finding of batch) {
    const item = document.createElement('li');
    const meta = document.createElement('div');
    meta.className = 'finding-meta';
    const kind = document.createElement('span');
    kind.className = 'kind';
    kind.textContent = kindLabels[finding.code] ?? 'Review';
    const location = document.createElement('span');
    const lines = finding.lines ?? (finding.line ? [finding.line] : []);
    location.textContent = roleLabels[finding.role] +
      (lines.length ? ' · ' + (lines.length === 1 ? 'line ' : 'lines ') + lines.join(', ') : '');
    const title = document.createElement('h4');
    title.textContent = finding.key ?? (finding.code === 'invalid' ? 'Invalid declaration' : 'No settings declared');
    const hint = document.createElement('p');
    hint.textContent = finding.hint;
    meta.append(kind, location);
    item.append(meta, title, hint);
    findings.append(item);
  }
  shown += batch.length;
  more.hidden = shown >= reportFindings.length;
  if (!more.hidden) more.textContent = 'Show more findings (' + (reportFindings.length - shown) + ' left)';
  if (moveFocus && batch.length) {
    const next = findings.children[start].querySelector('h4');
    next.tabIndex = -1;
    next.focus();
  }
}

function show(report) {
  clearFindings();
  reportFindings = report.findings;
  const count = reportFindings.length;
  const required = report.required + (report.required === 1 ? ' required setting' : ' required settings');
  summary(count ? 'findings' : 'pass',
    count ? count + (count === 1 ? ' issue found' : ' issues found') : 'All checks passed',
    required + (count ? ' in the template.' : ' · No issues found.'));
  appendFindings();
}

function displaySource(id, text) {
  const rows = text.split('\n').map((line, index) => {
    const row = document.createElement('span');
    const number = document.createElement('span');
    row.className = 'code-line';
    number.className = 'line-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = index + 1;
    row.append(number, line);
    return row;
  });
  byId(id).replaceChildren(...rows);
}

function showSample() {
  const actual = scenarios[byId('scenario').value];
  displaySource('sample-template', template);
  displaySource('sample-env', actual);
  show(checkBrowserInput({ example: template, actual }));
}

function resetFileReport() {
  revision++;
  run.disabled = false;
  clearFindings();
  summary('idle', 'Ready to check', 'Choose your files, then select Check settings.');
}

function setMode() {
  const isExample = byId('demo').checked;
  resetFileReport();
  sample.hidden = !isExample;
  form.hidden = isExample;
  byId('inputs-title').textContent = isExample ? 'Example files' : 'Settings files';
  byId('report-source').textContent = isExample ? 'Example' : 'Your files';
  if (isExample) showSample();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++revision;
  run.disabled = true;
  clearFindings();
  summary('busy', 'Checking files…', '');
  try {
    const [example, actual, overlay] = await Promise.all([
      readFile('example', 'Template file'), readFile('actual', 'Settings file'), readFile('overlay', 'Override file'),
    ]);
    if (revision !== current) return;
    show(checkBrowserInput({ example, actual, overlay, strict: byId('strict').checked, references: byId('references').checked }));
  } catch (error) {
    if (revision !== current) return;
    summary('error', 'Could not check files', error.message);
  } finally {
    if (revision === current) {
      run.disabled = false;
      byId('results-title').focus();
    }
  }
});

form.addEventListener('change', resetFileReport);
byId('demo').addEventListener('change', setMode);
byId('files-mode').addEventListener('change', setMode);
byId('scenario').addEventListener('change', showSample);
more.addEventListener('click', () => appendFindings(true));
setMode();
