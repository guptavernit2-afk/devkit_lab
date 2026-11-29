import { inspectSettings } from './settings.js';
import { explainFindings } from './hints.js';
import { findingMessage } from './finding-message.js';

export function checkBrowserInput({ example, actual, overlay, strict, references }) {
  if (typeof example !== 'string' || typeof actual !== 'string') {
    throw new Error('Select a template and an actual settings file.');
  }
  const report = inspectSettings(example, actual, {
    overlayText: overlay,
    extras: strict === true,
    references: references === true,
    explain: true,
  });
  const findings = explainFindings(report.findings).map(finding => ({
    code: finding.code, role: finding.role, key: finding.key, line: finding.line, lines: finding.lines,
    message: findingMessage(finding), hint: finding.hint,
  }));
  return { required: report.required, findings };
}
