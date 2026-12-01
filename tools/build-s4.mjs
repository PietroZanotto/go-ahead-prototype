// Build the S3 stretch (Via Buonarroti → Piazzale Giulio Cesare → Viale Ezio → Viale Belisario) into
// public/data/routes.json → stretches.s4, and look up the florist kiosk on OpenStreetMap.
// Usage (from inside the project folder):  node tools/build-s4.mjs
//
// S3 is its own short drive, not part of the Start trip: the stretch is marked standalone (the Central screen draws only
// this line). startOnTrip is kept only so the time/distance card shows plausible numbers near the end of the trip.
// The script also prints how many metres along the stretch each point of the video log is (the car moments of data/scenarios/S3.json can use these coordinates directly).

import { readFile, writeFile } from 'node:fs/promises';

const UA = 'GoAheadPrototype/0.1 (Politecnico di Milano university design project)';
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const OVERPASS = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];

// from the video log (lat, lon as given, stored here as [lon, lat])
const POINTS = {
  start: [9.155531, 45.471274],    // 0:00 Via Buonarroti 38
  enter: [9.155631, 45.473041],    // 0:28 just entered Piazzale Giulio Cesare
  florist: [9.155947, 45.473339],  // 0:39 stopped by the florist, right lane, red light
  crossing: [9.156022, 45.473458], // 1:20 stopped on the zebra crossing of Viale Ezio
  end: [9.158082, 45.473407],      // 1:42 Viale Belisario
};
const START_ON_TRIP = 3184; // only for the ETA card

const R = 6371008.8, rad = Math.PI / 180, KX = R * rad * Math.cos(45.47 * rad), KY = R * rad;
const xy = ([lng, lat]) => [lng * KX, lat * KY];
function along(coords, p) { // metres along the line of its nearest point to p
  const P = coords.map(xy), q = xy(p);
  let best = { d: Infinity, at: 0 }, cum = 0;
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[k], b = P[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (L * L)));
    const d = Math.hypot(q[0] - (a[0] + dx * t), q[1] - (a[1] + dy * t));
    if (d < best.d) best = { d, at: cum + L * t };
    cum += L;
  }
  return { at: Math.round(best.at), off: Math.round(best.d * 10) / 10, length: Math.round(cum) };
}

const url = OSRM + Object.values(POINTS).map((p) => p.join(',')).join(';') + '?overview=full&geometries=geojson&continue_straight=true';
const j = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
if (j.code !== 'Ok') throw new Error('OSRM: ' + j.code);
const coords = j.routes[0].geometry.coordinates.filter((c, k, a) => k === 0 || c[0] !== a[k - 1][0] || c[1] !== a[k - 1][1]);

const routesFile = new URL('../public/data/routes.json', import.meta.url);
const routes = JSON.parse(await readFile(routesFile, 'utf8'));
routes.stretches.s4 = { label: 'S3 · Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario', standalone: true, startOnTrip: START_ON_TRIP, coordinates: coords };
await writeFile(routesFile, JSON.stringify(routes, null, 1));
console.log(`s4: ${coords.length} points, ${Math.round(j.routes[0].distance)} m → public/data/routes.json`);
for (const [k, p] of Object.entries(POINTS)) { const a = along(coords, p); console.log(`  ${k.padEnd(9)} ${a.at} m (${a.off} m from the line)`); }

// florist kiosk on OSM
const q = `[out:json][timeout:25];(nwr(around:70,${POINTS.florist[1]},${POINTS.florist[0]})["shop"~"florist|kiosk|garden_centre"];nwr(around:70,${POINTS.florist[1]},${POINTS.florist[0]})["amenity"="kiosk"];way(around:40,${POINTS.florist[1]},${POINTS.florist[0]})["building"];);out tags geom center;`;
for (const ep of OVERPASS) {
  try {
    const txt = await (await fetch(ep, { method: 'POST', signal: AbortSignal.timeout(40000), headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) })).text();
    if (!txt.trim().startsWith('{')) { console.warn('  busy:', ep); continue; }
    console.log('OSM near the florist:');
    for (const e of JSON.parse(txt).elements) {
      const c = e.lat != null ? [e.lon, e.lat] : e.center ? [e.center.lon, e.center.lat] : null;
      console.log(`  ${e.type} ${e.id} ${JSON.stringify(e.tags)} at ${c && c.map((v) => v.toFixed(6)).join(',')}${e.geometry ? ' footprint ' + JSON.stringify(e.geometry.map((g) => [+g.lon.toFixed(7), +g.lat.toFixed(7)])) : ''}`);
    }
    break;
  } catch (e) { console.warn('  failed:', ep, e.message); }
}
