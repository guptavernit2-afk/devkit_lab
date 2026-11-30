import { findingMessage } from './finding-message.js';

export function reportMessage(finding) {
  if (finding.code === 'undeclared') {
    return `UNDECLARED ${finding.key} (${finding.file}:${finding.line}) — add this key to the template.`;
  }
  return findingMessage(finding);
}
