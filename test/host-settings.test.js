import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('host settings distinguish a bare host from a URL or host and port', t => {
  const run = value => policyFixture(t, 'SMTP_HOST=', "SMTP_HOST='" + value + "'", { types: { SMTP_HOST: 'host' } });
  for (const host of ['localhost', 'MAIL.example.test.', 'docker-mail', '192.0.2.1', '2001:db8::1', 'xn--caf-dma.test']) {
    assert.equal(run(host)().exitCode, 0);
  }
  for (const invalid of ['http://mail.test', 'mail.test:25', '[::1]', 'fe80::1%eth0', '256.1.2.3', '01.2.3.4',
    ' user.test', '-bad.test', 'bad-.test', 'a..test', 'café.test', 'x'.repeat(64) + '.test']) {
    const report = run(invalid)('--format', 'json', '--explain', 'on');
    assert.equal(report.exitCode, 1, invalid);
    const [finding] = JSON.parse(report.output).findings;
    assert.equal(finding.expected, 'host');
    assert.match(finding.hint, /hostname or bare IP address/);
    assert.ok(!report.output.includes(invalid));
  }
});
