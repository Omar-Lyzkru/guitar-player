// Guitar Player's local server. No dependencies: serves the built app and passes two
// song searches on to the web (browsers aren't allowed to ask those sites directly).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const port = Number(process.env.PORT) || 5151;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.otf': 'font/otf', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm', '.txt': 'text/plain',
};

const upstream = (url) => {
  const q = encodeURIComponent((url.searchParams.get('q') ?? '').slice(0, 100));
  if (url.pathname === '/api/tunes') return `https://thesession.org/tunes/search?q=${q}&format=json&perpage=12`;
  const tune = /^\/api\/tune\/(\d{1,8})$/.exec(url.pathname);
  if (tune) return `https://thesession.org/tunes/${tune[1]}?format=json`;
  if (url.pathname === '/api/songs') return `https://itunes.apple.com/search?term=${q}&entity=song&limit=12`;
  return null;
};

const cache = new Map();
async function api(url, res) {
  const target = upstream(url);
  if (!target) { res.writeHead(404).end(); return; }
  try {
    let body = cache.get(target);
    if (!body) {
      const ask = () => fetch(target, { signal: AbortSignal.timeout(10000), headers: { accept: 'application/json', 'user-agent': 'guitar-player/1.0' } });
      let r = await ask();
      // The song lookup turns away a request now and then, and is fine a moment later.
      for (let i = 1; i < 4 && (r.status === 403 || r.status === 429 || r.status >= 500); i++) { await new Promise((ok) => setTimeout(ok, 400 * i)); r = await ask(); }
      if (!r.ok) throw new Error(`${new URL(target).host} answered ${r.status}`);
      body = JSON.stringify(await r.json());
      if (cache.size > 200) cache.clear();
      cache.set(target, body);
    }
    res.writeHead(200, { 'content-type': 'application/json' }).end(body);
  } catch (e) {
    console.log('Online search failed:', e.cause?.code ?? e.message);
    res.writeHead(502, { 'content-type': 'application/json' }).end('{"error":"unreachable"}');
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return void api(url, res);
  let path;
  try { path = normalize(join(root, decodeURIComponent(url.pathname))); } catch { res.writeHead(400).end(); return; }
  if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, {
    'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'content-length': statSync(path).size,
    'cache-control': path.includes(`${sep}assets${sep}`) ? 'max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(path).pipe(res);
});

const address = `http://localhost:${port}`;
const open = () => {
  if (process.env.NO_OPEN) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', address]] : process.platform === 'darwin' ? ['open', [address]] : ['xdg-open', [address]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`Guitar Player is already running at ${address}`);
  open();
});
// Only this computer can reach it.
server.listen(port, 'localhost', () => {
  console.log(`\n  Guitar Player is running at ${address}\n  Leave this window open while you play. Close it to stop.\n`);
  open();
});
