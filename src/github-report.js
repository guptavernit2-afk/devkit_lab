import { reportMessage } from './report-message.js';

function escapeMessage(message) {
  return message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export function githubReport(findings, templateOnly, prefix = '') {
  const title = templateOnly ? 'devkit-lab template check' : 'devkit-lab setup check';
  if (!findings.length) return title + ' passed.';
  const annotations = findings.map(finding => {
    const message = reportMessage(finding) + (finding.hint ? ' Fix: ' + finding.hint : '');
    if (finding.code === 'undeclared') {
      const path = [prefix.replaceAll('\\', '/'), finding.file].filter(Boolean).join('/');
      const file = escapeMessage(path).replace(/:/g, '%3A').replace(/,/g, '%2C');
      return '::error file=' + file + ',line=' + finding.line + ',title=' + title + '::' + escapeMessage(message);
    }
    return '::error title=' + title + '::' + escapeMessage(message);
  });
  return annotations.join('\n');
}
