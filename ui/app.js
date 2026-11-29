const form = document.querySelector('#check-form');
const status = document.querySelector('#status');
const findings = document.querySelector('#findings');
const run = document.querySelector('#run');
const demo = document.querySelector('#demo');

async function readField(id) {
  const file = document.querySelector('#' + id).files[0];
  if (!file) return undefined;
  if (file.size > 256 * 1024) throw new Error('Choose files up to 256 KiB each.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error('Choose valid UTF-8 settings files.');
  }
}

function show(report) {
  const count = report.findings.length;
  status.dataset.state = count ? 'findings' : 'pass';
  status.textContent = count
    ? count + (count === 1 ? ' issue found' : ' issues found')
    : 'Passed · ' + report.required + ' required settings';
  for (const finding of report.findings) {
    const item = document.createElement('li');
    const message = document.createElement('strong');
    const hint = document.createElement('p');
    message.textContent = finding.message;
    hint.textContent = finding.hint;
    item.append(message, hint);
    findings.append(item);
  }
}

async function check(useDemo) {
  run.disabled = true;
  demo.disabled = true;
  findings.replaceChildren();
  status.dataset.state = 'idle';
  status.textContent = 'Checking settings…';
  try {
    const input = useDemo
      ? { example: 'API_PORT=\nMAIL_HOST=\nMODE=', actual: 'api_port=3000\nMAIL_HOST=',
          overlay: 'MODE=production', strict: true }
      : {
          example: await readField('example'),
          actual: await readField('actual'),
          overlay: await readField('overlay'),
          strict: document.querySelector('#strict').checked,
          references: document.querySelector('#references').checked,
        };
    let response;
    try {
      response = await fetch('/check', {
        method: 'POST', mode: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
    } catch {
      throw new Error('The local checker stopped responding. Restart devkit ui and try again.');
    }
    const report = await response.json();
    if (!response.ok) throw new Error(report.error);
    show(report);
  } catch (error) {
    status.dataset.state = 'findings';
    status.textContent = error.message;
  } finally {
    run.disabled = false;
    demo.disabled = false;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void check(false);
});
demo.addEventListener('click', () => void check(true));
