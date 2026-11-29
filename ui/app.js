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
let activeButton;
const preview = document.createElement('div');
preview.id = 'selected-source';
preview.className = 'source-preview';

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
  status.textContent = title;
  byId('detail').textContent = detail;
}

function clearFindings() {
  activeButton = undefined;
  preview.remove();
  preview.replaceChildren();
  for (const row of sample.querySelectorAll('.marked')) row.classList.remove('marked');
  reportFindings = [];
  shown = 0;
  findings.replaceChildren();
  more.hidden = true;
}

const inputByRole = { example: 'example', env: 'actual', overlay: 'overlay' };
const sampleNames = { example: '.env.example', env: '.env' };

function span(className, text) {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
}

function sourceLocation(finding) {
  const role = finding.templateLine ? 'example' : finding.role;
  const line = finding.templateLine ?? finding.line;
  const lines = finding.lines ?? (line ? [line] : []);
  const name = byId('demo').checked ? sampleNames[role] : byId(inputByRole[role]).files[0].name;
  return { role, lines, name };
}

function selectFinding(button, finding, location) {
  if (activeButton === button) return;
  if (activeButton) {
    activeButton.setAttribute('aria-pressed', 'false');
    activeButton.removeAttribute('aria-details');
  }
  activeButton = button;
  button.setAttribute('aria-pressed', 'true');
  button.setAttribute('aria-details', preview.id);
  preview.replaceChildren();
  const isExample = byId('demo').checked;
  preview.classList.toggle('example-preview', isExample);
  preview.append(span('preview-caption', location.name + (isExample ? '' : ' · Values hidden')));
  const excerpt = document.createElement('div');
  for (const row of sample.querySelectorAll('.marked')) row.classList.remove('marked');
  for (const line of location.lines.slice(0, 4)) {
    let text;
    if (isExample) {
      const prefix = location.role === 'example' ? 'template-' : 'settings-';
      const row = byId(prefix + line);
      row.classList.add('marked');
      text = row.querySelector('.code-key').textContent + '=' + row.querySelector('.code-value').textContent;
    } else {
      text = finding.key ? finding.key + '=…' : 'Invalid declaration';
    }
    const source = document.createElement('div');
    source.className = 'excerpt-line';
    source.append(span('excerpt-number', line), span('excerpt-code', text));
    excerpt.append(source);
  }
  if (!location.lines.length) excerpt.textContent = 'No declarations to highlight in this file.';
  preview.append(excerpt);
  button.after(preview);
}

function appendLineList(item, lines) {
  const details = document.createElement('details');
  details.className = 'line-list';
  const label = document.createElement('summary');
  label.textContent = 'All ' + lines.length.toLocaleString('en-US') + ' line numbers';
  const list = document.createElement('div');
  details.addEventListener('toggle', () => {
    if (details.open && !list.hasChildNodes()) list.textContent = lines.join(', ');
  });
  details.append(label, list);
  item.append(details);
}

function appendFindings(moveFocus = false) {
  const batch = reportFindings.slice(shown, shown + 25);
  const start = shown;
  for (const finding of batch) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'finding-choice';
    button.setAttribute('aria-pressed', 'false');
    const heading = span('finding-title', '');
    heading.append(span('finding-key', finding.key ?? (finding.code === 'invalid' ? 'Invalid declaration' : 'No settings declared')),
      span('kind', kindLabels[finding.code] ?? 'Review'));
    const location = sourceLocation(finding);
    const meta = span('finding-meta', '');
    meta.append(span('file-role', roleLabels[location.role]), span('file-name', location.name));
    const { lines } = location;
    if (lines.length) {
      const label = lines.length === 1 ? 'line ' : 'lines ';
      meta.append(span('line-range', label + lines.slice(0, 4).join(', ') + (lines.length > 4 ? '…' : '')));
    }
    button.append(heading, meta, span('finding-hint', finding.hint));
    button.addEventListener('click', () => selectFinding(button, finding, location));
    item.append(button);
    if (lines.length > 4) appendLineList(item, lines);
    findings.append(item);
  }
  shown += batch.length;
  more.hidden = shown >= reportFindings.length;
  if (!more.hidden) more.textContent = 'Show more findings (' + (reportFindings.length - shown) + ' left)';
  if (moveFocus && batch.length) findings.children[start].querySelector('button').focus();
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
  if (byId('demo').checked) findings.querySelector('button')?.click();
}

function displaySource(id, prefix, text) {
  const rows = text.split('\n').map((line, index) => {
    const row = document.createElement('span');
    const number = document.createElement('span');
    row.className = 'code-line';
    number.className = 'line-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = index + 1;
    const [key, value] = line.split('=');
    const keySpan = document.createElement('span');
    const valueSpan = document.createElement('span');
    row.id = prefix + (index + 1);
    keySpan.className = 'code-key';
    keySpan.textContent = key;
    valueSpan.className = 'code-value';
    valueSpan.textContent = value;
    row.append(number, keySpan, '=', valueSpan);
    return row;
  });
  byId(id).replaceChildren(...rows);
}

function showSample() {
  const actual = byId('fixed').checked ? scenarios.fixed : scenarios.broken;
  show(checkBrowserInput({ example: template, actual }));
}

function resetFileReport() {
  revision++;
  run.disabled = false;
  clearFindings();
  byId('remove-overlay').hidden = !byId('overlay').files.length;
  const ready = byId('example').files.length && byId('actual').files.length;
  summary('idle', ready ? 'Ready to check' : 'Waiting for files',
    ready ? 'Run the check to inspect this selection.' : 'Select a template and a settings file.');
}

function setMode() {
  const isExample = byId('demo').checked;
  resetFileReport();
  sample.hidden = !isExample;
  form.hidden = isExample;
  byId('panes').classList.toggle('example-mode', isExample);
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

byId('remove-overlay').addEventListener('click', () => {
  byId('overlay').value = '';
  resetFileReport();
  byId('overlay').focus();
});
form.addEventListener('change', resetFileReport);
byId('demo').addEventListener('change', setMode);
byId('files-mode').addEventListener('change', setMode);
byId('broken').addEventListener('change', showSample);
byId('fixed').addEventListener('change', showSample);
byId('toggle-source').addEventListener('click', event => {
  const expanded = sample.classList.toggle('expanded');
  event.currentTarget.setAttribute('aria-expanded', String(expanded));
  event.currentTarget.textContent = expanded ? 'Hide files' : 'Show files';
});
more.addEventListener('click', () => appendFindings(true));
displaySource('sample-template', 'template-', template);
displaySource('sample-env', 'settings-', scenarios.broken);
displaySource('sample-fixed', 'fixed-', scenarios.fixed);
setMode();
