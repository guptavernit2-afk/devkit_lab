function cell(value) {
  return String(value ?? '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[\\|`*_[\]]/g, '\\$&').replace(/\r\n|\r|\n/g, ' ');
}

export function formatFindingLines(finding) {
  if (finding.locations) return finding.locations.map(({ role, line }) => `${role}:${line}`).join(', ');
  return finding.lines?.join(', ') ?? finding.line;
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
    const settings = finding.requiredBy ? `${keys} (required by ${finding.requiredBy})` : keys;
    lines.push(`| ${[finding.code, settings, finding.role, formatFindingLines(finding), finding.hint].map(cell).join(' | ')} |`);
  }
  lines.push('', 'Setting values and file paths are omitted.');
  return lines.join('\n');
}
