// Build the S4 stretch (Via Ghisleri → right onto Viale Papiniano → P.le Cantore → left into Corso Genova) into
// public/data/routes.json → stretches.s5. Usage (from inside the project folder):  node tools/build-s5.mjs
//
// S4 is the lane-change scenario (it was S4 in the first version too): it is a piece of the Fastest trip, so the stretch is
// simply cut out of routes.fastest from START_ON_TRIP for LENGTH metres (same distance as the Central screen, haversine).
// Points along the stretch: right turn onto Viale Papiniano 27 m · turn lane opens ~190 m · stop line of the left turn
// into Corso Genova ~285 m · Corso Genova from ~300 m · right into Via Gaudenzio Ferrari 403 m.

import { readFile, writeFile } from 'node:fs/promises';
import { makeLine, pointAt } from '../lib/timeline.mjs';

const START_ON_TRIP = 3184, LENGTH = 490;

const file = new URL('../public/data/routes.json', import.meta.url);
const routes = JSON.parse(await readFile(file, 'utf8'));
const L = makeLine(routes.routes.fastest.coordinates);
const r6 = ([a, b]) => [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6];
const coords = [r6(pointAt(L, START_ON_TRIP))];
for (let k = 0; k < L.coords.length; k++) if (L.cum[k] > START_ON_TRIP && L.cum[k] < START_ON_TRIP + LENGTH) coords.push(r6(L.coords[k]));
coords.push(r6(pointAt(L, START_ON_TRIP + LENGTH)));

routes.stretches.s5 = {
  id: 's5',
  label: 'S4 · Via Ghisleri → Viale Papiniano → P.le Cantore → Corso Genova',
  description: 'Via Ghisleri → right onto Viale Papiniano → lane change → left into Corso Genova',
  length: LENGTH, manoeuvreAt: 290, startOnTrip: START_ON_TRIP,
  streets: ['Via Arcangelo Ghisleri', 'Viale Papiniano', 'Corso Genova', 'Via Gaudenzio Ferrari'],
  coordinates: coords,
};
await writeFile(file, JSON.stringify(routes, null, 1));
console.log(`s5: ${coords.length} points, ${LENGTH} m from ${START_ON_TRIP} m of the trip → public/data/routes.json`);
