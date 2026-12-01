// Go Ahead – local server (no dependencies).
// Usage, from inside "MVP screen":
//   node server.mjs                              whole Wi-Fi, port 3000
//   HOST=127.0.0.1 PORT=8080 node server.mjs     this Mac only
//
// Serves the prototype and keeps ONE shared video clock that every screen follows:
//   GET  /               role picker (Control · Central screen · Windshield)
//   GET  /control        control panel      GET /central-screen   car screen      GET /windshield   video
//   GET  /mixd           all three on one screen (Control left, Windshield top right, Central screen bottom right)
//   GET  /ws             WebSocket: scenario + clock + speed + guidance level … (?role=control|central|windshield)
//                        Used instead of /events: browsers open at most 6 HTTP connections per server, shared by all
//                        tabs, and every page keeps one open for the events; WebSockets don't count towards that limit,
//                        so commands and videos always find a free connection (with Control + Windshield + Mixd open the
//                        Control's commands used to get stuck)
//   GET  /events         the same as Server-Sent Events (fallback for browsers without WebSocket)
//   POST /cmd            { cmd: select|next|prev|play|pause|level|seek|speed|theme|smart|sound|reset, ... }
//   GET  /status         state, connected screens and LAN addresses (JSON)
//   GET  /songs          the music files in sound/song (JSON)
//
// Every scenario is its own clip: the clock is the time inside the selected scenario's clip. Play/pause, Prev/Next jump
// between its steps, speed 1x/2x/5x; at the end of the scenario it stops.
// An "interactive" scenario (Start, route choice) has no timeline: its clock stays at 0 (the windshield video stays still)
// and the Central screen is explored freely; "reset" puts it back to the start (Where to?) on every Central screen.
// "theme" (dark | light) is the colour theme of the Central screen and the Control.
//
// The timeline the pages read (GET /data/timeline.json) is built here from the readable files
// (public/data/settings.json, public/data/scenarios/S*.json, public/sound/audio/voice-*.json; see lib/timeline.mjs)
// and rebuilt as soon as one of them changes: edit, reload the pages, no restart needed.

import http from 'node:http';
import { createHash } from 'node:crypto';
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { timelineCached } from './lib/timeline.mjs';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0'; // 127.0.0.1 = reachable only from this Mac
const LOCAL_ONLY = HOST === '127.0.0.1' || HOST === 'localhost';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'); // everything the browser sees lives in public/

// ───────────────────────── scenarios
let TL;
try { TL = timelineCached(ROOT); } catch (e) { console.error('Cannot build the timeline:', e.message); process.exit(1); }
const tl = () => { try { TL = timelineCached(ROOT); } catch (e) { console.error('Timeline error (keeping the last good one):', e.message); } return TL; };
const SCN = () => tl().scenarios;
const SPEEDS = () => tl().speeds || [1, 2, 5];
const EPS = 0.05;

// smart = the Windshield shows the smart-glasses clip of the scenario (switchable at any moment, the clock goes on);
// soundId = the Control that plays the sound (music, voice, dings): the one where Sound was last turned on, null = none
const state = { s: 0, level: 3, speed: 1, theme: 'dark', smart: false, soundId: null, reset: 0, seq: 0, clock: { t: 0, at: Date.now(), playing: false, rate: 1 } };
const dur = () => SCN()[state.s].duration;
const steps = () => SCN()[state.s].steps;
const nowT = () => { const c = state.clock; return c.playing ? c.t + ((Date.now() - c.at) / 1000) * c.rate : c.t; };
function setClock(t, playing) {
  t = Math.max(0, Math.min(dur(), t));
  state.clock = { t, at: Date.now(), playing: playing && t < dur() - 1e-3, rate: state.speed };
}

// ───────────────────────── clients
const clients = new Set(); // { res, role }
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}
const counts = () => { const c = {}; for (const cl of clients) c[cl.role] = (c[cl.role] || 0) + 1; return c; };
// "rev" changes whenever a page, script, style or data file changes: every open page then reloads itself, so no screen
// keeps running old code or old data (e.g. a Windshield opened before a voice line was replaced). Videos/songs excluded.
let revCache = { at: 0, rev: '' };
function rev() {
  if (Date.now() - revCache.at < 1000) return revCache.rev;
  let latest = 0;
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'video' || e.name === 'song') continue;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.(html|js|css|json|geojson|mp3)$/.test(e.name)) latest = Math.max(latest, statSync(f).mtimeMs);
    }
  };
  try { walk(ROOT); walk(path.join(path.dirname(ROOT), 'lib')); } catch { /* keep the last one */ }
  revCache = { at: Date.now(), rev: String(Math.round(latest)) };
  return revCache.rev;
}
const snapshot = () => ({ type: 'clock', s: state.s, clock: state.clock, level: state.level, speed: state.speed, theme: state.theme, smart: state.smart, soundId: state.soundId, reset: state.reset, interactive: !!SCN()[state.s].interactive, seq: state.seq, rev: rev(), serverNow: Date.now() });
function send(cl, obj) { cl.send(JSON.stringify(obj)); }
function broadcast(obj) { for (const cl of clients) send(cl, obj); }
function publish() { state.seq += 1; broadcast(snapshot()); }
// screens running an older page than the newest one connected (opened before an update): the Control warns
const stale = () => { const vs = [...clients].map((c) => (c.v === 'old' ? 0 : Number(c.v) || 0)), top = Math.max(0, ...vs); return vs.filter((v) => v < top).length; };
const presence = () => broadcast({ type: 'presence', counts: { ...counts(), stale: stale() } });
let nextId = 1;

// When a project file changes, tell every screen right away (they reload themselves).
let lastRev = rev();
setInterval(() => { const r = rev(); if (r !== lastRev) { lastRev = r; publish(); } }, 2000);

// At the end of the clip the clock stops.
setInterval(() => {
  if (state.clock.playing && nowT() >= dur()) { state.clock = { t: dur(), at: Date.now(), playing: false, rate: state.speed }; publish(); }
}, 40);

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function applyCmd(m) {
  if (!m || typeof m.cmd !== 'string') return false;
  const cur = nowT(), playing = state.clock.playing;
  // Start (interactive): no timeline, the clock never moves
  if (SCN()[state.s].interactive && ['next', 'prev', 'play', 'seek'].includes(m.cmd)) return true;
  switch (m.cmd) {
    case 'select': // load a scenario, at the start of its clip, paused
      if (!int(m.s, 0, SCN().length - 1)) return false;
      state.s = m.s; setClock(0, false); break;
    case 'next': { // jump to the next step (keeps playing or paused)
      const k = steps().find((t) => t > cur + EPS);
      if (k == null) setClock(dur(), false); else setClock(k, playing);
      break;
    }
    case 'prev': { // back to the start of this step, or to the previous one if just past it
      const k = [...steps()].reverse().find((t) => t < cur - 0.5);
      setClock(k == null ? 0 : k, playing); break;
    }
    case 'play':
      if (playing) return true;
      setClock(cur >= dur() - EPS ? 0 : cur, true); break; // at the end: start again
    case 'pause': setClock(cur, false); break;
    case 'level': if (!int(m.level, 1, 3)) return false; state.level = m.level; break;
    case 'seek': // anywhere on the scenario's timeline (Control)
      if (typeof m.t !== 'number' || !Number.isFinite(m.t)) return false;
      setClock(m.t, playing); break;
    case 'speed':
      if (!SPEEDS().includes(m.speed)) return false;
      state.speed = m.speed; setClock(cur, playing); break;
    case 'theme': if (!['dark', 'light'].includes(m.theme)) return false; state.theme = m.theme; break;
    case 'smart': if (typeof m.on !== 'boolean') return false; state.smart = m.on; break; // Windshield: smart glasses or not
    case 'sound': // this Control plays the sound (id = its client id), or none (id null)
      if (m.id !== null && !int(m.id, 1, nextId)) return false;
      state.soundId = m.id; break;
    case 'reset': state.reset += 1; setClock(0, false); break; // Start back to "Where to?"
    default: return false;
  }
  publish();
  return true;
}

// ───────────────────────── http
const ROUTES = { '/': 'index.html', '/control': 'control.html', '/central-screen': 'central-screen.html', '/cluster': 'central-screen.html', '/windshield': 'windshield.html', '/mixd': 'mixd.html', '/mixed': 'mixd.html' };
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon',
};

// a screen connected (WebSocket or Server-Sent Events): it gets its id, the state, and everyone gets the new presence
function addClient(url, sendText) {
  const client = { send: sendText, role: (url.searchParams.get('role') || 'unknown').slice(0, 24), id: nextId++, v: (url.searchParams.get('v') || 'old').slice(0, 8) };
  clients.add(client);
  send(client, { type: 'hello', id: client.id });
  send(client, snapshot());
  presence();
  return client;
}
function dropClient(client) {
  if (!clients.delete(client)) return;
  presence();
  if (state.soundId === client.id) { state.soundId = null; publish(); }
}

// ───────────────────────── WebSocket (minimal, server → page only: text frames out, pings; incoming frames ignored)
function wsFrame(payload, opcode = 0x1) {
  const data = Buffer.from(payload), n = data.length;
  const head = n < 126 ? Buffer.from([0x80 | opcode, n])
    : n < 65536 ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
    : (() => { const h = Buffer.alloc(10); h[0] = 0x80 | opcode; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); return h; })();
  return Buffer.concat([head, data]);
}
function wsUpgrade(req, socket) {
  const url = new URL(req.url, 'http://local');
  const key = req.headers['sec-websocket-key'];
  if (url.pathname !== '/ws' || !key) { socket.destroy(); return; }
  const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  let open = true;
  const client = addClient(url, (s) => { if (open) socket.write(wsFrame(s)); });
  const ping = setInterval(() => { if (open) socket.write(wsFrame('', 0x9)); }, 15000); // the browser answers by itself
  const close = () => { if (!open) return; open = false; clearInterval(ping); dropClient(client); socket.destroy(); };
  socket.on('data', (d) => { if ((d[0] & 0x0f) === 0x8) close(); }); // close frame from the page
  socket.on('close', close); socket.on('end', close); socket.on('error', close);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const p = url.pathname;

  if (p === '/events' && req.method === 'GET') { // fallback; the pages use /ws (see the top of this file)
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    const client = addClient(url, (s) => res.write(`data: ${s}\n\n`));
    req.on('close', () => { clearInterval(ping); dropClient(client); });
    return;
  }

  if (p === '/cmd' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let ok = false;
      try { ok = applyCmd(JSON.parse(body)); } catch { ok = false; }
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok }));
    });
    return;
  }

  if (p === '/data/timeline.json') { // built from the scenario files (see lib/timeline.mjs)
    try {
      const body = JSON.stringify(timelineCached(ROOT));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(body);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Timeline error: ' + e.message);
    }
    return;
  }

  if (p === '/songs') { // the music in sound/song (drop new files there, no list to update)
    let list = [];
    try { list = (await readdir(path.join(ROOT, 'sound', 'song'))).filter((f) => /\.(mp3|m4a|wav)$/i.test(f) && !f.startsWith('.')).sort(); } catch { /* none */ }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(list.map((f) => 'sound/song/' + encodeURIComponent(f))));
    return;
  }

  if (p === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ...snapshot(), now: nowT(), screens: counts(), versions: [...clients].map((c) => `${c.role} v${c.v}`), addresses: LOCAL_ONLY ? [] : lanAddresses().map((a) => `http://${a}:${PORT}`) }));
    return;
  }

  // static files, streamed, with byte ranges (needed to seek in videos, Safari requires it)
  const rel = ROUTES[p] || decodeURIComponent(p).replace(/^\/+/, '');
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\./.test(path.relative(ROOT, file))) { res.writeHead(403); res.end(); return; }
  let info;
  try { info = await stat(file); if (!info.isFile()) throw new Error('not a file'); } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
  }
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    let start = range[1] === '' ? info.size - Number(range[2]) : Number(range[1]);
    let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : info.size - 1;
    start = Math.max(0, start); end = Math.min(end, info.size - 1);
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }); res.end(); return; }
    res.writeHead(206, { 'Content-Type': type, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file).pipe(res);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`Port ${PORT} is already in use: the Go Ahead server is probably already running → open http://localhost:${PORT}`);
    console.log(`(to stop it: lsof -ti tcp:${PORT} | xargs kill)`);
    process.exit(0);
  }
  throw e;
});
server.on('upgrade', wsUpgrade);
server.listen(PORT, HOST, () => {
  console.log(`Go Ahead server running on port ${PORT}${LOCAL_ONLY ? ' (this Mac only)' : ''}`);
  console.log(`  this Mac:      http://localhost:${PORT}`);
  if (!LOCAL_ONLY) for (const a of lanAddresses()) console.log(`  other devices: http://${a}:${PORT}`);
});
