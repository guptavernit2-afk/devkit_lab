import { formatFindingLines, formatTriggerLocation } from './finding-message.js';

function cell(value) {
  return String(value ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[\\|`*_[\]]/g, '\\$&').replace(/\r\n|\r|\n/g, ' ');
}

export function markdownReport(report, templateOnly = false) {
  const heading = templateOnly ? '# Settings template check' : '# Project setup check';
  const requiredLabel = templateOnly ? 'Required settings declared' : 'Required settings';
  const lines = [heading, '', `**Status:** ${report.findings.length ? 'FAIL' : 'PASS'}`,
    `**${requiredLabel}:** ${report.required}`, `**Issues:** ${report.findings.length}`, ''];
  if (!report.findings.length) return [...lines, 'No findings.'].join('\n');
  lines.push('| Issue | Settings | File | Lines | Guidance |', '| --- | --- | --- | --- | --- |');
  for (const finding of report.findings) {
    const keys = finding.keys?.join(', ') ?? finding.key;
    const settings = finding.requiredBy ? `${keys} (required by ${finding.requiredBy})${formatTriggerLocation(finding)}` : keys;
    lines.push(`| ${[finding.code, settings, finding.file ?? finding.role, formatFindingLines(finding), finding.hint].map(cell).join(' | ')} |`);
  }
  lines.push('', report.findings.some(f => f.file) ? 'Source paths are relative to the project. Setting values are omitted.' : 'Setting values and file paths are omitted.');
  return lines.join('\n');
}
