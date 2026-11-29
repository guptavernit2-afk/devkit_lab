import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { uiFiles } from './ui-files.js';

const localHost = '127.0.0.1';
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};

export function startUi() {
  const assets = new Map(uiFiles.map(([route, source, type]) => ['/' + route, {
    type: type.startsWith('text/') ? type + '; charset=utf-8' : type,
    body: readFileSync(new URL('../' + source, import.meta.url)),
  }]));
  const server = createServer((request, response) => {
    const host = localHost + ':' + server.address().port;
    if (request.headers.host !== host) {
      response.writeHead(403, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Use the local checker address.');
      return;
    }
    const route = request.url === '/' ? '/index.html' : request.url;
    const asset = request.method === 'GET' && assets.get(route);
    response.writeHead(asset ? 200 : 404, { ...headers, 'Content-Type': asset ? asset.type : 'text/plain; charset=utf-8' });
    response.end(asset ? asset.body : 'This page does not exist.');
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
