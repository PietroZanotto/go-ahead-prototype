// Builds the timeline the screens use from the readable data files.
//
//   public/data/settings.json            speeds, volumes, dings on/off
//   public/data/scenarios/Start.json, S1.json …  one file per scenario: video, end, and a chronological list of moments
//   public/sound/audio/voice-*.json      the voice lines of each recording (where each line starts/ends in the audio file)
//   public/data/routes.json + public/js/scenarios.js   the road of each scenario (to turn coordinates into metres)
//
// A moment ("t": "m:ss") can say any of these, alone or together:
//   "step": 2                 step 2 of the scenario starts (its texts/camera are in public/js/scenarios.js)
//   "car": [lat, lon]         the car is here (from the video); "until": "m:ss" = it stays still until then
//   "voice": "v19"            the voice says line v19 of the scenario's voice file ("say" repeats the text, for reading);
//                             a line with its own "audio" comes from that file (e.g. lines recorded again)
//   "music": "start" | "low" | "normal"   music starts / goes down to settings.music.low / comes back up
//   "ding": true              confirmation ding (all off while settings.dingsOn is false)
//   "note": "…"               what happens in the video (only for people)
//
// The result has the same shape the pages always used (scenarios[] with steps, drive in metres, voice clips, …).

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export function parseTime(v) {
  if (typeof v === 'number') return v;
  const m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(String(v).trim());
  if (!m) throw new Error(`bad time "${v}" (use m:ss)`);
  return Number(m[1]) * 60 + Number(m[2]);
}
export const formatTime = (s) => { const m = Math.floor(s / 60), r = Math.round((s - m * 60) * 100) / 100; return `${m}:${r < 10 ? '0' : ''}${r}`; };

// ── geometry: same distance as the Central screen (turf, haversine)
const R = 6371008.8, rad = Math.PI / 180;
const hav = (a, b) => { const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad, h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export function makeLine(coords) {
  const cum = [0];
  for (let k = 1; k < coords.length; k++) cum.push(cum[k - 1] + hav(coords[k - 1], coords[k]));
  return { coords, cum, length: cum[cum.length - 1] };
}
export function pointAt(L, d) {
  d = Math.max(0, Math.min(L.length, d));
  let k = 0; while (k < L.cum.length - 2 && L.cum[k + 1] < d) k++;
  const a = L.coords[k], b = L.coords[k + 1] || a, t = (d - L.cum[k]) / (L.cum[k + 1] - L.cum[k] || 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
// metres along the line of the point nearest to p, never before `min` (keeps the car going forward on roundabouts)
export function metresAt(L, p, min = 0) {
  const kx = Math.cos(p[1] * rad);
  let best = { d: Infinity, at: min };
  for (let k = 0; k < L.coords.length - 1; k++) {
    if (L.cum[k + 1] < min - 1e-6) continue;
    const a = L.coords[k], b = L.coords[k + 1];
    const ax = (a[0] - p[0]) * kx, ay = a[1] - p[1], bx = (b[0] - p[0]) * kx, by = b[1] - p[1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-18;
    let t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    const segLen = L.cum[k + 1] - L.cum[k];
    if (L.cum[k] + t * segLen < min) t = segLen ? (min - L.cum[k]) / segLen : 0;
    const qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(qx, qy) * R * rad;
    if (d < best.d - 1e-9) best = { d, at: L.cum[k] + t * segLen };
  }
  return best;
}

// ── loading
export function loadSources(publicDir) {
  const read = (f) => JSON.parse(readFileSync(path.join(publicDir, f), 'utf8'));
  const settings = read('data/settings.json');
  const routes = read('data/routes.json');
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(readFileSync(path.join(publicDir, 'js/scenarios.js'), 'utf8'), ctx);
  const SCN = ctx.window.SCENARIOS, OV = ctx.window.STRETCH_OVERRIDES || {};
  const lineOf = (id) => {
    if (id === 'trip') return makeLine(routes.routes.fastest.coordinates);
    const ov = OV[id];
    return makeLine(ov && ov.length > 1 ? ov : routes.stretches[id].coordinates);
  };
  const files = readdirSync(path.join(publicDir, 'data/scenarios')).filter((f) => /^(Start|S\d+)\.json$/.test(f)).sort((a, b) => (parseInt(a.slice(1), 10) || 0) - (parseInt(b.slice(1), 10) || 0)); // Start first, then S1, S2, …
  const scenarios = files.map((f) => read(`data/scenarios/${f}`));
  const voices = {};
  for (const sc of scenarios) if (sc.voice && !voices[sc.voice]) voices[sc.voice] = read(sc.voice);
  return { settings, scenarios, voices, SCN, lineOf };
}

export function buildTimeline(publicDir) {
  const { settings, scenarios, voices, SCN, lineOf } = loadSources(publicDir);
  const out = { ...settings, scenarios: [] };
  for (const sc of scenarios) {
    const def = SCN.find((d) => d.id === sc.id);
    if (!def) throw new Error(`${sc.id}: not in scenarios.js`);
    const L = lineOf(def.stretch);
    const V = sc.voice ? voices[sc.voice] : null;
    const moments = (sc.moments || []).map((m) => ({ ...m, t: parseTime(m.t) })).sort((a, b) => a.t - b.t);
    const steps = [], drive = [], voice = [], dings = [], focus = [];
    let musicStart = 0, lowFrom = null, lastM = 0;
    for (const m of moments) {
      if (m.step != null) steps[m.step - 1] = m.t;
      if (m.car) {
        const at = Array.isArray(m.car) ? metresAt(L, [m.car[1], m.car[0]], lastM - 2).at : m.car.m;
        lastM = Math.max(lastM, at);
        drive.push([m.t, Math.round(at * 10) / 10]);
        if (m.until != null) drive.push([parseTime(m.until), Math.round(at * 10) / 10]);
      }
      if (m.voice) {
        const line = V && V.lines[m.voice];
        if (!line) throw new Error(`${sc.id} ${formatTime(m.t)}: voice line "${m.voice}" not found`);
        // 5th value only for lines recorded in another file ("audio" on the line, e.g. voice-fixes.mp3)
        const clip = [m.t, line.from, line.to, line.text];
        if (line.audio && line.audio !== V.audio) clip.push(path.posix.join(path.posix.dirname(sc.voice), line.audio));
        voice.push(clip);
      }
      if (m.ding) dings.push(m.t);
      if (m.music === 'start') musicStart = m.t;
      if (m.music === 'low' && lowFrom == null) lowFrom = m.t;
      if (m.music === 'normal' && lowFrom != null) { focus.push([lowFrom, m.t]); lowFrom = null; }
    }
    const duration = parseTime(sc.end);
    if (lowFrom != null) focus.push([lowFrom, duration]);
    if (steps.some((x) => x == null) || steps.length !== def.steps.length) throw new Error(`${sc.id}: needs a moment for every step 1…${def.steps.length}`);
    drive.sort((a, b) => a[0] - b[0]);
    out.scenarios.push({
      id: sc.id, video: sc.video, smartVideo: sc.smartVideo || null, duration, steps, drive, voice, interactive: !!(sc.interactive || def.interactive),
      voiceFile: V ? path.posix.join(path.posix.dirname(sc.voice), V.audio) : null,
      music: { start: musicStart, focus }, dings,
    });
  }
  return out;
}

// cached by file modification times, so edits are picked up without restarting the server
let cache = null;
export function timelineCached(publicDir) {
  const files = ['data/settings.json', 'data/routes.json', 'js/scenarios.js'];
  try { for (const f of readdirSync(path.join(publicDir, 'data/scenarios'))) files.push(`data/scenarios/${f}`); } catch { /* none */ }
  try { for (const f of readdirSync(path.join(publicDir, 'sound/audio'))) if (f.endsWith('.json')) files.push(`sound/audio/${f}`); } catch { /* none */ }
  const key = files.map((f) => { try { return f + statSync(path.join(publicDir, f)).mtimeMs; } catch { return f; } }).join('|');
  if (!cache || cache.key !== key) cache = { key, tl: buildTimeline(publicDir) };
  return cache.tl;
}
