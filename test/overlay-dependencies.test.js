import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { findingMessage } from '../src/finding-message.js';
import { markdownReport } from '../src/markdown-report.js';

test('missing companions point to the effective trigger in an overlay', () => {
  const template = 'EMAIL_ENABLED=\nSMTP_HOST=';
  const policy = { optional: ['SMTP_HOST'], types: new Map([['EMAIL_ENABLED', 'boolean']]),
    requiresWhenTrue: new Map([['EMAIL_ENABLED', ['SMTP_HOST']]]) };
  const report = inspectSettings(template, 'EMAIL_ENABLED=false', {
    ...policy, overlayText: '# Deployment override\nEMAIL_ENABLED=true',
  });
  assert.deepEqual(report.findings, [{
    code: 'boolean-dependency', role: 'env', key: 'SMTP_HOST', requiredBy: 'EMAIL_ENABLED',
    triggerLocation: { role: 'overlay', line: 2 },
  }]);
  assert.match(findingMessage(report.findings[0]), /required when EMAIL_ENABLED is true \(overlay line 2\)/);
  assert.match(markdownReport(report), /overlay line 2/);
  const base = inspectSettings(template, 'EMAIL_ENABLED=true', policy);
  assert.ok(!Object.hasOwn(base.findings[0], 'triggerLocation'));
});
