import { inspectSettings } from './settings.js';
import { explainFindings, findingHint } from './hints.js';
import { findingMessage } from './finding-message.js';

function browserHint(finding) {
  if (finding.code === 'missing' && finding.hint === findingHint(finding)) {
    return 'Add ' + finding.key + ' to the settings or override file.';
  }
  if (finding.code === 'empty') return 'Give ' + finding.key + ' a non-blank value on this line.';
  if (finding.code === 'duplicate') return 'Keep one declaration of ' + finding.key + ' in this file.';
  return finding.hint;
}

export function checkBrowserInput({ example, actual, overlay, strict, references }) {
  if (typeof example !== 'string' || typeof actual !== 'string') {
    throw new Error('Select a template and an actual settings file.');
  }
  const report = inspectSettings(example, actual, {
    overlayText: overlay,
    extras: strict === true,
    references: references === true,
    explain: true,
    includeTemplateLocations: true,
  });
  const findings = explainFindings(report.findings).map(finding => ({
    code: finding.code, role: finding.role, key: finding.key, line: finding.line, lines: finding.lines,
    templateLine: finding.templateLine,
    message: findingMessage(finding), hint: browserHint(finding),
  }));
  return { required: report.required, findings };
}
