// Build data/routes.json for the Go Ahead prototype.
// Usage (from inside "MVP screen"):  node tools/build-routes.mjs
// - Geocodes start/end with Nominatim (custom User-Agent, >= 1.1 s between requests)
// - Gets driving geometry from the OSRM demo server (overview=full, geometries=geojson, alternatives=true)
// - FASTEST: forced through S1 -> S2 -> S3 with via points (+ bearings so the approach direction is right)
// - CALM: an OSRM alternative that avoids the three junctions; falls back to via points if none does
// - Cuts the scenario stretches s2..s4 out of the Fastest geometry around each manoeuvre
// The app reads only the generated JSON at runtime.

import { writeFile, mkdir } from 'node:fs/promises';

const UA = 'GoAheadPrototype/0.1 (Politecnico di Milano university design project)';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';

const START = 'Via del Burchiello 67, 20145 Milano';
const END = 'Via Gaudenzio Ferrari 3, 20123 Milano';

// Via points for the FASTEST route, in order. [lon, lat, bearing|null]
// Coordinates were picked on the real street axes (checked against OSRM step names).
const FASTEST_VIAS = [
  { label: 'Start · Via Piero Capponi (towards Piazza Wagner)', c: [9.15725, 45.46815], bearing: 225 },
  { label: 'S1 · left turn at Piazza Riccardo Wagner, southbound to Piazza Piemonte', c: [9.15525, 45.46750], bearing: 180 },
  { label: 'S1 · Via Elba (after Piazza Piemonte)',         c: [9.15700, 45.46410], bearing: 150 },
  { label: 'S2 · Via Giacomo Boni',                         c: [9.15660, 45.45940], bearing: null },
  { label: 'S2 · Via Stendhal (after P.le D\'Agostini)',    c: [9.15700, 45.45740], bearing: null },
  { label: 'S2→S3 · Via Cola di Rienzo (left from Via Stendhal)', c: [9.15850, 45.45570], bearing: 70 },
  { label: 'S2→S3 · Via Moisè Loria (right)',                  c: [9.16030, 45.45530], bearing: 150 },
  { label: 'S2→S3 · Via Andrea Solari (left, then straight)',  c: [9.16400, 45.45540], bearing: 70 },
  { label: 'S2→S3 · Via Arcangelo Ghisleri',                   c: [9.17000, 45.45720], bearing: 60 },
  { label: 'S3 · Viale Papiniano (right from Via Ghisleri)',   c: [9.17200, 45.45670], bearing: 125 },
];

// Maps S1 "faster route" alternative (drawn at 50%): from the start of stretch s2, STRAIGHT through
// Piazza Piemonte onto Via Giorgio Washington instead of exiting onto Via Elba.
const S2_ALT_END = { label: 'S1 alt · Via Giorgio Washington (southbound)', c: [9.15485, 45.46120], bearing: 180 };

// Fallback via point for CALM: Corso Genova north-east part, heading south-west (reaches the
// destination without the Cantore left turn, Piazza Piemonte or P.le D'Agostini).
const CALM_VIAS = [
  { label: 'Calm · Corso Genova (from Via De Amicis, heading SW)', c: [9.17720, 45.45840], bearing: 225 },
];

// Junctions that the Calm route must avoid (and that the Fastest must cross).
const JUNCTIONS = {
  s2: { name: 'Piazza Piemonte',               c: [9.15507, 45.46663] },
  s3: { name: "Piazzale Giovanni D'Agostini",  c: [9.15623, 45.45839] },
  s4: { name: 'Corso Genova left turn (P.le Cantore)', c: [9.17341, 45.45578] },
};

// How each stretch is cut from the Fastest geometry: anchor = manoeuvre point, metres before/after.
const STRETCHES = {
  s2: { anchor: [9.15507, 45.46663], before: 165, after: 330, desc: 'Left turn at Piazza Wagner → Piazza Piemonte → Via Elba' },
  s3: { anchor: [9.15623, 45.45839], before: 330, after: 260, desc: "Via Giacomo Boni → P.le D'Agostini → Via Stendhal" },
  s4: { anchor: [9.17341, 45.45578], before: 290, after: 200, desc: 'Via Ghisleri → right onto Viale Papiniano → P.le Cantore → left into Corso Genova' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastNominatim = 0;

async function geocode(q) {
  const wait = 1100 - (Date.now() - lastNominatim);
  if (wait > 0) await sleep(wait);
  lastNominatim = Date.now();
  const url = `${NOMINATIM}?format=jsonv2&limit=1&countrycodes=it&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  const j = await res.json();
  if (!j.length) throw new Error(`Nominatim: no result for "${q}"`);
  return { query: q, display: j[0].display_name, c: [+j[0].lon, +j[0].lat] };
}

async function osrm(points, { alternatives = false, viaOnly = true } = {}) {
  const coords = points.map((p) => p.c.map((v) => v.toFixed(6)).join(',')).join(';');
  const params = new URLSearchParams({
    overview: 'full', geometries: 'geojson', steps: 'true',
    alternatives: String(alternatives),
  });
  if (viaOnly && points.length > 2) params.set('waypoints', `0;${points.length - 1}`);
  if (points.some((p) => p.bearing != null)) {
    params.set('bearings', points.map((p) => (p.bearing != null ? `${p.bearing},40` : '')).join(';'));
  }
  const url = `${OSRM}${coords}?${params}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  const j = await res.json();
  if (j.code !== 'Ok') throw new Error(`OSRM: ${j.code} ${j.message || ''}`);
  await sleep(1000);
  return j.routes;
}

// ---- geometry helpers (no deps) ----
const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
function dist(a, b) {
  const dLat = rad(b[1] - a[1]), dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function cumulative(coords) {
  const out = [0];
  for (let i = 1; i < coords.length; i++) out.push(out[i - 1] + dist(coords[i - 1], coords[i]));
  return out;
}
function interp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
// Project point p onto the line, return distance along line (m) and distance from line (m).
function locate(coords, cum, p) {
  let best = { along: 0, off: Infinity };
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i];
    const kx = Math.cos(rad(a[1])) * 111320, ky = 110540;
    const ax = 0, ay = 0, bx = (b[0] - a[0]) * kx, by = (b[1] - a[1]) * ky;
    const px = (p[0] - a[0]) * kx, py = (p[1] - a[1]) * ky;
    const L2 = bx * bx + by * by || 1e-9;
    const t = Math.max(0, Math.min(1, (px * bx + py * by) / L2));
    const off = Math.hypot(px - (ax + t * bx), py - (ay + t * by));
    if (off < best.off) best = { along: cum[i - 1] + t * (cum[i] - cum[i - 1]), off };
  }
  return best;
}
function slice(coords, cum, from, to) {
  const out = [];
  const at = (d) => {
    for (let i = 1; i < coords.length; i++) {
      if (cum[i] >= d) return interp(coords[i - 1], coords[i], (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1));
    }
    return coords[coords.length - 1];
  };
  out.push(at(from));
  for (let i = 0; i < coords.length; i++) if (cum[i] > from && cum[i] < to) out.push(coords[i]);
  out.push(at(to));
  return out;
}
const round = (c) => c.map((v) => +v.toFixed(6));

function summarizeSteps(route) {
  const steps = [];
  for (const leg of route.legs) for (const s of leg.steps) {
    steps.push({
      type: s.maneuver.type, modifier: s.maneuver.modifier || '', exit: s.maneuver.exit ?? null,
      name: s.name, distance: Math.round(s.distance), location: round(s.maneuver.location),
    });
  }
  return steps;
}
function streetsInRange(steps, coords, cum, from, to) {
  // street names of steps whose start falls inside [from, to] along the line (plus the one before)
  const located = steps.map((s) => ({ ...s, along: locate(coords, cum, s.location).along }));
  const names = [];
  let prev = null;
  for (const s of located) {
    if (s.along <= from) prev = s.name;
    if (s.along > from && s.along < to && s.name && names[names.length - 1] !== s.name) names.push(s.name);
  }
  if (prev && names[0] !== prev) names.unshift(prev);
  return { names, steps: located.filter((s) => s.along > from - 1 && s.along < to).map((s) => ({ ...s, along: Math.round(s.along - from) })) };
}

// ---- main ----
const start = await geocode(START);
const end = await geocode(END);
console.log('start:', start.display, start.c);
console.log('end:  ', end.display, end.c);

const fastestRoutes = await osrm([{ c: start.c }, ...FASTEST_VIAS, { c: end.c }], { alternatives: false });
const fastest = fastestRoutes[0];

// CALM: try OSRM alternatives on the plain start->end request first.
const plain = await osrm([{ c: start.c }, { c: end.c }], { alternatives: true });
const avoids = (route) => Object.values(JUNCTIONS).every((j) => {
  const cs = route.geometry.coordinates; return locate(cs, cumulative(cs), j.c).off > 25;
});
let calm = plain.find(avoids);
let calmSource = 'osrm-alternative';
if (!calm) {
  const routes = await osrm([{ c: start.c }, ...CALM_VIAS, { c: end.c }], { alternatives: false });
  calm = routes.find(avoids);
  calmSource = 'via-points';
  if (!calm) throw new Error('Could not find a Calm route avoiding the three junctions');
}

const fc = fastest.geometry.coordinates, fcum = cumulative(fc);
const fsteps = summarizeSteps(fastest);
const stretches = {};
for (const [id, s] of Object.entries(STRETCHES)) {
  const loc = locate(fc, fcum, s.anchor);
  if (loc.off > 25) throw new Error(`${id}: anchor is ${loc.off.toFixed(0)} m off the Fastest route`);
  const from = Math.max(0, loc.along - s.before), to = Math.min(fcum[fcum.length - 1], loc.along + s.after);
  const coords = slice(fc, fcum, from, to).map(round);
  const check = streetsInRange(fsteps, fc, fcum, from, to);
  stretches[id] = {
    id, description: s.desc, coordinates: coords,
    length: Math.round(to - from), manoeuvreAt: Math.round(loc.along - from),
    startOnTrip: Math.round(from), streets: check.names, steps: check.steps,
  };
  console.log(`${id}: ${Math.round(to - from)} m, manoeuvre at ${Math.round(loc.along - from)} m ·`, check.names.join(' → '));
  for (const st of check.steps) console.log(`      @${st.along}m ${st.type} ${st.modifier} ${st.exit ?? ''} | ${st.name}`);
}

const out = {
  generated: new Date().toISOString(),
  sources: { geocoding: 'Nominatim (OpenStreetMap)', routing: 'OSRM demo server (router.project-osrm.org)' },
  start, end,
  routes: {
    fastest: {
      label: 'Fastest', distance: Math.round(fastest.distance), osrmDuration: Math.round(fastest.duration),
      vias: FASTEST_VIAS, coordinates: fc.map(round), steps: fsteps,
    },
    calm: {
      label: 'Calm route', source: calmSource, distance: Math.round(calm.distance), osrmDuration: Math.round(calm.duration),
      vias: calmSource === 'via-points' ? CALM_VIAS : [], coordinates: calm.geometry.coordinates.map(round), steps: summarizeSteps(calm),
    },
  },
  junctions: JUNCTIONS,
  stretches,
};
// S1 alternative, starting exactly where the s2 stretch starts (so distances along both lines match up to the split).
{
  const s2 = stretches.s2;
  const altR = await osrm([{ c: s2.coordinates[0], bearing: 180 }, S2_ALT_END], { alternatives: false });
  s2.alt = { label: 'Faster route via Via Giorgio Washington', coordinates: altR[0].geometry.coordinates.map(round), length: Math.round(altR[0].distance), streets: [...new Set(summarizeSteps(altR[0]).map((x) => x.name))] };
  console.log('s2 alt:', s2.alt.length, 'm ·', s2.alt.streets.join(' → '));
}
await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
// Area C (Milan congestion charge zone) from OSM relation 18957600, for the Start map
{
  await sleep(1100);
  const r = await fetch('https://nominatim.openstreetmap.org/lookup?osm_ids=R18957600&format=geojson&polygon_geojson=1&polygon_threshold=0.00003', { headers: { 'User-Agent': UA } });
  const j = await r.json();
  const g = j.features?.[0]?.geometry;
  if (g) await writeFile(new URL('../public/data/areac.geojson', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Area C, Milano', source: 'OpenStreetMap relation 18957600' }, geometry: g }] }));
}
await writeFile(new URL('../public/data/routes.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(`fastest ${out.routes.fastest.distance} m · calm ${out.routes.calm.distance} m (${calmSource}) → data/routes.json`);
