// Build data/lanes.json: how many lanes the car's own direction has, all along the route (OpenStreetMap "lanes" tags).
// Usage (from inside "MVP screen"):  node tools/build-lanes.mjs
//
// For the whole trip and for each scenario stretch (same geometry the Central screen uses, STRETCH_OVERRIDES included)
// the route is sampled every 5 m and matched to the nearest OSM road going the same way. The lanes of the driving
// direction are: oneway → lanes; two-way → lanes:forward / lanes:backward, or half of lanes.
// Output zones (metres along each stretch) where the car's side has 2+ lanes:
//   { from, to, lanes, shift }  shift = metres (real) from the route line to the centre of the carriageway, + = right
//   (0 on one-way roads; on two-way roads the car's lanes are right of the centre line).
// The hand-made lanes at the S1 / S3 junctions (scenarios.js → ROUTE_LANES) take priority over these in the app.

import { readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';

const UA = 'GoAheadPrototype/0.1 (Politecnico di Milano university design project)';
const OVERPASS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const LANE_M = 3.2;      // real lane width (the app draws lanes narrower and scales shift itself)
const STEP = 5;          // sampling (m)
const NEAR = 9;          // max distance route ↔ OSM road (m)
const GAP = 30;          // junction holes up to this length are filled from the neighbours (m)
const MIN_ZONE = 40;     // shorter zones are dropped (m)

async function overpass(q) {
  for (let round = 0; round < 4; round++) {
    for (const ep of OVERPASS) {
      try {
        const r = await fetch(ep, { method: 'POST', signal: AbortSignal.timeout(90000), headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
        const txt = await r.text();
        if (txt.trim().startsWith('{')) return JSON.parse(txt);
        console.warn('  busy:', ep, r.status);
      } catch (e) { console.warn('  failed:', ep, e.message); }
    }
    await new Promise((r) => setTimeout(r, 5000 * (round + 1)));
  }
  throw new Error('All Overpass endpoints failed');
}

// ── geometry (local metres around Milan are fine for this)
const R = 6371008.8, rad = Math.PI / 180;
const LAT0 = 45.46, KX = R * rad * Math.cos(LAT0 * rad), KY = R * rad;
const xy = ([lng, lat]) => [lng * KX, lat * KY];
const bearing = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) / rad + 360) % 360;
const angDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
function stretch(coords) {
  const P = coords.map(xy), cum = [0];
  for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const at = (d) => {
    d = Math.max(0, Math.min(d, cum[cum.length - 1]));
    let k = 0; while (k < cum.length - 2 && cum[k + 1] < d) k++;
    const t = (d - cum[k]) / (cum[k + 1] - cum[k] || 1);
    return [P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t];
  };
  return { length: cum[cum.length - 1], at };
}
function nearestOnSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
  const q = [a[0] + dx * t, a[1] + dy * t];
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
}
const int = (v) => { const n = parseInt(String(v ?? ''), 10); return Number.isFinite(n) && n > 0 ? n : null; };

// lanes of the driving direction on this way (forward = we drive in the way's drawing direction)
// OSM first; where it says nothing: one-way main roads 2 lanes, everything else 1 (not drawn)
function lanesFor(tags, forward) {
  const ow = tags.oneway, oneway = ow === 'yes' || ow === '1' || ow === '-1' || tags.junction === 'roundabout' || tags.highway === 'motorway';
  // no lanes tag on a one-way main road (e.g. each carriageway of a Milan boulevard such as Viale Papiniano): 2 lanes
  const main = /^(motorway|trunk|primary|secondary)$/.test(tags.highway);
  if (oneway) return { n: int(tags.lanes) || (main && tags.junction !== 'roundabout' ? 2 : 1), twoWay: false };
  const dir = int(forward ? tags['lanes:forward'] : tags['lanes:backward']);
  const all = int(tags.lanes);
  return { n: dir || (all ? Math.max(1, Math.floor(all / 2)) : 1), twoWay: true };
}

// ── inputs
const routes = JSON.parse(await readFile(new URL('../public/data/routes.json', import.meta.url), 'utf8'));
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(await readFile(new URL('../public/js/scenarios.js', import.meta.url), 'utf8'), ctx);
const OV = ctx.window.STRETCH_OVERRIDES || {};
const STRETCHES = { trip: routes.routes.fastest.coordinates };
for (const [id, s] of Object.entries(routes.stretches)) STRETCHES[id] = OV[id] && OV[id].length > 1 ? OV[id] : s.coordinates;

const all = Object.values(STRETCHES).flat();
const PAD = 0.001;
const bbox = [Math.min(...all.map((c) => c[1])) - PAD, Math.min(...all.map((c) => c[0])) - PAD, Math.max(...all.map((c) => c[1])) + PAD, Math.max(...all.map((c) => c[0])) + PAD];
console.log('Overpass: roads around the route…');
const osm = await overpass(`[out:json][timeout:80];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"](${bbox.join(',')});out tags geom;`);
const ways = osm.elements.filter((e) => e.geometry).map((e) => ({ id: e.id, tags: e.tags || {}, P: e.geometry.map((g) => xy([g.lon, g.lat])) }));
console.log(`  ${ways.length} roads`);

function profile(coords) {
  const s = stretch(coords), out = [];
  for (let d = 0; d <= s.length; d += STEP) {
    const p = s.at(d), b = bearing(s.at(d - 6), s.at(d + 6));
    let best = null;
    for (const w of ways) for (let k = 0; k < w.P.length - 1; k++) {
      const dist = nearestOnSeg(p, w.P[k], w.P[k + 1]);
      if (dist > NEAR || (best && dist >= best.dist)) continue;
      const wb = bearing(w.P[k], w.P[k + 1]), diff = angDiff(b, wb);
      if (diff > 35 && diff < 145) continue; // a crossing road, not ours
      best = { dist, w, forward: diff <= 35 };
    }
    if (process.env.DEBUG_LANES === coords.__id && d % 50 === 0) console.log('   ', d, best ? `${best.w.tags.name || '?'} ${best.w.tags.highway} lanes=${best.w.tags.lanes || '-'} ow=${best.w.tags.oneway || '-'} ${best.dist.toFixed(1)}m` : 'none');
    if (!best) { out.push(null); continue; }
    const { n, twoWay } = lanesFor(best.w.tags, best.forward);
    out.push({ n, shift: twoWay ? (n * LANE_M) / 2 : 0, way: best.w.id });
  }
  // fill short holes (junction areas) when both sides agree
  for (let i = 0; i < out.length; i++) {
    if (out[i]) continue;
    let j = i; while (j < out.length && !out[j]) j++;
    const a = out[i - 1], b = out[j];
    if (a && b && a.n === b.n && a.shift === b.shift && (j - i) * STEP <= GAP) for (let k = i; k < j; k++) out[k] = a;
    i = j;
  }
  // runs of 2+ lanes → zones
  const zones = [];
  for (let i = 0; i < out.length; i++) {
    const o = out[i];
    if (!o || o.n < 2) continue;
    let j = i; while (j + 1 < out.length && out[j + 1] && out[j + 1].n === o.n && out[j + 1].shift === o.shift) j++;
    const from = Math.max(0, i * STEP - STEP / 2), to = Math.min(s.length, j * STEP + STEP / 2);
    if (to - from >= MIN_ZONE) zones.push({ from: Math.round(from), to: Math.round(to), lanes: o.n, shift: o.shift });
    i = j;
  }
  // zones that touch with a 1-lane gap shorter than GAP: join (keeps the carriageway continuous)
  for (let k = 1; k < zones.length; k++) if (zones[k].from - zones[k - 1].to < GAP && zones[k].from - zones[k - 1].to > 0) {
    const mid = Math.round((zones[k].from + zones[k - 1].to) / 2); zones[k - 1].to = mid; zones[k].from = mid;
  }
  return { length: Math.round(s.length), zones };
}

const result = { generated: new Date().toISOString(), source: 'OpenStreetMap lanes tags via Overpass', laneWidth: LANE_M };
for (const [id, coords] of Object.entries(STRETCHES)) {
  coords.__id = id;
  const r = profile(coords);
  result[id] = r.zones;
  console.log(`${id} (${r.length} m): ${r.zones.map((z) => `${z.from}-${z.to}:${z.lanes}${z.shift ? ' 2-way' : ''}`).join('  ') || 'no multi-lane'}`);
}
await writeFile(new URL('../public/data/lanes.json', import.meta.url), JSON.stringify(result, null, 1));
console.log('Wrote data/lanes.json');
