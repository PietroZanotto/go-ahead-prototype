// Build public/data/roads.json: the map of the driving scenarios (S1–S4) drawn as real carriageways, from
// OpenStreetMap. Usage (from inside "MVP screen"):  node tools/build-roads.mjs        (or: node tools/build-roads.mjs s3)
//
// What it keeps (like the S1 reference screenshot): only the roads cars use, each with its number of lanes and its
// real width, and the zebra crossings where they cross a carriageway. Footways, paths, driveways and parking aisles
// are left out. One section per scenario stretch (data/routes.json → stretches), covering the stretch plus MARGIN all
// around (what the camera sees ahead):
//   roads:     { c: [[lng, lat], …], lanes, w (metres), oneway, circ (roundabout), name, sh (only if moved: centre,
//              metres right of the route line) }
//   crossings: { c: [[lng, lat], [lng, lat]], w } — one per road crossed, straight across it and as long as the road is
//              wide; only on the scenario's route and at the junctions next to it (within NEAR_ROUTE of the route line)
// Lanes: the OSM "lanes" tag where there is one, otherwise a default per road type (DEFAULT_LANES).
// The Central screen draws the section of the stretch being driven (js/app.js → real roads) instead of the base map.

import { readFile, writeFile } from 'node:fs/promises';

const UA = 'GoAheadPrototype/0.1 (Politecnico di Milano university design project)';
const OVERPASS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const STRETCHES = ['s2', 's3', 's4', 's5'];
const MARGIN = 320;      // metres around each stretch
const NEAR_ROUTE = 30;   // zebra crossings kept within this distance of the route (metres)
const LANE_M = 3.2;
const KINDS = 'primary|secondary|tertiary|residential|unclassified|living_street|primary_link|secondary_link|tertiary_link';
// corrections from the videos: the roads the route runs on between from and to (metres along the stretch) get this
// number of lanes (and width); parallel: N = also the other carriageway of the same street within N metres.
// S3: Via Buonarroti has a single lane in both carriageways before Piazzale Giulio Cesare.
// shift: N = the road is moved N metres to the right of its OSM line (− = left), e.g. a lane that opens on one side only.
// S4 (OSM has no lane count there): Viale Papiniano 3 lanes; on Piazzale Cantore the left-turn lane for Corso Genova
// opens at 244 m (where the car is at 0:32 in the video): 4 lanes from there, widened on the left only.
const LANE_OVERRIDES = {
  s4: [{ from: 0, to: 195, lanes: 1, w: 4.5, parallel: 30 }],
  s5: [{ from: 35, to: 240, lanes: 3, w: 9.6 }, { from: 249, to: 285, lanes: 4, w: 12.8, shift: -1.6 }],
};
// the road the route runs on is cut in two at these metres along the stretch (so an override can start there)
const SPLITS = { s5: [244] };
// lanes when OSM has no "lanes" tag: [one-way, two-way (total)]
const DEFAULT_LANES = { primary: [2, 4], secondary: [2, 2], tertiary: [2, 2], residential: [1, 2], unclassified: [1, 2], living_street: [1, 2], link: [1, 2] };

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

// local metres around Milan
const rad = Math.PI / 180, R = 6371008.8, KX = R * rad * Math.cos(45.466 * rad), KY = R * rad;
const xy = ([lng, lat]) => [lng * KX, lat * KY];
const ll = ([x, y]) => [x / KX, y / KY];
const round = ([lng, lat]) => [Math.round(lng * 1e7) / 1e7, Math.round(lat * 1e7) / 1e7];
// intersection of segments p1-p2 and p3-p4 → { t (along the first), u (along the second) } or null
function cross(p1, p2, p3, p4) {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}

async function build(coords, overrides = [], splits = []) {
  const lngs = coords.map((c) => c[0]), lats = coords.map((c) => c[1]);
  const dLat = MARGIN / KY, dLng = MARGIN / KX;
  const bbox = [Math.min(...lats) - dLat, Math.min(...lngs) - dLng, Math.max(...lats) + dLat, Math.max(...lngs) + dLng].map((v) => Math.round(v * 1e5) / 1e5);
  const [s, w, n, e] = bbox;
  const data = await overpass(`[out:json][timeout:90];(way["highway"~"^(${KINDS})$"](${s},${w},${n},${e});way["footway"="crossing"](${s},${w},${n},${e}););out geom tags;`);

  const roads = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry || el.tags.footway === 'crossing') continue;
    const t = el.tags, kind = /_link$/.test(t.highway) ? 'link' : t.highway;
    const circ = t.junction === 'roundabout' || t.junction === 'circular';
    const oneway = t.oneway === 'yes' || t.oneway === '1' || circ;
    const def = DEFAULT_LANES[kind] || [1, 2];
    let lanes = parseInt(t.lanes, 10);
    if (!(lanes > 0)) lanes = oneway ? def[0] : def[1];
    const width = parseFloat(t.width);
    const wM = width > 2 ? width : Math.max(lanes * LANE_M, oneway ? 4 : 6);
    roads.push({ c: el.geometry.map((g) => round([g.lon, g.lat])), lanes, w: Math.round(wM * 10) / 10, oneway, circ, name: t.name || '' });
  }

  const ROUTE = coords.map(xy);
  // lane corrections: sample the route every 5 m in [from, to] and change the road it runs on (nearest, same direction)
  const cum = [0];
  for (let k = 1; k < ROUTE.length; k++) cum.push(cum[k - 1] + Math.hypot(ROUTE[k][0] - ROUTE[k - 1][0], ROUTE[k][1] - ROUTE[k - 1][1]));
  const routeAt = (d) => { let k = 0; while (k < cum.length - 2 && cum[k + 1] < d) k++; const t = (d - cum[k]) / (cum[k + 1] - cum[k] || 1); return { p: [ROUTE[k][0] + (ROUTE[k + 1][0] - ROUTE[k][0]) * t, ROUTE[k][1] + (ROUTE[k + 1][1] - ROUTE[k][1]) * t], dir: Math.atan2(ROUTE[k + 1][1] - ROUTE[k][1], ROUTE[k + 1][0] - ROUTE[k][0]) }; };
  // nearest road segment to the route at d, going along it (within 8 m) → { r, k (segment), t, dot (+ = same way) }
  const roadAt = (d) => {
    const { p, dir } = routeAt(d);
    let best = null;
    for (const r of roads) {
      const Q = r.c.map(xy);
      for (let k = 0; k < Q.length - 1; k++) {
        const a = Q[k], b = Q[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
        if (Math.abs(Math.sin(Math.atan2(dy, dx) - dir)) > 0.6) continue;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
        const dist = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
        if (dist < 8 && (!best || dist < best.dist)) best = { dist, r, k, t, dot: Math.cos(Math.atan2(dy, dx) - dir) };
      }
    }
    return best;
  };
  for (const d of splits) {
    const b = roadAt(d);
    if (!b) { console.warn(`  split at ${d} m: no road`); continue; }
    const { r, k, t } = b, Q = r.c.map(xy), q = round(ll([Q[k][0] + (Q[k + 1][0] - Q[k][0]) * t, Q[k][1] + (Q[k + 1][1] - Q[k][1]) * t]));
    roads.splice(roads.indexOf(r), 1, { ...r, c: [...r.c.slice(0, k + 1), q] }, { ...r, c: [q, ...r.c.slice(k + 1)] });
  }
  // a line moved m metres to its right (each point along the mean normal of its two segments)
  const shiftLine = (c, m) => {
    const P = c.map(xy);
    return P.map((p, k) => {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return round(ll([p[0] + (dy / L) * m, p[1] - (dx / L) * m]));
    });
  };
  for (const o of overrides) {
    const hit = new Set(), near = [];
    if (o.shift) { // only the road(s) the route is on, moved sideways (sh = centre, metres right of the route line)
      const done = new Set();
      for (let d = o.from; d <= o.to; d += 5) {
        const b = roadAt(d);
        if (!b || done.has(b.r)) continue;
        done.add(b.r);
        const m = b.dot >= 0 ? o.shift : -o.shift;
        Object.assign(b.r, { c: shiftLine(b.r.c, m), sh: o.shift, lanes: o.lanes }, o.w ? { w: o.w } : {});
      }
      continue;
    }
    for (let d = o.from; d <= o.to; d += 5) {
      const { p, dir } = routeAt(d);
      let best = null;
      for (const r of roads) {
        const Q = r.c.map(xy);
        for (let k = 0; k < Q.length - 1; k++) {
          const a = Q[k], b = Q[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
          const ang = Math.abs(Math.sin(Math.atan2(dy, dx) - dir)); // 0 = same line direction
          if (ang > 0.6) continue;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
          const dist = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
          if (dist < 8 && (!best || dist < best.dist)) best = { dist, r };
          // parallel: the other carriageway of the same street (same name, parallel, within o.parallel metres)
          if (o.parallel && ang < 0.3 && dist < o.parallel) near.push({ r, p });
        }
      }
      if (best) hit.add(best.r);
    }
    if (o.parallel) for (const { r } of near) if ([...hit].some((h) => h.name && h.name === r.name)) hit.add(r);
    for (const r of hit) { r.lanes = o.lanes; if (o.w) r.w = o.w; }
  }

  // zebra crossings: where a crossing way meets a road, a segment straight across that road (perpendicular to it, so
  // the stripes run along the road), centred on it and exactly as long as the road is wide: it never sticks out
  const distToRoute = (p) => {
    let best = Infinity;
    for (let k = 0; k < ROUTE.length - 1; k++) {
      const a = ROUTE[k], b = ROUTE[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
      best = Math.min(best, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
    }
    return best;
  };
  const crossings = [], seen = [];
  for (const el of data.elements) {
    if (el.type !== 'way' || el.tags.footway !== 'crossing' || !el.geometry) continue;
    const C = el.geometry.map((g) => xy([g.lon, g.lat]));
    for (const r of roads) {
      const P = r.c.map(xy);
      for (let i = 0; i < C.length - 1; i++) for (let k = 0; k < P.length - 1; k++) {
        const hit = cross(C[i], C[i + 1], P[k], P[k + 1]);
        if (!hit) continue;
        const cx = C[i + 1][0] - C[i][0], cy = C[i + 1][1] - C[i][1], cl = Math.hypot(cx, cy) || 1;
        const rx = P[k + 1][0] - P[k][0], ry = P[k + 1][1] - P[k][1], rl = Math.hypot(rx, ry) || 1;
        const sin = Math.abs((cx * ry - cy * rx) / (cl * rl));
        if (sin < 0.35) continue; // nearly parallel: not really crossing this road
        const m = [P[k][0] + rx * hit.u, P[k][1] + ry * hit.u];
        if (distToRoute(m) > NEAR_ROUTE) continue;
        // the same crossing met again on the next segment of the road (junction nodes): keep one
        if (seen.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 3)) continue;
        seen.push(m);
        const nx = -ry / rl, ny = rx / rl, half = r.w / 2; // perpendicular to the road
        crossings.push({ c: [round(ll([m[0] - nx * half, m[1] - ny * half])), round(ll([m[0] + nx * half, m[1] + ny * half]))], w: r.w });
      }
    }
  }
  return { bbox, roads, crossings };
}

const routes = JSON.parse(await readFile(new URL('../public/data/routes.json', import.meta.url), 'utf8'));
const file = new URL('../public/data/roads.json', import.meta.url);
let out = { generated: null, source: 'OpenStreetMap contributors (ODbL), via Overpass', laneWidth: LANE_M };
try { out = { ...out, ...JSON.parse(await readFile(file, 'utf8')) }; } catch { /* first run */ }
const only = process.argv[2];
for (const sid of STRETCHES) {
  if (only && only !== sid) continue;
  const st = routes.stretches[sid];
  if (!st) { console.warn(`${sid}: not in routes.json, skipped`); continue; }
  console.log(`${sid}: Overpass…`);
  out[sid] = await build(st.coordinates, LANE_OVERRIDES[sid] || [], SPLITS[sid] || []);
  console.log(`  ${out[sid].roads.length} roads, ${out[sid].crossings.length} crossings`);
}
out.generated = new Date().toISOString();
await writeFile(file, JSON.stringify(out));
console.log('public/data/roads.json written');
