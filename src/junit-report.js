import { findingMessage } from './finding-message.js';

function xmlText(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function junitReport(findings, templateOnly = false) {
  const name = templateOnly ? 'Settings template check' : 'Project setup check';
  const failures = findings.length ? 1 : 0;
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<testsuites>',
    `  <testsuite name="devkit-lab" tests="1" failures="${failures}" errors="0" skipped="0">`];
  const testcase = `    <testcase classname="devkit-lab" name="${name}"`;
  if (failures) {
    const messages = findings.map(finding => findingMessage(finding) + (finding.hint ? '\n  Fix: ' + finding.hint : ''));
    lines.push(testcase + '>', `      <failure message="${findings.length} setup finding(s)">${xmlText(messages.join('\n'))}</failure>`, '    </testcase>');
  } else {
    lines.push(testcase + '/>');
  }
  return [...lines, '  </testsuite>', '</testsuites>'].join('\n');
}
