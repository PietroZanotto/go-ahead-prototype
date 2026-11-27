// Go Ahead – local server (no dependencies).
// Usage, from inside "MVP screen":
//   node server.mjs                              whole Wi-Fi, port 8765
//   HOST=127.0.0.1 PORT=8080 node server.mjs     this Mac only
//
// Serves the prototype and keeps ONE shared video clock that every screen follows:
//   GET  /               role picker (Control · Central screen · Windshield)
//   GET  /control        control panel      GET /central-screen   car screen      GET /windshield   video
//   GET  /mixd           all three on one screen (Control left, Windshield top right, Central screen bottom right)
//   GET  /events         Server-Sent Events: clock + mode + guidance level (?role=control|central|windshield)
//   POST /cmd            { cmd: select|next|prev|play|pause|mode|level|seek|speed, ... }
//   GET  /status         state, connected screens and LAN addresses (JSON)
//   GET  /songs          the music files in sound/song (JSON)
//
// The clock runs on the windshield video timeline (data/timeline.json): x1 inside a scenario, x5 between scenarios.
// Mode "step": the video stops at every step and waits for Next. Mode "auto": everything plays by itself.

import http from 'node:http';
import { readFileSync, createReadStream } from 'node:fs';
import { stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 8765;
const HOST = process.env.HOST || '0.0.0.0'; // 127.0.0.1 = reachable only from this Mac
const LOCAL_ONLY = HOST === '127.0.0.1' || HOST === 'localhost';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public'); // everything the browser sees lives in public/

// ───────────────────────── timeline
const TL = JSON.parse(readFileSync(path.join(ROOT, 'data/timeline.json'), 'utf8'));
const SCN = TL.scenarios;
const KEYS = SCN.flatMap((sc, s) => sc.steps.map((t, i) => ({ s, i, t }))); // every step, in time order
const END = TL.duration || SCN[SCN.length - 1].end; // the video can be played/seeked to its very end
const START = TL.start || 0; // the video starts here (earlier footage is skipped)
const EPS = 0.05;
// speed 'auto' = x1 inside a scenario, x5 between scenarios; a number forces that speed everywhere
const autoRate = (t) => (SCN.some((sc) => t >= sc.steps[0] - 1e-6 && t < sc.end - 1e-6) || t >= SCN[SCN.length - 1].end ? TL.scenarioRate : TL.transitionRate);
const rateAt = (t) => (state.speed === 'auto' ? autoRate(t) : state.speed);
const BOUNDS = [...new Set(SCN.flatMap((sc) => [sc.steps[0], sc.end]))].sort((a, b) => a - b);
const nextKey = (t) => KEYS.find((k) => k.t > t + EPS) || null;
const prevKey = (t) => [...KEYS].reverse().find((k) => k.t < t - 0.5) || KEYS[0];

const state = { mode: 'step', level: 3, speed: 'auto', seq: 0, target: null, clock: { t: START, at: Date.now(), playing: false, rate: 1 } };
const nowT = () => { const c = state.clock; return c.playing ? c.t + ((Date.now() - c.at) / 1000) * c.rate : c.t; };
function setClock(t, playing) {
  t = Math.max(START, Math.min(END, t));
  state.clock = { t, at: Date.now(), playing: playing && t < END, rate: rateAt(t + 1e-6) };
}

// ───────────────────────── clients
const clients = new Set(); // { res, role }
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}
const counts = () => { const c = {}; for (const cl of clients) c[cl.role] = (c[cl.role] || 0) + 1; return c; };
const snapshot = () => ({ type: 'clock', clock: state.clock, mode: state.mode, level: state.level, speed: state.speed, target: state.target, seq: state.seq, serverNow: Date.now() });
function send(res, obj) { res.write(`data: ${JSON.stringify(obj)}\n\n`); }
function broadcast(obj) { for (const cl of clients) send(cl.res, obj); }
function publish() { state.seq += 1; broadcast(snapshot()); }
// only one windshield plays sound (music, voice, dings): the most recently opened one; the others stay silent
const soundId = () => { let id = null; for (const cl of clients) if (cl.role === 'windshield') id = cl.id; return id; };
const presence = () => broadcast({ type: 'presence', counts: counts(), soundId: soundId() });
let nextId = 1;

// The clock changes speed at scenario boundaries and stops at the step target (step mode) or at the end.
setInterval(() => {
  let changed = false;
  for (let guard = 0; guard < 8 && state.clock.playing; guard++) {
    const c = state.clock, cur = nowT();
    const events = state.speed === 'auto' ? BOUNDS.filter((b) => b > c.t + 1e-6) : [];
    if (state.target != null && state.target > c.t + 1e-6) events.push(state.target);
    events.push(END);
    const e = Math.min(...events);
    if (cur < e) break;
    if (e === state.target || e >= END) { state.clock = { t: e, at: Date.now(), playing: false, rate: rateAt(e + 1e-6) }; state.target = null; }
    else state.clock = { t: e, at: c.at + ((e - c.t) / c.rate) * 1000, playing: true, rate: rateAt(e + 1e-6) }; // exact re-anchor
    changed = true;
  }
  if (changed) publish();
}, 40);

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function applyCmd(m) {
  if (!m || typeof m.cmd !== 'string') return false;
  const cur = nowT();
  switch (m.cmd) {
    case 'select': { // go to the first step of a scenario
      if (!int(m.s, 0, SCN.length - 1)) return false;
      state.target = null; setClock(SCN[m.s].steps[0], state.mode === 'auto'); break;
    }
    case 'next': {
      if (state.mode === 'auto') { const k = nextKey(cur); setClock(k ? k.t : END, true); break; }
      // step mode: play to the next step (x1 inside a scenario, x5 to the next scenario) and stop there.
      // Pressing Next again while it is still playing jumps straight to that step and waits there.
      if (state.clock.playing && state.target != null) { const t = state.target; state.target = null; setClock(t, false); break; }
      const k = nextKey(cur);
      state.target = k ? k.t : END;
      setClock(cur, true);
      break;
    }
    case 'prev': {
      const k = prevKey(cur);
      state.target = null; setClock(k.t, state.mode === 'auto'); break;
    }
    case 'play': {
      if (state.clock.playing) return true;
      if (state.mode === 'step') { const k = nextKey(cur); state.target = k ? k.t : END; }
      setClock(cur, true); break;
    }
    case 'pause': state.target = null; setClock(cur, false); break;
    case 'mode': {
      if (m.mode !== 'auto' && m.mode !== 'step') return false;
      state.mode = m.mode;
      if (m.mode === 'auto') { state.target = null; setClock(cur, true); }
      else if (state.clock.playing) { const k = nextKey(cur); state.target = k ? k.t : END; } // finish the step, then wait
      break;
    }
    case 'level': if (!int(m.level, 1, 3)) return false; state.level = m.level; break;
    case 'seek': { // jump anywhere on the video timeline (Control timeline)
      if (typeof m.t !== 'number' || !Number.isFinite(m.t)) return false;
      const playing = state.clock.playing;
      if (state.mode === 'step' && playing) { const k = nextKey(m.t); state.target = k ? k.t : END; } else state.target = null;
      setClock(m.t, playing);
      break;
    }
    case 'speed': { // 'auto' or a fixed speed chosen on the Control
      if (m.speed !== 'auto' && ![1, 2, 5, 10].includes(m.speed)) return false;
      state.speed = m.speed;
      setClock(cur, state.clock.playing);
      break;
    }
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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const p = url.pathname;

  if (p === '/events' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const client = { res, role: (url.searchParams.get('role') || 'unknown').slice(0, 24), id: nextId++ };
    clients.add(client);
    send(res, { type: 'hello', id: client.id });
    send(res, snapshot());
    presence();
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => { clearInterval(ping); clients.delete(client); presence(); });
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

  if (p === '/songs') { // the music in sound/song (drop new files there, no list to update)
    let list = [];
    try { list = (await readdir(path.join(ROOT, 'sound', 'song'))).filter((f) => /\.(mp3|m4a|wav)$/i.test(f) && !f.startsWith('.')).sort(); } catch { /* none */ }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(list.map((f) => 'sound/song/' + encodeURIComponent(f))));
    return;
  }

  if (p === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ...snapshot(), now: nowT(), screens: counts(), addresses: LOCAL_ONLY ? [] : lanAddresses().map((a) => `http://${a}:${PORT}`) }));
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
server.listen(PORT, HOST, () => {
  console.log(`Go Ahead server running on port ${PORT}${LOCAL_ONLY ? ' (this Mac only)' : ''}`);
  console.log(`  this Mac:      http://localhost:${PORT}`);
  if (!LOCAL_ONLY) for (const a of lanAddresses()) console.log(`  other devices: http://${a}:${PORT}`);
});
