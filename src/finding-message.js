export function formatFindingLines(finding) {
  if (finding.locations) return finding.locations.map(({ role, line }) => `${role}:${line}`).join(', ');
  return finding.lines?.join(', ') ?? finding.line;
}

export function formatTriggerLocation(finding) {
  const location = finding.triggerLocation;
  return location ? ` (${location.role} line ${location.line})` : '';
}

export function findingMessage(finding) {
  const { code, role, key, line, lines } = finding;
  if (code === 'invalid') return `INVALID ${role}: line ${line} — expected a valid KEY=value declaration.`;
  if (code === 'duplicate') return `DUPLICATE ${role}: ${key} (lines ${lines.join(', ')})`;
  if (code === 'missing') return `MISSING env: ${key}`;
  if (code === 'empty') return `EMPTY ${role}: ${key} (line ${line})`;
  if (code === 'cycle') return `CYCLE ${role}: ${key} (line ${line}) — circular setting reference.`;
  if (code === 'unsupported-reference') return `UNSUPPORTED REFERENCE ${role}: ${key} (line ${line}) — use braced names or single-quote literal text.`;
  if (code === 'profile') return `PROFILE ${role}: ${key}${line ? ` (line ${line})` : ''} — ${finding.profile} requires NODE_ENV=production and DEBUG=false when DEBUG is present.`;
  if (code === 'unexpected') return `UNEXPECTED ${role}: ${key} (line ${line}) — not declared in the example.`;
  if (code === 'unresolved') return `UNRESOLVED ${role}: ${key} (line ${line}) — a referenced setting is missing or empty.`;
  if (code === 'type') return `TYPE ${role}: ${key} (line ${line}) — expected ${finding.expected}.`;
  if (code === 'allowed') return `ALLOWED ${role}: ${key} (line ${line}) — choose a value permitted by the project policy.`;
  if (code === 'disallowed') return `DISALLOWED ${role}: ${key} (line ${line}) — blocked by project policy.`;
  if (code === 'range') return `RANGE ${role}: ${key} (line ${line}) — outside the configured numeric bounds.`;
  if (code === 'length') return `LENGTH ${role}: ${key} (line ${line}) — outside the configured text-length bounds.`;
  if (code === 'dependency') return `DEPENDENCY ${role}: ${key}${line ? ` (line ${line})` : ''} — required when ${finding.requiredBy} is configured${formatTriggerLocation(finding)}.`;
  if (code === 'boolean-dependency') return `DEPENDENCY ${role}: ${key}${line ? ` (line ${line})` : ''} — required when ${finding.requiredBy} is true${formatTriggerLocation(finding)}.`;
  if (code === 'require-any') return `REQUIRE ANY env: ${finding.keys.join(', ')} — configure at least one key from this group.`;
  if (code === 'exclusive') return `EXCLUSIVE env: ${finding.keys.join(', ')} (lines ${formatFindingLines(finding)}) — configure at most one key from this group.`;
  if (code === 'no-requirements') return 'INVALID example: no settings defined; add the required keys.';
  return 'Review the setup finding.';
}
