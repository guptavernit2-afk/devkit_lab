import { findingMessage } from './finding-message.js';

function escapeMessage(message) {
  return message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function githubReport(findings, templateOnly) {
  const title = templateOnly ? 'devkit-lab template check' : 'devkit-lab setup check';
  if (!findings.length) return title + ' passed.';
  const annotations = findings.map(finding => {
    const message = findingMessage(finding) + (finding.hint ? ' Fix: ' + finding.hint : '');
    return '::error title=' + title + '::' + escapeMessage(message);
  });
  return annotations.join('\n');
}
