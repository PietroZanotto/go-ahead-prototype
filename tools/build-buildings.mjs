// Build data/buildings.geojson: 3D buildings with realistic heights around the scenario stretches.
// Usage (from inside "MVP screen", after build-routes.mjs):  node tools/build-buildings.mjs
//
// Why: the vector tiles merge every building without a mapped height into one big shape per tile with a single
// placeholder height, so heights can't be corrected building by building. Here each OSM building keeps its own data.
// Height = OSM height → building:levels × 3.3 m → a typical value for its type (see TYPE_HEIGHT).

import { readFile, writeFile } from 'node:fs/promises';

const UA = 'GoAheadPrototype/0.1 (Politecnico di Milano university design project)';
const OVERPASS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const PAD = 0.0045; // ~400 m around each stretch
const LEVEL_H = 3.3;
// Typical heights when OSM has neither height nor levels (Milan, inner districts).
const TYPE_HEIGHT = {
  garage: 3, garages: 3, shed: 3, kiosk: 3, carport: 3, roof: 3, toilets: 3, hut: 3, container: 3,
  service: 4, transformer_tower: 6, retail: 8, commercial: 14, office: 20, civic: 10, public: 12,
  school: 14, university: 16, hospital: 20, church: 22, cathedral: 30, fire_station: 10, train_station: 12,
  industrial: 10, warehouse: 9, hotel: 20, apartments: 18, residential: 18, house: 9, detached: 9, terrace: 12,
};
const DEFAULT_H = 18; // unmapped "yes": a 5–6 floor block, the norm in these neighbourhoods
// Specific buildings checked by hand (historic, OSM has no height): osm way id → metres
const MANUAL = { 93182240: 9, 273449523: 9, 868763309: 3 }; // Caselli di Porta Genova; small kiosk next to the S3 florist (no height in OSM)
// Buildings drawn separately as landmarks (S1 twin towers, S3 florist kiosk) → left out here to avoid double drawing
const SKIP = new Set([139896552, 586103889, 994897552]);

const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
function heightOf(id, t) {
  if (MANUAL[id]) return MANUAL[id];
  const h = num(t.height);
  if (h && h > 1 && h < 250) return h;
  const lv = num(t['building:levels']);
  if (lv && lv > 0) return lv * LEVEL_H + (num(t['roof:levels']) || 0) * 1.5;
  if (t.historic && !TYPE_HEIGHT[t.building]) return 12;
  return TYPE_HEIGHT[t.building] ?? DEFAULT_H;
}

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

const routes = JSON.parse(await readFile(new URL('../public/data/routes.json', import.meta.url), 'utf8'));
const boxes = Object.values(routes.stretches).map((s) => {
  const xs = s.coordinates.map((c) => c[0]), ys = s.coordinates.map((c) => c[1]);
  return [Math.min(...ys) - PAD, Math.min(...xs) - PAD, Math.max(...ys) + PAD, Math.max(...xs) + PAD];
});

const features = new Map();
for (const [s, w, n, e] of boxes) { // south, west, north, east
  const q = `[out:json][timeout:90];way["building"](${s},${w},${n},${e});out tags geom;`;
  const d = await overpass(q);
  for (const el of d.elements) {
    if (!el.geometry || el.geometry.length < 4 || SKIP.has(el.id) || features.has(el.id)) continue;
    const t = el.tags || {};
    const ring = el.geometry.map((p) => [+p.lon.toFixed(6), +p.lat.toFixed(6)]);
    const first = ring[0], last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
    const h = Math.round(heightOf(el.id, t) * 10) / 10;
    const base = Math.round((num(t.min_height) || (num(t['building:min_level']) || 0) * LEVEL_H) * 10) / 10;
    features.set(el.id, { type: 'Feature', id: el.id, properties: { h, b: Math.min(base, h - 1) }, geometry: { type: 'Polygon', coordinates: [ring] } });
  }
  console.log(`box ${[s, w, n, e].map((v) => v.toFixed(4)).join(',')}: ${features.size} buildings so far`);
  await new Promise((r) => setTimeout(r, 1500));
}

const fc = { type: 'FeatureCollection', source: 'OpenStreetMap (Overpass API)', generated: new Date().toISOString(), features: [...features.values()] };
await writeFile(new URL('../public/data/buildings.geojson', import.meta.url), JSON.stringify(fc));
const hs = fc.features.map((f) => f.properties.h).sort((a, b) => a - b);
console.log(`${fc.features.length} buildings → data/buildings.geojson · height median ${hs[hs.length >> 1]} m · max ${hs[hs.length - 1]} m`);
