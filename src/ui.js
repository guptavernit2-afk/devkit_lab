import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { inspectSettings } from './check.js';
import { explainFindings } from './hints.js';
import { findingMessage } from './finding-message.js';

const localHost = '127.0.0.1';
const maxBody = 5 * 1024 * 1024;
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};

function send(response, status, type, body) {
  response.writeHead(status, { ...headers, 'Content-Type': type });
  response.end(body);
}

function json(response, status, body) {
  send(response, status, 'application/json; charset=utf-8', JSON.stringify(body));
}

async function handleCheck(request, response, origin) {
  const length = Number(request.headers['content-length']);
  if (request.headers.origin !== origin || request.headers['content-type'] !== 'application/json') {
    return json(response, 403, { error: 'Open the checker from its local address.' });
  }
  if (!Number.isSafeInteger(length) || length < 1 || length > maxBody) {
    return json(response, 413, { error: 'Select smaller files and try again.' });
  }
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (!input || typeof input.example !== 'string' || typeof input.actual !== 'string'
      || (input.overlay !== undefined && typeof input.overlay !== 'string')) {
      return json(response, 400, { error: 'Select a template and an actual settings file.' });
    }
    const report = inspectSettings(input.example, input.actual, {
      overlayText: input.overlay,
      extras: input.strict === true,
      references: input.references === true,
      explain: true,
    });
    const findings = explainFindings(report.findings).map(finding => ({
      message: findingMessage(finding), hint: finding.hint,
    }));
    return json(response, 200, { required: report.required, findings });
  } catch {
    return json(response, 400, { error: 'Could not check these inputs. Choose UTF-8 settings files and try again.' });
  }
}

export function startUi() {
  const assets = new Map([
    ['/', ['index.html', 'text/html']],
    ['/app.js', ['app.js', 'text/javascript']],
    ['/style.css', ['style.css', 'text/css']],
  ].map(([route, [file, type]]) => [route, {
    type: type + '; charset=utf-8', body: readFileSync(new URL('../ui/' + file, import.meta.url)),
  }]));
  const server = createServer({ requestTimeout: 10_000, headersTimeout: 5_000, keepAliveTimeout: 1_000 }, (request, response) => {
    const host = localHost + ':' + server.address().port;
    if (request.headers.host !== host) return json(response, 403, { error: 'Use the local checker address.' });
    if (request.method === 'POST' && request.url === '/check') {
      void handleCheck(request, response, 'http://' + host);
      return;
    }
    const asset = request.method === 'GET' && assets.get(request.url);
    if (asset) return send(response, 200, asset.type, asset.body);
    return json(response, 404, { error: 'This page does not exist.' });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, localHost, () => {
      server.removeListener('error', reject);
      resolve({ server, url: 'http://' + localHost + ':' + server.address().port });
    });
  });
}

export async function uiCommand(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    return 'Usage: devkit ui\nStart a local browser interface. Press Ctrl+C to stop it.';
  }
  if (args.length) throw new Error('Usage: devkit ui');
  const { url } = await startUi();
  return 'Open the setup checker at ' + url + '\nPress Ctrl+C to stop.';
}
