const hints = {
  'boolean-dependency': 'Configure the companion setting, or set the feature flag to false if the feature is disabled.',
  'require-any': 'Supply a non-blank value for at least one of the listed settings.',
  exclusive: 'Keep at most one non-blank setting from this policy group; remove unused alternatives rather than leaving empty declarations.',
  dependency: 'Configure the required companion setting, or remove the triggering setting if the integration is unused.',
  length: 'Adjust this setting to the policy\'s inclusive character-count bounds; Unicode code points are counted, not bytes.',
  range: 'Choose an integer within this key\'s inclusive min/max bounds in the policy file.',
  invalid: 'Use KEY=value syntax; close quotes and keep trailing text in a comment.',
  duplicate: 'Keep one declaration for this key in the indicated file.',
  missing: 'Add this key to the actual settings file, or mark it optional in the policy if the app permits omission.',
  empty: 'Supply a non-blank value; optional settings must still be non-empty when present.',
  cycle: 'Remove a circular dependency by replacing a reference with a literal or an independent setting.',
  'unsupported-reference': 'Use ${NAME} references; single-quote text that should remain literal.',
  unresolved: 'Define every referenced key with a non-blank value in the actual settings file; shell variables are not consulted.',
  unexpected: 'Correct a misspelled name, remove the unused key, or declare the intended key in the example.',
  allowed: 'Choose an exact, case-sensitive value from this key\'s allowed list in the policy file.',
  disallowed: 'Replace this setting with a value permitted for this deployment.',
  profile: 'For node-production, set NODE_ENV to production and set DEBUG to false if present.',
  'no-requirements': 'Add at least one KEY=value declaration to the example file.',
};
const typeHints = {
  'redis-url': 'Use a redis:// or rediss:// URL with a host and optional port and database number.',
  duration: 'Use a whole number followed by ms, s, m, h, or d. The duration must fit in a safe integer number of milliseconds.',
  host: 'Use a hostname or bare IP address without a scheme, path, port, brackets, or spaces.',
  'json-array': 'Use a JSON array with brackets. Single-quote the dotenv value to preserve the JSON quotes and backslashes.',
  'json-object': 'Use a JSON object with braces. Single-quote the dotenv value to preserve the JSON quotes and backslashes.',
  json: 'Use valid JSON; single-quote the dotenv value to preserve JSON quotes and backslashes. This checks syntax only.',
  integer: 'Use a decimal integer from -9007199254740991 to 9007199254740991, without a plus sign, leading zeros, or exponent notation.',
  boolean: 'Use the literal true or false, in lowercase.',
  port: 'Use a decimal integer from 1 to 65535 without leading zeros.',
  'http-url': 'Use an absolute HTTP/HTTPS URL without whitespace, credentials, or interpolation.',
};

const invalidHints = {
  declaration: 'Use KEY=value. Start the name with an ASCII letter or underscore, and use only letters, digits, or underscores after that.',
  'unclosed-quote': 'Close the quoted value with the matching quote. An open quote continues across physical lines.',
  'trailing-text': 'After a quoted value, remove trailing text or begin a comment with #.',
  backtick: 'Use single or double quotes for dotenv values. Backtick quoting is unsupported.',
};

export function explainFindings(findings) {
  const groups = new Map();
  for (const finding of findings) {
    if (finding.code !== 'missing' && finding.code !== 'unexpected') continue;
    const folded = finding.key.toLowerCase();
    if (!groups.has(folded)) groups.set(folded, { missing: [], unexpected: [] });
    groups.get(folded)[finding.code].push(finding);
  }

  const caseHints = new Map();
  for (const { missing, unexpected } of groups.values()) {
    if (missing.length !== 1 || unexpected.length !== 1) continue;
    const [expected] = missing;
    const [actual] = unexpected;
    caseHints.set(expected, `${actual.key} on ${actual.role} line ${actual.line} differs only in capitalization. If it is the intended setting, call it ${expected.key}.`);
    caseHints.set(actual, `If this setting is intended to supply ${expected.key}, match the capitalization in the example.`);
  }

  return findings.map(finding => ({ ...finding, hint: finding.hint ?? caseHints.get(finding) ?? findingHint(finding) }));
}

const referenceHints = {
  missing: 'Declare the missing referenced settings in the actual configuration. Shell variables are ignored.',
  blank: 'Fill in the referenced settings that are blank. A declaration alone cannot supply a reference.',
  'missing-and-blank': 'Add missing referenced settings and fill in the blank ones. Shell variables are ignored.',
};

export function findingHint(finding, reason) {
  if (finding.code === 'unresolved' && reason) return referenceHints[reason] ?? hints.unresolved;
  if (finding.code === 'invalid' && reason) return invalidHints[reason] ?? hints.invalid;
  return finding.code === 'type' ? typeHints[finding.expected] ?? 'Check the declared type rule.'
    : hints[finding.code] ?? 'Review the project policy and checker documentation.';
}
