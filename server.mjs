// Guitar Player's local server. No dependencies: serves the built app and passes two
// song searches on to the web (browsers aren't allowed to ask those sites directly).
// It can also swap your songs and progress with your other computer, when you ask it to.
import { createServer, request } from 'node:http';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { networkInterfaces } from 'node:os';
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

const HEADERS = { accept: 'application/json', 'user-agent': 'guitar-player/1.0' };
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function fetchJson(target) {
  let r = await fetch(target, { signal: AbortSignal.timeout(8000), headers: HEADERS });
  // Sites turn away a request now and then, and are fine a moment later.
  for (let i = 1; i < 3 && (r.status === 403 || r.status === 429 || r.status >= 500); i++) {
    await pause(1100 * i);
    r = await fetch(target, { signal: AbortSignal.timeout(8000), headers: HEADERS });
  }
  if (!r.ok) throw new Error(`${new URL(target).host} answered ${r.status}`);
  return r.json();
}

/** Song names from MusicBrainz, a free music encyclopedia, in the shape the app expects. No cover pictures. */
async function otherSongs(q) {
  // Each word may be in the title or in the artist's name.
  const find = (q.match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => `(recording:"${w}" OR artist:"${w}")`).join(' AND ');
  const d = await fetchJson(`https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(find)}&fmt=json&limit=100`);
  const songs = new Map();
  for (const r of d.recordings ?? []) {
    const artistName = (r['artist-credit'] ?? []).map((a) => a.name + (a.joinphrase ?? '')).join('');
    if (!artistName || r.video) continue;
    const key = `${r.title}|${artistName}`.toLowerCase(), date = r['first-release-date'] ?? '';
    const s = songs.get(key) ?? { trackName: r.title, artistName, collectionName: r.releases?.[0]?.title ?? '', releaseDate: date, times: 0 };
    s.times += r.releases?.length ?? 0;
    if (date && (!s.releaseDate || date < s.releaseDate)) s.releaseDate = date;
    songs.set(key, s);
  }
  // The version everyone knows has been released far more often than any cover of it.
  const results = [...songs.values()].sort((x, y) => y.times - x.times).slice(0, 12).map((s, i) => ({ ...s, trackId: i + 1 }));
  return { results };
}

const cache = new Map();
async function api(url, res) {
  const target = upstream(url);
  if (!target) { res.writeHead(404).end(); return; }
  try {
    let body = cache.get(target);
    if (!body) {
      const songs = url.pathname === '/api/songs';
      body = JSON.stringify(await fetchJson(target).catch((e) => { if (songs) return otherSongs(url.searchParams.get('q') ?? ''); throw e; }));
      if (cache.size > 200) cache.clear();
      cache.set(target, body);
    }
    res.writeHead(200, { 'content-type': 'application/json' }).end(body);
  } catch (e) {
    console.log('Online search failed:', e.cause?.code ?? e.message);
    res.writeHead(502, { 'content-type': 'application/json' }).end('{"error":"unreachable"}');
  }
}

// ---- Joining two computers. One opens a door on the home network and shows a code; the other uses the code to come in.
// The code holds this computer's address and a one-time password. The door shuts after one visit, ten minutes, or five wrong tries.
const JOIN_PORT = Number(process.env.JOIN_PORT) || 5161, LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', MOST = 600e6;
let door = null;
const toCode = (ip, secret) => {
  let n = (BigInt(ip.split('.').reduce((s, x) => s * 256 + +x, 0)) << 28n) | BigInt(secret), out = '';
  for (let i = 0; i < 12; i++) { out = LETTERS[Number(n & 31n)] + out; n >>= 5n; }
  return out.match(/.{4}/g).join('-');
};
const fromCode = (code) => {
  const c = code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (c.length !== 12 || [...c].some((x) => !LETTERS.includes(x))) return null;
  const n = [...c].reduce((s, x) => s * 32n + BigInt(LETTERS.indexOf(x)), 0n), ip = Number(n >> 28n);
  return { ip: [24, 16, 8, 0].map((s) => (ip >>> s) & 255).join('.'), secret: Number(n & 0xfffffffn) };
};
/** Addresses only used inside homes and offices. The app never calls anywhere else with your songs. */
const atHome = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
function myAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) for (const a of list ?? []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal && atHome(a.address)) out.push({ ip: a.address, odd: /docker|veth|virtual|vmware|vbox|vEthernet|wsl|br-|tun|tap|tailscale/i.test(name) || a.address.startsWith('169.254.') });
  return out.sort((a, b) => a.odd - b.odd || b.ip.startsWith('192.168.') - a.ip.startsWith('192.168.')).map((a) => a.ip).slice(0, 3);
}
const readBody = (stream) => new Promise((ok, no) => {
  const parts = []; let size = 0;
  stream.on('data', (d) => { size += d.length; if (size > MOST) { stream.destroy(); no(new Error('too big')); } else parts.push(d); });
  stream.on('end', () => ok(Buffer.concat(parts))); stream.on('error', no); stream.on('aborted', () => no(new Error('cut off')));
});
const shut = () => { if (!door) return; clearTimeout(door.timer); door.server.close(); door.server.closeIdleConnections?.(); if (door.state === 'waiting') door.state = 'closed'; };
const answer = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(Buffer.isBuffer(body) ? body : JSON.stringify(body)); };

async function joinApi(url, req, res) {
  // Other web pages can't send this header here, and a made-up site name pointing at this computer is turned away.
  if (req.headers['x-guitar-player'] !== '1' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return void answer(res, 403, { error: 'Not allowed.' });
  const what = url.pathname.slice('/api/join/'.length);
  try {
    if (what === 'open' && req.method === 'POST') {
      const mine = await readBody(req), ips = myAddresses();
      if (!ips.length) return void answer(res, 409, { error: 'This computer isn’t on a home network. Connect to the same Wi-Fi as the other one, or use a backup file.' });
      shut();
      const secret = randomInt(2 ** 28), want = Buffer.from(String(secret).padStart(9, '0')), d = { state: 'waiting', got: null, tries: 0, server: null, timer: null };
      d.server = createServer(async (r, s) => {
        const said = Buffer.from(String(r.headers['x-code'] ?? ''));
        if (r.method !== 'POST' || r.url !== '/swap' || d.state !== 'waiting') { s.writeHead(404).end(); return; }
        if (said.length !== want.length || !timingSafeEqual(said, want)) { s.writeHead(403).end(); if (++d.tries >= 5) shut(); return; }
        d.state = 'busy';
        try { d.got = await readBody(r); d.state = 'done'; s.writeHead(200, { 'content-type': 'application/json', connection: 'close' }).end(mine, shut); } catch { d.state = 'waiting'; s.destroy(); }
      });
      await new Promise((ok, no) => { d.server.once('error', no); d.server.listen(JOIN_PORT, '0.0.0.0', ok); });
      d.timer = setTimeout(shut, 10 * 60e3); d.timer.unref();
      door = d;
      return void answer(res, 200, { codes: ips.map((ip) => toCode(ip, secret)) });
    }
    if (what === 'state') return void answer(res, 200, { state: door?.state === 'busy' ? 'waiting' : door?.state ?? 'closed' });
    if (what === 'got' && door?.got) { const body = door.got; door = null; return void answer(res, 200, body); }
    if (what === 'close') { shut(); door = null; return void answer(res, 200, {}); }
    if (what === 'with' && req.method === 'POST') {
      const mine = await readBody(req), to = fromCode(url.searchParams.get('code') ?? '');
      if (!to || !atHome(to.ip)) return void answer(res, 400, { error: 'That code doesn’t look right. It’s 12 letters and numbers.' });
      const theirs = await new Promise((ok, no) => {
        const q = request({ host: to.ip, port: JOIN_PORT, path: '/swap', method: 'POST', headers: { 'x-code': String(to.secret).padStart(9, '0'), 'content-length': mine.length } }, (r) => { if (r.statusCode === 200) readBody(r).then(ok, no); else { r.resume(); no(new Error(`status ${r.statusCode}`)); } });
        q.setTimeout(8000, () => { if (!q.socket || q.socket.connecting) q.destroy(new Error('no answer')); });
        q.on('error', no); q.end(mine);
      });
      return void answer(res, 200, theirs);
    }
    answer(res, 404, { error: 'Nothing here.' });
  } catch (e) {
    console.log('Joining failed:', e.code ?? e.message);
    answer(res, 502, { error: e.code === 'EADDRINUSE' ? 'Something else on this computer is in the way. Show the code on the other computer instead.' : /status 40/.test(e.message) ? 'The other computer said no. The code may have run out. Make a new one there.' : 'Couldn’t reach the other computer. Check that both are on the same Wi-Fi. If the other one runs Windows and asked about Node.js, choose Allow, or show the code on this one instead.' });
  }
}

const server = createServer((req, res) => {
  let url;
  try { url = new URL(`http://localhost${req.url}`); } catch { res.writeHead(400).end(); return; }
  if (url.pathname.startsWith('/api/join/')) return void joinApi(url, req, res);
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
  createReadStream(path).on('error', () => res.destroy()).pipe(res);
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
// Only this computer can reach the app itself.
server.listen(port, 'localhost', () => {
  console.log(`\n  Guitar Player is running at ${address}\n  Leave this window open while you play. Close it to stop.\n`);
  open();
});
