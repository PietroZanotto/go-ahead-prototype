/* Go Ahead – Central screen (car screen).
   Driven by the shared video clock (server.mjs + data/timeline.json): the car position on the map is computed from the
   windshield video time, so the screen stays in sync with the video in both modes (auto and step by step).
   Sound: none here (the confirmation ding plays on the Windshield device, see windshield.html). */
(() => {
  'use strict';

  const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
  const W = 1280, H = 720;
  const CAM_PADDING = { top: 270, bottom: 0, left: 0, right: 0 }; // puts the car in the lower third
  const C = { primary: '#2F6BEF', driven: '#A9B0BC', other: '#A3AAB6' };
  const THEME = { bg: '#E6E9EF', water: '#CFE0F5', park: '#DDE4E0', land: '#E3E6EC', building: '#D9DDE4', bOutline: '#D1D6DE', rail: '#CDD2DA', casing: '#DCE0E7', minor: '#F4F5F8', major: '#FFFFFF', motorway: '#FFFFFF', label: '#8E95A2' };
  const ZOOM_BOOST = Math.log2(1.3); // the whole driving map 30% closer (added on top of every camera zoom)
  const BETWEEN_CAM = { zoom: 16, pitch: 0 }; // between scenarios: plain 2D map that just follows the car

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const line = (coords) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.length > 1 ? coords : [coords[0], coords[0]] } });

  const SCN = window.SCENARIOS;
  const LEVELS = window.GUIDANCE_LEVELS;
  let data, TLD, map, carMarker, pinMarker, SCALE = 1, ALLOWED = null, booted = false;
  const stretches = {};
  const overviewMarkers = [];
  const timePills = {};
  const st = { s: 0, i: 0, mode: null, stretch: null, pos: null, follow: true, sel: 'calm', level: 3 };

  // ───────────────────────── icons
  const ARROWS = {
    '↑': '<path d="M12 21V5"/><path d="M6 11l6-6 6 6"/>',
    '↗': '<path d="M9 21v-8.5L16.5 5"/><path d="M10 5h6.5v6.5"/>',
    '↖': '<path d="M15 21v-8.5L7.5 5"/><path d="M14 5H7.5v6.5"/>',
    '↰': '<path d="M16 21v-9a4 4 0 0 0-4-4H5"/><path d="M9 4L5 8l4 4"/>',
    '↱': '<path d="M8 21v-9a4 4 0 0 1 4-4h7"/><path d="M15 4l4 4-4 4"/>',
    '↱↑': '<path d="M9 21V4"/><path d="M5 8l4-4 4 4"/><path d="M9 16a4 4 0 0 1 4-4h6"/><path d="M16 9l3 3-3 3"/>',
    roundabout4: '<circle cx="12" cy="10" r="4.2"/><path d="M12 22v-7.8"/><path d="M8.6 7.4L4.5 3.5"/><path d="M4 8V3h5"/>',
  };
  const arrowSVG = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ARROWS[k] || ARROWS['↑']}</svg>`;
  const CHECK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const PIN_SVG = '<svg viewBox="0 0 40 52"><path d="M20 2C10.6 2 3 9.4 3 18.6 3 31 20 50 20 50s17-19 17-31.4C37 9.4 29.4 2 20 2z" fill="#2F6BEF" stroke="#fff" stroke-width="3"/><circle cx="20" cy="18.5" r="6.5" fill="#fff"/></svg>';
  const ICONS = {
    twinTowers: '<svg viewBox="0 0 28 28"><g fill="#4B5563"><path d="M3 26V9l4.5-4L12 9v17z"/><path d="M16 26V9l4.5-4L25 9v17z"/></g><g fill="#fff"><rect x="5.5" y="11" width="2" height="2.4" rx=".4"/><rect x="8.5" y="11" width="2" height="2.4" rx=".4"/><rect x="5.5" y="15.5" width="2" height="2.4" rx=".4"/><rect x="8.5" y="15.5" width="2" height="2.4" rx=".4"/><rect x="5.5" y="20" width="2" height="2.4" rx=".4"/><rect x="8.5" y="20" width="2" height="2.4" rx=".4"/><rect x="18.5" y="11" width="2" height="2.4" rx=".4"/><rect x="21.5" y="11" width="2" height="2.4" rx=".4"/><rect x="18.5" y="15.5" width="2" height="2.4" rx=".4"/><rect x="21.5" y="15.5" width="2" height="2.4" rx=".4"/><rect x="18.5" y="20" width="2" height="2.4" rx=".4"/><rect x="21.5" y="20" width="2" height="2.4" rx=".4"/></g><rect x="1.5" y="25.5" width="25" height="1.6" rx=".8" fill="#9CA3AF"/></svg>',
    pin: '<svg viewBox="0 0 40 52"><path d="M20 2C10.6 2 3 9.4 3 18.6 3 31 20 50 20 50s17-19 17-31.4C37 9.4 29.4 2 20 2z" fill="#2F6BEF"/><circle cx="20" cy="18.5" r="6.5" fill="#fff"/></svg>',
  };
  const iconHTML = (k) => ICONS[k] || `<span>${k}</span>`;
  const CAR_SVG = '<svg viewBox="0 0 48 48"><path d="M24 5L38.5 41 24 32.5 9.5 41z" fill="#2F6BEF" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/></svg>';

  // ───────────────────────── stretch geometry
  function makeStretch(id, coords, meta = {}) {
    const cum = [0];
    for (let k = 1; k < coords.length; k++) cum.push(cum[k - 1] + turf.distance(coords[k - 1], coords[k], { units: 'meters' }));
    return { id, coords, cum, length: cum[cum.length - 1], ...meta };
  }
  function idxAt(s, d) {
    let lo = 0, hi = s.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s.cum[m] <= d) lo = m; else hi = m; }
    return lo;
  }
  function pointAt(s, d) {
    d = clamp(d, 0, s.length);
    const k = idxAt(s, d), a = s.coords[k], b = s.coords[Math.min(k + 1, s.coords.length - 1)];
    const seg = s.cum[k + 1] - s.cum[k] || 1, t = (d - s.cum[k]) / seg;
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  }
  function bearingAt(s, d, back, fwd = back) {
    let a = d - back, b = d + fwd;
    if (a < 0) { b -= a; a = 0; }
    if (b > s.length) { a -= b - s.length; b = s.length; a = Math.max(0, a); }
    return turf.bearing(pointAt(s, a), pointAt(s, b));
  }
  function slice(s, from, to) {
    from = clamp(from, 0, s.length); to = clamp(to, 0, s.length);
    const out = [pointAt(s, from)];
    for (let k = 0; k < s.coords.length; k++) if (s.cum[k] > from && s.cum[k] < to) out.push(s.coords[k]);
    out.push(pointAt(s, to));
    return out;
  }

  // ───────────────────────── map style (calm tokens)
  function paintFor(l, t) {
    const id = l.id, sl = l['source-layer'];
    if (id === 'background') return { 'background-color': t.bg };
    if (id === 'water') return { 'fill-color': t.water };
    if (id === 'waterway') return { 'line-color': t.water };
    if (id === 'park') return { 'fill-color': t.park, 'fill-opacity': 1 };
    if (id.startsWith('landcover') || id === 'landuse_residential') return { 'fill-color': t.land };
    if (id === 'building') return { 'fill-color': t.building, 'fill-outline-color': t.bOutline };
    if (sl === 'transportation' && l.type === 'line') {
      if (id.startsWith('railway')) return { 'line-color': t.rail };
      if (id.includes('casing')) return { 'line-color': t.casing };
      if (/minor|path|pier/.test(id)) return { 'line-color': t.minor };
      if (id.includes('motorway')) return { 'line-color': t.motorway };
      return { 'line-color': t.major };
    }
    if (sl === 'transportation' && l.type === 'fill') return { 'fill-color': t.minor };
    if (l.type === 'symbol' && l.layout && l.layout['text-field'] !== undefined) return { 'text-color': t.label, 'text-halo-color': 'rgba(255,255,255,0.9)', 'text-halo-width': 1.2 };
    return null;
  }
  function restyle(style) {
    for (const l of style.layers) { const p = paintFor(l, THEME); if (p) l.paint = { ...(l.paint || {}), ...p }; }
    return style;
  }

  // ───────────────────────── init
  async function init() {
    fade.el = $('#fade');
    fitScreen();
    addEventListener('resize', fitScreen);
    [data, TLD] = await Promise.all([fetch('data/routes.json').then((r) => r.json()), fetch('data/timeline.json').then((r) => r.json())]);
    driveFn = buildDrive(TLD.drive);
    laneData = await fetch('data/lanes.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const areaC = await fetch('data/areac.geojson').then((r) => r.json()).catch(() => null);
    const buildings = await fetch('data/buildings.geojson').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const ov = window.STRETCH_OVERRIDES || {};
    for (const [id, s] of Object.entries(data.stretches)) {
      stretches[id] = makeStretch(id, ov[id] && ov[id].length > 1 ? ov[id] : s.coordinates, { startOnTrip: s.startOnTrip });
    }
    stretches.trip = makeStretch('trip', data.routes.fastest.coordinates, { startOnTrip: 0 });
    stretches.calmTrip = makeStretch('calmTrip', data.routes.calm.coordinates, { startOnTrip: 0 });
    const all = stretches.trip.coords.concat(stretches.calmTrip.coords);
    const PAD = 0.012; // ~1.3 km of free panning around the trip, like Google Maps' soft limits
    ALLOWED = [Math.min(...all.map((c) => c[0])) - PAD, Math.min(...all.map((c) => c[1])) - PAD, Math.max(...all.map((c) => c[0])) + PAD, Math.max(...all.map((c) => c[1])) + PAD];

    const style = restyle(await (await fetch(STYLE_URL)).json());
    map = new maplibregl.Map({
      container: 'map', style, center: data.start.c, zoom: 16, pitch: 0,
      attributionControl: { compact: true }, maxPitch: 70, minZoom: 12, maxZoom: 19,
      pixelRatio: Math.max(2, window.devicePixelRatio || 1),
      canvasContextAttributes: { antialias: true },
    });
    window.__map = map;
    await new Promise((r) => map.on('load', r));
    addLayers(areaC, buildings);
    // 3D buildings go above the route lines: lines are flat on the ground, so drawn first they get hidden by the
    // buildings standing in front of them (correct perspective) instead of being painted over the buildings.
    map.moveLayer('buildings-3d');
    map.moveLayer('lm-buildings');
    document.querySelectorAll('.maplibregl-ctrl-attrib').forEach((e) => e.classList.remove('maplibregl-compact-show'));
    addMarkers();
    setupInteraction();
    bindUI();
    $$('[data-min="calm"]').forEach((e) => (e.textContent = TRIP.calmMin));
    $$('[data-min="fastest"]').forEach((e) => (e.textContent = TRIP.fastestMin));
    setLevel(st.level, { silent: true });
    booted = true;
    requestAnimationFrame(frame);
  }

  function addLayers(areaC, buildings) {
    const empty = line([[0, 0], [0, 0]]);
    addLaneLayers();
    // S1: Area C zone, light red, under everything else
    map.addSource('areac', { type: 'geojson', data: areaC || { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'areac-fill', type: 'fill', source: 'areac', layout: { visibility: 'none' }, paint: { 'fill-color': '#D93025', 'fill-opacity': 0.07 } });
    map.addLayer({ id: 'areac-line', type: 'line', source: 'areac', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#D93025', 'line-opacity': 0.45, 'line-width': 2, 'line-dasharray': [3, 2] } });
    // 3D buildings, faded in only around junctions, below the route lines.
    // data/buildings.geojson (tools/build-buildings.mjs) gives every OSM building its own realistic height; the tiles
    // merge all unmapped buildings into one shape with a placeholder height, so they're only a fallback.
    const ext = { 'fill-extrusion-opacity': 0, 'fill-extrusion-opacity-transition': { duration: 700 }, 'fill-extrusion-vertical-gradient': true, 'fill-extrusion-color': '#DCE1E8' };
    if (buildings && buildings.features?.length) {
      map.addSource('osm-buildings', { type: 'geojson', data: buildings });
      map.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'osm-buildings', paint: { ...ext, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'] } });
    } else {
      map.addLayer({
        id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: { ...ext, 'fill-extrusion-height': ['let', 'h', ['coalesce', ['get', 'render_height'], 5], ['case', ['==', ['var', 'h'], 5], 18, ['var', 'h']]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] },
      });
    }
    // Landmark buildings (S2 twin towers): drawn with their own realistic height, turned orange when highlighted.
    const lmFeatures = [];
    for (const [id, lm] of Object.entries(window.LANDMARKS || {})) {
      for (const fp of lm.footprints || []) {
        const poly = turf.buffer(turf.polygon([fp]), 0.6, { units: 'meters' });
        poly.properties = { id, height: lm.height || 25 };
        lmFeatures.push(poly);
      }
    }
    map.addSource('lm-buildings', { type: 'geojson', data: { type: 'FeatureCollection', features: lmFeatures } });
    map.addLayer({
      id: 'lm-buildings', type: 'fill-extrusion', source: 'lm-buildings',
      paint: {
        'fill-extrusion-color': '#DCE1E8', 'fill-extrusion-color-transition': { duration: 500 },
        'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0, 'fill-extrusion-opacity-transition': { duration: 700 },
        'fill-extrusion-vertical-gradient': true,
      },
    });
    map.addSource('trip-calm', { type: 'geojson', data: line(stretches.calmTrip.coords) });
    map.addSource('trip-fastest', { type: 'geojson', data: line(stretches.trip.coords) });
    // one route geometry for the driven (grey) and remaining (blue) parts, cut at the car with line-gradient (lineMetrics)
    map.addSource('route', { type: 'geojson', data: empty, lineMetrics: true });
    const lay = { 'line-cap': 'round', 'line-join': 'round' };
    // the blue route is as wide as a lane (2.2 m drawn, see LANE_W) once the map is close; never thinner than ~6 px
    const lanePx = (z) => (LANE_W * 512 * 2 ** z) / (40075016.686 * Math.cos((45.46 * Math.PI) / 180));
    const routeWidth = (extra) => ['interpolate', ['exponential', 2], ['zoom'], 12, 4 + extra, 16, 6 + extra, 17.5, lanePx(17.5) + extra, 22, lanePx(22) + extra];
    for (const r of ['calm', 'fastest']) {
      map.addLayer({ id: `trip-${r}-casing`, type: 'line', source: `trip-${r}`, layout: { ...lay, visibility: 'none' }, paint: { 'line-color': '#fff', 'line-width': 10 } });
      map.addLayer({ id: `trip-${r}`, type: 'line', source: `trip-${r}`, layout: { ...lay, visibility: 'none' }, paint: { 'line-color': C.other, 'line-width': 6, 'line-color-transition': { duration: 300 } } });
    }
    map.addLayer({ id: 'driven', type: 'line', source: 'route', layout: lay, paint: { 'line-gradient': cutAt(0, C.driven, false), 'line-width': routeWidth(0), 'line-opacity': 0.55 } });
    map.addLayer({ id: 'ahead-casing', type: 'line', source: 'route', layout: lay, paint: { 'line-gradient': cutAt(0, '#ffffff', true), 'line-width': routeWidth(3), 'line-opacity': 0.9 } });
    map.addLayer({ id: 'ahead', type: 'line', source: 'route', layout: lay, paint: { 'line-gradient': cutAt(0, C.primary, true), 'line-width': routeWidth(0), 'line-opacity': 0.9 } });
  }

  // Real lanes all along the route. Two sources:
  //  - data/lanes.json (tools/build-lanes.mjs): lane count of the car's side of the road from OpenStreetMap, for the
  //    whole trip and each scenario stretch. On two-way roads the car's lanes sit right of the centre line (shift).
  //  - scenarios.js → ROUTE_LANES: hand-made lanes at the S2 / S4 junctions, driven by the steps' car.offset. They win
  //    where both exist.
  // The carriageway is drawn white like the other roads, with grey edges and dashed lane lines; it widens where the
  // lanes start and a new lane opens over 30 m. OSM lanes also narrow back where they end; hand-made ones run into the
  // junction at full width. Real lanes are 3.2 m; they are drawn 2.2 m wide (offsets scaled to match).
  // On OSM lanes the car picks a lane by itself: the left lane before a left turn, the right one before a right turn,
  // otherwise the right lane (the second from the right on 3+ lanes), changing lane smoothly.
  const LANE_W = 2.2, LANE_K = LANE_W / 3.2, TAPER = 25, OPEN = 30, MERGE = 20, MIN_AUTO = 40;
  let laneData = {};
  const zoneCache = {}, groupCache = {};
  function laneZones(sid) {
    if (zoneCache[sid]) return zoneCache[sid];
    const man = ((window.ROUTE_LANES || {})[sid] || []).map((z) => ({ ...z, auto: false, c: (z.shift || 0) * LANE_K }));
    // OSM zones, cut away around the hand-made ones (and the junction right after them)
    const keepOut = man.map((z) => [z.from - TAPER - 15, z.to + MERGE + 15]);
    let auto = (laneData[sid] || []).map((z) => ({ from: z.from, to: z.to, lanes: z.lanes, auto: true, c: (z.shift || 0) * LANE_K }));
    for (const [a, b] of keepOut) {
      auto = auto.flatMap((z) => {
        if (z.to <= a || z.from >= b) return [z];
        const parts = [];
        if (z.from < a) parts.push({ ...z, to: a });
        if (z.to > b) parts.push({ ...z, from: b });
        return parts;
      }).filter((z) => z.to - z.from >= MIN_AUTO);
    }
    return (zoneCache[sid] = man.concat(auto).sort((a, b) => a.from - b.from));
  }
  function laneGroups(sid) {
    if (groupCache[sid]) return groupCache[sid];
    const groups = [];
    for (const z of laneZones(sid)) {
      const g = groups[groups.length - 1], last = g && g[g.length - 1];
      if (last && last.auto === z.auto && Math.abs(last.to - z.from) < 1) g.push(z); else groups.push([z]);
    }
    return (groupCache[sid] = groups);
  }
  const zoneLR = (q) => [q.c - (q.lanes * LANE_W) / 2, q.c + (q.lanes * LANE_W) / 2];
  // left/right edge of the carriageway (metres from the route line, + = right) at distance d; null outside lane zones
  function laneEdges(sid, d) {
    for (const g of laneGroups(sid)) {
      const gFrom = g[0].from, gTo = g[g.length - 1].to;
      if (d < gFrom || d > gTo) continue;
      const zi = g.findIndex((z) => d >= z.from && d <= z.to), z = g[zi];
      let [l, r] = zoneLR(z), lanes = z.lanes, full = true;
      const prev = g[zi - 1];
      if (prev && d < z.from + OPEN) { const k = smooth(0, 1, (d - z.from) / OPEN), [pl, pr] = zoneLR(prev); l = lerp(pl, l, k); r = lerp(pr, r, k); lanes = k < 1 ? prev.lanes : z.lanes; full = false; }
      const one = [-LANE_W / 2, LANE_W / 2];
      if (d < gFrom + TAPER) { const k = smooth(0, 1, (d - gFrom) / TAPER); l = lerp(one[0], l, k); r = lerp(one[1], r, k); full = full && k >= 1; }
      if (g[0].auto && d > gTo - TAPER) { const k = smooth(0, 1, (gTo - d) / TAPER); l = lerp(one[0], l, k); r = lerp(one[1], r, k); full = false; }
      return { l, r, z, g, full };
    }
    return null;
  }
  function addLaneLayers() {
    const surf = [], marks = [];
    for (const sid of Object.keys(stretches)) {
      const s = stretches[sid];
      for (const g of laneGroups(sid)) {
        const from = g[0].from, to = Math.min(g[g.length - 1].to, s.length);
        if (to - from < 2) continue;
        const ds = []; for (let d = from; d < to; d += 2) ds.push(d); ds.push(to);
        const E = ds.map((d) => ({ d, e: laneEdges(sid, d) })).filter((x) => x.e);
        const left = E.map(({ d, e }) => offsetPoint(s, d, e.l)), right = E.map(({ d, e }) => offsetPoint(s, d, e.r));
        surf.push({ type: 'Feature', properties: { sid }, geometry: { type: 'Polygon', coordinates: [[...left, ...right.slice().reverse(), left[0]]] } });
        marks.push({ type: 'Feature', properties: { kind: 'edge', sid }, geometry: { type: 'LineString', coordinates: left } });
        marks.push({ type: 'Feature', properties: { kind: 'edge', sid }, geometry: { type: 'LineString', coordinates: right } });
        // dashed lines between lanes, only where the carriageway has its full width (k = lane boundary from the left)
        for (const z of g) for (let k = 1; k < z.lanes; k++) {
          const pts = E.filter(({ e }) => e.z.from === z.from && e.full).map(({ d, e }) => offsetPoint(s, d, e.l + k * LANE_W));
          if (pts.length > 1) marks.push({ type: 'Feature', properties: { kind: 'dash', sid }, geometry: { type: 'LineString', coordinates: pts } });
        }
      }
    }
    map.addSource('lane-roads', { type: 'geojson', data: { type: 'FeatureCollection', features: surf } });
    map.addSource('lane-marks', { type: 'geojson', data: { type: 'FeatureCollection', features: marks } });
    map.addLayer({ id: 'lane-surface', type: 'fill', source: 'lane-roads', filter: ['==', ['get', 'sid'], ''], layout: { visibility: 'none' }, paint: { 'fill-color': '#FFFFFF', 'fill-antialias': true } });
    map.addLayer({ id: 'lane-edge', type: 'line', source: 'lane-marks', filter: ['==', ['get', 'sid'], ''], layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#BCC3CD', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 1.2, 19, 2.6] } });
    map.addLayer({ id: 'lane-dash', type: 'line', source: 'lane-marks', filter: ['==', ['get', 'sid'], ''], layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#A3ABB8', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 1.3, 19, 3.2], 'line-dasharray': [3, 3] } });
  }
  // only the lanes of the stretch being driven (the trip and the scenario stretches overlap)
  function showLanesOf(sid) {
    const is = ['==', ['get', 'sid'], sid || ''];
    map.setFilter('lane-surface', is);
    map.setFilter('lane-edge', ['all', ['==', ['get', 'kind'], 'edge'], is]);
    map.setFilter('lane-dash', ['all', ['==', ['get', 'kind'], 'dash'], is]);
  }

  // Lateral position (metres, + = right) of the car at distance d on a stretch, always inside the carriageway;
  // 0 where the road has one lane. Precomputed every 2 m per stretch (the car and the blue line read it every frame).
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const PROF_STEP = 2, offCache = {}, pathCache = {};
  // hand-made zones: the steps' car.offset (changing lane in the middle part of each segment); null outside them
  function manualOffset(sid, d) {
    const e = laneEdges(sid, d);
    if (e && e.z.auto) return null;
    if (!e) {
      // just past the end of the lanes (inside the junction): leave the lane and join the route line over MERGE metres
      const g = laneGroups(sid).find((q) => !q[0].auto && d > q[q.length - 1].to && d < q[q.length - 1].to + MERGE);
      if (!g) return null;
      const end = g[g.length - 1].to;
      return manualOffset(sid, end) * (1 - smooth(0, 1, (d - end) / MERGE));
    }
    const sc = SCN.find((x) => x.stretch === sid);
    const keys = sc ? sc.steps.filter((x) => !isOverview(x)).map((x) => ({ at: x.car.at, off: x.car.offset || 0 })) : [];
    let off = keys.length ? keys[keys.length - 1].off : 0;
    if (keys.length && d <= keys[0].at) off = keys[0].off;
    else for (let k = 0; k < keys.length - 1; k++) {
      const a = keys[k], b = keys[k + 1];
      if (d >= a.at && d <= b.at) { off = lerp(a.off, b.off, smooth(0.2, 0.8, (d - a.at) / (b.at - a.at || 1))); break; }
    }
    return clamp(off * LANE_K, e.l + LANE_W / 2, e.r - LANE_W / 2);
  }
  // turns along a stretch (bearing change over 40 m), for the lane choice before them
  function turnsOf(s) {
    const out = [];
    let prev = 0;
    for (let d = 20; d < s.length - 20; d += 5) {
      const delta = ((bearingAt(s, d, 0, 20) - bearingAt(s, d, 20, 0) + 540) % 360) - 180;
      if (Math.abs(delta) > 45 && Math.abs(delta) >= Math.abs(prev)) { if (out.length && d - out[out.length - 1].d < 30) out.pop(); out.push({ d, dir: delta < 0 ? 'left' : 'right' }); }
      prev = delta;
    }
    return out;
  }
  function offsetProfile(s) {
    if (offCache[s.id]) return offCache[s.id];
    const n = Math.ceil(s.length / PROF_STEP) + 1, target = new Float32Array(n), inAuto = new Uint8Array(n), out = new Float32Array(n);
    const turns = laneGroups(s.id).some((g) => g[0].auto) ? turnsOf(s) : [];
    for (let i = 0; i < n; i++) {
      const d = i * PROF_STEP, e = laneEdges(s.id, d);
      if (!e || !e.z.auto) continue;
      inAuto[i] = 1;
      const z = e.z, gTo = e.g[e.g.length - 1].to;
      const turn = turns.find((t) => t.d > d && t.d - d < 200 && t.d <= gTo + 40);
      const lane = turn && turn.dir === 'left' ? 0 : turn && turn.dir === 'right' ? z.lanes - 1 : z.lanes >= 3 ? z.lanes - 2 : z.lanes - 1;
      target[i] = zoneLR(z)[0] + (lane + 0.5) * LANE_W;
    }
    const W = 12; // moving average over ±24 m: the lane change takes ~50 m
    for (let i = 0; i < n; i++) {
      const d = i * PROF_STEP, man = manualOffset(s.id, d);
      if (man != null) { out[i] = man; continue; }
      const e = laneEdges(s.id, d);
      if (!e) { out[i] = 0; continue; }
      let sum = 0, cnt = 0;
      for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k++) { sum += inAuto[k] ? target[k] : 0; cnt++; }
      out[i] = clamp(sum / cnt, e.l + LANE_W / 2, e.r - LANE_W / 2);
    }
    return (offCache[s.id] = out);
  }
  function laneOffset(d, s = st.stretch) {
    if (!s || !laneGroups(s.id).length) return 0;
    const P = offsetProfile(s), x = clamp(d, 0, s.length) / PROF_STEP, i = Math.floor(x);
    return i >= P.length - 1 ? P[P.length - 1] : lerp(P[i], P[i + 1], x - i);
  }
  function offsetPoint(s, d, off) {
    const p = pointAt(s, d);
    return off ? turf.destination(p, off, bearingAt(s, d, 4) + 90, { units: 'meters' }).geometry.coordinates : p;
  }
  // The route line: one geometry per stretch = the trip before it + the stretch + the trip after it (following the
  // lanes), so after a scenario the blue line simply carries on along the rest of the trip. It is built once per
  // stretch; while driving only the cut point moves (line-gradient), so it never flickers or lags behind the car.
  function pathPts(s) { // the stretch sampled every 4 m, offset into the car's lane
    let pc = pathCache[s.id];
    if (!pc) {
      pc = pathCache[s.id] = [];
      for (let d = 0; d < s.length; d += 4) pc.push(offsetPoint(s, d, laneOffset(d, s)));
      pc.push(offsetPoint(s, s.length, laneOffset(s.length, s)));
    }
    return pc;
  }
  const routeGeo = { sid: null, ds: [], cum: [], total: 1, p: -1 };
  function buildRoute(s) {
    const trip = stretches.trip, so = s.id === 'trip' ? 0 : s.startOnTrip || 0;
    const pts = [], ds = [];
    const part = (str, from, to, base, withEnd) => {
      const pc = pathPts(str);
      for (let k = Math.ceil(from / 4); k * 4 < to && k < pc.length; k++) { pts.push(pc[k]); ds.push(base + k * 4); }
      if (withEnd) { pts.push(pc[pc.length - 1]); ds.push(base + str.length); }
    };
    if (s.id === 'trip') part(trip, 0, trip.length, 0, true);
    else {
      part(trip, 0, so, 0, false);
      part(s, 0, s.length, so, true);
      part(trip, so + s.length + 4, trip.length, 0, true);
    }
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + turf.distance(pts[k - 1], pts[k], { units: 'meters' }));
    Object.assign(routeGeo, { sid: s.id, ds, cum, total: cum[cum.length - 1] || 1, p: -1, so });
    map.getSource('route').setData(line(pts));
  }
  // line-gradient that is transparent on one side of progress p (0–1 along the line) and coloured on the other
  function cutAt(p, color, after) {
    const clear = 'rgba(255,255,255,0)';
    p = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
    return ['step', ['line-progress'], after ? clear : color, p, after ? color : clear];
  }
  function showRoute(s, at) {
    if (routeGeo.sid !== s.id) buildRoute(s);
    const D = routeGeo.so + at, { ds, cum } = routeGeo;
    let lo = 0, hi = ds.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ds[m] <= D) lo = m; else hi = m; }
    const f = ds[hi] > ds[lo] ? clamp((D - ds[lo]) / (ds[hi] - ds[lo]), 0, 1) : 0;
    const p = lerp(cum[lo], cum[hi], f) / routeGeo.total;
    if (Math.abs(p - routeGeo.p) < 1e-6) return;
    routeGeo.p = p;
    map.setPaintProperty('driven', 'line-gradient', cutAt(p, C.driven, false));
    map.setPaintProperty('ahead-casing', 'line-gradient', cutAt(p, '#ffffff', true));
    map.setPaintProperty('ahead', 'line-gradient', cutAt(p, C.primary, true));
  }

  function addMarkers() {
    const el = document.createElement('div');
    el.className = 'car-marker'; el.innerHTML = CAR_SVG;
    carMarker = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(data.start.c).addTo(map);

    const pe = document.createElement('div');
    pe.className = 'goal-pin'; pe.innerHTML = `<span class="gp-pulse"></span>${PIN_SVG}`; pe.style.display = 'none';
    pinMarker = new maplibregl.Marker({ element: pe, anchor: 'bottom' }).setLngLat(data.start.c).addTo(map);

    const mk = (html, cls, c, opts = {}) => {
      const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.display = 'none';
      const m = new maplibregl.Marker({ element: e, ...opts }).setLngLat(c).addTo(map);
      overviewMarkers.push(m); return m;
    };
    mk('', 'pin start', data.start.c);
    mk('', 'pin end', data.end.c);
    for (const w of window.WARNINGS || []) mk(`<span class="guide-ic"></span>Guided · ${w.text}`, 'pill-guide', w.c, { anchor: 'bottom', offset: [0, -8] });
    mk('<i class="areac-ic">C</i>Area C · ZTL', 'zone-areac', [9.1800, 45.4632]); // label inside the zone, not on the routes
    const f = stretches.trip, c = stretches.calmTrip;
    timePills.fastest = mk(`${TRIP.fastestMin} min`, 'pill-time', pointAt(f, f.length * 0.6));
    timePills.calm = mk(`${TRIP.calmMin} min`, 'pill-time', pointAt(c, c.length * 0.52));
  }

  // ───────────────────────── draggable map (pan / pinch-zoom, soft limits, re-centre)
  function setupInteraction() {
    map.dragRotate.disable(); map.keyboard.disable(); map.boxZoom.disable();
    if (map.touchPitch) map.touchPitch.disable();
    map.touchZoomRotate.enable(); map.touchZoomRotate.disableRotation();
    map.dragPan.enable(); map.scrollZoom.enable();
    map.doubleClickZoom.disable(); // double taps (e.g. on the S1 cards) were zooming the map by surprise
    // While a finger/mouse is on the map the camera must not move by itself, or it fights the drag.
    const box = map.getCanvasContainer();
    box.addEventListener('pointerdown', () => { touching = true; });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(ev, () => { touching = false; });
    const userMoved = (e) => { if (e.originalEvent) setFollow(false); };
    map.on('dragstart', userMoved);
    map.on('zoomstart', userMoved);
    const bounce = (e) => {
      if (!e.originalEvent || !ALLOWED) return;
      const c = map.getCenter();
      const lng = clamp(c.lng, ALLOWED[0], ALLOWED[2]), lat = clamp(c.lat, ALLOWED[1], ALLOWED[3]);
      if (lng !== c.lng || lat !== c.lat) map.easeTo({ center: [lng, lat], duration: 450 });
    };
    map.on('dragend', bounce);
    map.on('zoomend', bounce);
  }
  let touching = false;
  function setFollow(on) {
    st.follow = on;
    $('#recenter').classList.toggle('show', !on);
  }
  function recenter() {
    setFollow(true);
    if (st.mode === 'overview') return overviewCamera(500);
    if (!st.pos || !st.stretch) return;
    const s = st.stretch, p = st.pos;
    map.easeTo({ center: pointAt(s, p.at), bearing: cam.bearing ?? bearingAt(s, p.at, 15, 35), zoom: p.zoom + ZOOM_BOOST, pitch: p.pitch, padding: CAM_PADDING, duration: 600 });
  }

  // ───────────────────────── modes
  function setMode(mode, stretchId) {
    st.mode = mode;
    st.stretch = stretchId ? stretches[stretchId] : null;
    const ov = mode === 'overview';
    const vis = (id, on) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    for (const id of ['trip-fastest', 'trip-fastest-casing', 'trip-calm', 'trip-calm-casing', 'areac-fill', 'areac-line']) vis(id, ov);
    for (const id of ['driven', 'ahead', 'ahead-casing', 'lane-surface', 'lane-edge', 'lane-dash']) vis(id, !ov);
    showLanesOf(ov ? null : stretchId);
    for (const mk of overviewMarkers) mk.getElement().style.display = ov ? '' : 'none';
    carMarker.getElement().style.display = ov ? 'none' : '';
    if (ov) setSelectedRoute(st.sel);
    $('#etaCard').classList.toggle('show', !ov);
  }

  function setSelectedRoute(sel) {
    const other = sel === 'calm' ? 'fastest' : 'calm';
    map.setPaintProperty(`trip-${sel}`, 'line-color', C.primary);
    map.setPaintProperty(`trip-${sel}`, 'line-width', 7);
    map.setPaintProperty(`trip-${other}`, 'line-color', C.other);
    map.setPaintProperty(`trip-${other}`, 'line-width', 5);
    map.moveLayer(`trip-${sel}-casing`, 'driven');
    map.moveLayer(`trip-${sel}`, 'driven');
    timePills[sel].getElement().classList.add('sel');
    timePills[other].getElement().classList.remove('sel');
  }

  function overviewCamera(duration = 0) {
    const all = stretches.trip.coords.concat(stretches.calmTrip.coords);
    const b = all.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(all[0], all[0]));
    map.fitBounds(b, { padding: { left: 420 + 70, right: 80, top: 80, bottom: 70 }, bearing: 0, pitch: 0, duration });
  }

  // Draw car + route split + camera for a given position on the active stretch.
  // Smoothness: the camera eases towards the road direction / zoom / tilt instead of copying them every frame, and the
  // route lines (rebuilding them is the expensive part) are refreshed ~10 times a second instead of every frame.
  const cam = { bearing: null, car: null, zoom: 17, pitch: 55, ms: 0, snap: true };
  const lines = { at: -1, sid: null, ms: 0 };
  const angleTo = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
  function pose(at, zoom, pitch) {
    const s = st.stretch, nowMs = performance.now();
    const dt = Math.min(0.1, cam.ms ? (nowMs - cam.ms) / 1000 : 0.016);
    cam.ms = nowMs;
    const heading = bearingAt(s, at, 6), road = bearingAt(s, at, 15, 35);
    if (cam.snap || cam.bearing == null) { cam.bearing = road; cam.car = heading; cam.zoom = zoom; cam.pitch = pitch; cam.snap = false; }
    else {
      cam.bearing = angleTo(cam.bearing, road, 1 - Math.exp(-dt / 0.5));
      cam.car = angleTo(cam.car, heading, 1 - Math.exp(-dt / 0.15));
      const kz = 1 - Math.exp(-dt / 0.7);
      cam.zoom += (zoom - cam.zoom) * kz; cam.pitch += (pitch - cam.pitch) * kz;
    }
    const off = laneOffset(at);
    const yaw = (Math.atan2(laneOffset(at + 6) - laneOffset(at - 6), 12) * 180) / Math.PI; // steering while changing lane
    carMarker.setLngLat(offsetPoint(s, at, off)).setRotation(cam.car + yaw);
    showRoute(s, at); // every frame: the blue line always starts exactly under the car
    if (s.id !== lines.sid || nowMs - lines.ms > 200 || Math.abs(at - lines.at) > 20) {
      etaLive((s.startOnTrip || 0) + at);
      Object.assign(lines, { at, sid: s.id, ms: nowMs });
    }
    if (st.follow && !touching && !map.isEasing()) map.jumpTo({ center: pointAt(s, at), bearing: cam.bearing, zoom: cam.zoom + ZOOM_BOOST, pitch: cam.pitch, padding: CAM_PADDING });
    st.pos = { at, zoom, pitch };
  }

  // ───────────────────────── guidance level (what each level shows, from "Guidance levels — final")
  // L3 = the scenarios as designed. L2 = no focus moment, notifications not held. L1 = also no lane bar and no pin
  // (the blue instruction card stays, with the same information, at every level).
  const EMPTY_UI = { laneBar: null, instruction: null, nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null };
  function effUI(stepIndex) {
    const steps = SCN[st.s].steps, step = steps[stepIndex];
    const u = { ...EMPTY_UI, ...step.ui };
    u.focus = !u.etaBar && !u.routeChoice;
    if (st.level === 3 || u.routeChoice) return u;
    u.focus = false;
    u.nowPlaying = true;
    const held = u.notifications === 'held';
    const prevHeld = stepIndex > 0 && steps[stepIndex - 1].ui.notifications === 'held';
    u.notifications = held && !prevHeld ? 'live' : 'none'; // shows up right away, once
    if (st.level === 1) u.laneBar = null;
    return u;
  }
  function setLevel(l, { silent = false } = {}) {
    if (![1, 2, 3].includes(l)) return;
    const changed = l !== st.level;
    st.level = l;
    $('#levelBtn').dataset.level = l;
    $('#levelLabel').textContent = `L${l}`;
    if (!booted || !changed) return;
    if (scene && scene.kind === 'step') { applyGA(effUI(st.i), { stepIndex: st.i }); syncStepExtras(st.i); }
    if (!silent) {
      const lv = LEVELS.find((x) => x.id === l);
      $('#levelName').textContent = `Guidance · ${lv.name}`;
      $('#levelDesc').textContent = lv.short;
      const t = $('#levelToast');
      t.classList.add('show');
      clearTimeout(setLevel._t); setLevel._t = setTimeout(() => t.classList.remove('show'), 2200);
    }
  }

  // landmark colour (orange twin towers), pin, 3D buildings for the current step
  function syncStepExtras(stepIndex) {
    const step = SCN[st.s].steps[stepIndex];
    const drive = st.mode === 'drive' && !!step;
    const hl = drive && (step.landmarks || []).some((l) => l.highlighted && window.LANDMARKS[l.id]?.footprints) && st.level >= 2;
    map.setPaintProperty('lm-buildings', 'fill-extrusion-color', hl ? '#F28C28' : '#DCE1E8');
    const pinOn = drive && !!step.pin && st.level >= 2;
    if (pinOn) pinMarker.setLngLat(pointAt(st.stretch, step.pin.at));
    pinMarker.getElement().style.display = pinOn ? '' : 'none';
    const threeD = drive && !!step.camera?.threeD;
    map.setPaintProperty('buildings-3d', 'fill-extrusion-opacity', threeD ? 1 : 0); // opaque: the route must not show through
    map.setPaintProperty('lm-buildings', 'fill-extrusion-opacity', threeD ? 1 : 0);
  }

  // complex junctions (S2 Piazza Piemonte, S3 P.le De Agostini, S4 Papiniano → Corso Genova): 30% closer still,
  // on top of ZOOM_BOOST; the camera eases in on the x5 drive before the scenario and back out after it
  const JUNCTION_BOOST = Math.log2(1.3);
  const JUNCTION_STEPS = new Set(SCN.filter((sc) => sc.id !== 'S1').flatMap((sc) => sc.steps));
  const camOf = (step) => ({ zoom: (step.camera?.zoom ?? 17) + (JUNCTION_STEPS.has(step) ? JUNCTION_BOOST : 0), pitch: step.camera?.pitch ?? 55 });
  const isOverview = (step) => step.camera?.mode === 'overview';

  // ───────────────────────── overlay UI
  function firstLaneStepIndex() { return SCN[st.s].steps.findIndex((s) => s.ui.laneBar); }

  function applyGA(ui, { instant = false, stepIndex = st.i } = {}) {
    const ov = $('#overlay');
    $('#screen').dataset.tap = st.s === 0 && scene?.kind === 'step' ? `s1-${stepIndex}` : '';
    if (instant) ov.classList.add('instant');
    ui = { ...EMPTY_UI, ...ui };

    // lane bar
    const lb = $('#laneBar'), tiles = $('.lb-tiles', lb), card = $('.lb-card', lb);
    if (ui.laneBar) {
      const lanes = ui.laneBar.lanes;
      const sig = lanes.map((l) => l.arrow).join('|');
      if (tiles.dataset.sig !== sig) {
        tiles.innerHTML = lanes.map(() => `<div class="lb-tile"><span class="lb-check">${CHECK}</span><span class="lb-ic"></span></div>`).join('');
        $$('.lb-ic', tiles).forEach((e, k) => (e.outerHTML = arrowSVG(lanes[k].arrow)));
        tiles.dataset.sig = sig;
        if (lb.classList.contains('show') && !instant) { tiles.classList.remove('swap'); void tiles.offsetWidth; tiles.classList.add('swap'); }
      }
      $$('.lb-tile', tiles).forEach((t, k) => (t.className = `lb-tile ${lanes[k].state}`));
      card.classList.toggle('has-target', lanes.some((l) => l.state === 'target' || l.state === 'done'));
      lb.classList.add('show');
    } else lb.classList.remove('show');
    $('.lb-pill', lb).classList.toggle('show', !!ui.laneBar && stepIndex === firstLaneStepIndex());

    // instruction
    const ins = $('#instruction');
    if (ui.instruction) {
      const i = ui.instruction, sig = JSON.stringify(i);
      if (ins.dataset.sig !== sig) {
        const wasShown = ins.classList.contains('show');
        $('.in-arrow', ins).innerHTML = arrowSVG(i.arrow);
        $('.in-title', ins).textContent = i.title;
        $('.in-sub', ins).innerHTML = `<span>${i.subtitle || ''}</span>${i.icon ? `<span class="in-icon">${iconHTML(i.icon)}</span>` : ''}`;
        ins.dataset.sig = sig;
        if (wasShown && !instant) { ins.classList.remove('swap'); void ins.offsetWidth; ins.classList.add('swap'); }
      }
      ins.classList.add('show');
    } else ins.classList.remove('show');

    $('#nowPlaying').classList.toggle('show', !!ui.nowPlaying);
    // time + distance always visible while driving; arrival + route label hidden in the focus moment
    $('#etaCard').classList.toggle('focus', !!ui.focus);
    if (typeof ui.etaBar === 'object' && ui.etaBar.label) $('#etaRoute').textContent = ui.etaBar.label;

    $('#bell').classList.toggle('show', ui.notifications === 'held');
    if (ui.notifications === 'released') $('#releasedFrom').textContent = `1 message from ${ui.notifFrom || 'Marco'}`;
    $('#released').classList.toggle('show', ui.notifications === 'released');
    if (ui.notifications === 'live') $('#liveFrom').textContent = ui.notifFrom || 'Marco';
    $('#liveNotif').classList.toggle('show', ui.notifications === 'live');

    // route choice (S1)
    const rc = $('#routeChoice');
    if (ui.routeChoice) {
      const sel = ui.routeChoice.selected;
      $$('.rc-card', rc).forEach((c) => c.classList.toggle('selected', c.dataset.route === sel));
      rc.classList.add('show');
    } else rc.classList.remove('show');

    if (instant) { void ov.offsetWidth; ov.classList.remove('instant'); }
  }

  const hhmm = (mins) => { const [h, m] = TRIP.departure.split(':').map(Number); const d = new Date(2000, 0, 1, h, m + Math.round(mins)); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function etaLive(tripAt) {
    const total = data.routes.fastest.distance;
    const remaining = Math.max(0, total - tripAt);
    const min = Math.max(1, Math.round((TRIP.fastestMin * remaining) / total));
    $('#etaMin').textContent = `${min} min`;
    $('#etaKm').textContent = `${(remaining / 1000).toFixed(1)} km`;
    $('#etaArr').textContent = `Arrival ${hhmm(TRIP.fastestMin)}`;
  }

  async function doTap(target) {
    const el = target === 'fastestCard' ? $('.rc-card[data-route="fastest"]') : $('#rcStart');
    if (!el || !$('#routeChoice').classList.contains('show')) return;
    const r = el.getBoundingClientRect(), sr = $('#screen').getBoundingClientRect();
    const x = (r.left + r.width * (target === 'fastestCard' ? 0.62 : 0.5) - sr.left) / SCALE;
    const y = (r.top + r.height * 0.5 - sr.top) / SCALE;
    const rip = document.createElement('span');
    rip.className = 'ripple';
    rip.style.left = `${(x * SCALE - (r.left - sr.left)) / SCALE}px`;
    rip.style.top = `${(y * SCALE - (r.top - sr.top)) / SCALE}px`;
    el.appendChild(rip);
    const dot = document.createElement('span');
    dot.className = 'tap-dot'; dot.style.left = `${x}px`; dot.style.top = `${y}px`;
    $('#screen').appendChild(dot);
    setTimeout(() => { rip.remove(); dot.remove(); }, 700);
    await sleep(420);
  }

  // ───────────────────────── the shared video clock → scene
  let clock = null, offset = 0, mode = 'step';
  const videoTime = () => (!clock ? 0 : clock.playing ? clock.t + ((Date.now() + offset - clock.at) / 1000) * clock.rate : clock.t);

  // Where the timeline is at video time t: inside a scenario step (car moving towards the next step), or between two
  // scenarios (x5 drive along the whole route from the end of one to the start of the next).
  function sceneAt(t) {
    const S = TLD.scenarios;
    let s = 0;
    for (let k = 0; k < S.length; k++) if (t >= S[k].steps[0] - 1e-6) s = k;
    const sc = S[s];
    if (t >= sc.end && s < S.length - 1) return { kind: 'between', s, next: s + 1, p: clamp((t - sc.end) / (S[s + 1].steps[0] - sc.end), 0, 1) };
    let i = 0;
    for (let k = 0; k < sc.steps.length; k++) if (t >= sc.steps[k] - 1e-6) i = k;
    const hold = Math.max(sc.steps[i], (sc.holdUntil && sc.holdUntil[i]) || 0); // e.g. S4: waiting at the red light
    const tNext = i < sc.steps.length - 1 ? sc.steps[i + 1] : null;
    return { kind: 'step', s, i, p: tNext == null ? 0 : clamp((t - hold) / (tNext - hold), 0, 1) };
  }
  const stepOf = (s, i) => SCN[s].steps[i];
  const scenarioOf = (sc) => sc.s; // the x5 drive after a scenario still belongs to it
  // black screen with a fade when the scenario changes (the Windshield does the same at the same moments)
  const fade = {
    el: null,
    out() { this.el.classList.add('on'); },
    cut() { this.el.classList.add('on', 'cut'); void this.el.offsetWidth; this.el.classList.remove('cut'); },
    in(delay) { clearTimeout(this.t); this.t = setTimeout(() => this.el.classList.remove('on'), delay); },
  };
  const tripPos = (s, i) => (stretches[SCN[s].stretch].startOnTrip || 0) + stepOf(s, i).car.at;

  let scene = null, sceneKey = '', lastT = null, flying = false, enterToken = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (!booted || !clock || !TLD) return;
    const t = videoTime();
    const next = sceneAt(t);
    const key = next.kind === 'between' ? `B${next.s}` : `${next.s}:${next.i}`;
    const expected = lastT == null ? 0 : (clock.playing ? 0.25 * clock.rate + 0.3 : 0.05);
    const jumped = lastT == null || Math.abs(t - lastT) > expected;
    lastT = t;
    if (key !== sceneKey) {
      const prev = scene; scene = next; sceneKey = key;
      const newScenario = prev && scenarioOf(prev) !== scenarioOf(next);
      if (jumped) cam.snap = true;
      // black only when you jump to another scenario; driving into it (x5 drive → scenario) blends without a cut
      if (newScenario && jumped) { fade.cut(); fade.in(600); }
      enterScene(next, prev, jumped);
    } else scene = next;
    if (flying) return;
    draw(next);
  }

  // A new step (or a between-scenarios stretch) begins: switch mode/stretch and apply its screen.
  async function enterScene(sc, prev, jumped) {
    const token = ++enterToken;
    if (sc.kind === 'between') {
      st.s = sc.s; st.i = SCN[sc.s].steps.length - 1;
      flying = false;
      setMode('drive', 'trip');
      applyGA({ ...EMPTY_UI, etaBar: true }, { instant: jumped, stepIndex: -1 }); // no instructions, only time + distance
      syncStepExtras(-1);
      return;
    }
    st.s = sc.s; st.i = sc.i;
    const step = stepOf(sc.s, sc.i);
    const natural = !jumped && prev && prev.kind === 'step' && prev.s === sc.s && prev.i === sc.i - 1;
    if (isOverview(step)) {
      flying = false;
      st.sel = step.ui.routeChoice?.selected || 'calm';
      if (natural && step.tap) await doTap(step.tap);
      if (token !== enterToken) return;
      setMode('overview');
      if (st.follow) overviewCamera(0);
      applyGA(effUI(sc.i), { instant: jumped, stepIndex: sc.i });
      return;
    }
    const prevStep = prev && prev.kind === 'step' ? stepOf(prev.s, prev.i) : null;
    if (natural && prevStep && isOverview(prevStep)) {
      // Start → navigation view: tap, then fly from the route overview to the driving camera
      if (step.tap) await doTap(step.tap);
      if (token !== enterToken) return;
      applyGA(EMPTY_UI, { stepIndex: sc.i });
      setMode('drive', SCN[sc.s].stretch);
      const c = camOf(step), s = st.stretch;
      carMarker.setLngLat(pointAt(s, step.car.at)).setRotation(bearingAt(s, step.car.at, 3));
      showRoute(s, step.car.at);
      etaLive((s.startOnTrip || 0) + step.car.at);
      flying = true;
      await new Promise((res) => {
        map.flyTo({ center: pointAt(s, step.car.at), zoom: c.zoom + ZOOM_BOOST, pitch: c.pitch, bearing: bearingAt(s, step.car.at, 15, 35), padding: CAM_PADDING, duration: 2600, curve: 1.3, essential: true });
        map.once('moveend', res);
      });
      if (token !== enterToken) return;
      flying = false;
      cam.snap = true;
      applyGA(effUI(sc.i), { stepIndex: sc.i });
      syncStepExtras(sc.i);
      return;
    }
    flying = false;
    setMode('drive', SCN[sc.s].stretch);
    applyGA(effUI(sc.i), { instant: jumped, stepIndex: sc.i });
    syncStepExtras(sc.i);
  }

  // Where the car is, from the video log (data/timeline.json → drive: [video s, metres on the trip]). A monotone cubic
  // through the points: the car accelerates and brakes smoothly, never rolls back, and stands still at the stops.
  // Without that data the old step-to-step interpolation (fallback) is used.
  let driveFn = null;
  function buildDrive(pts) {
    if (!pts || pts.length < 2) return null;
    const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), n = x.length;
    const h = [], dl = [];
    for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); dl.push((y[i + 1] - y[i]) / (x[i + 1] - x[i])); }
    const m = new Array(n).fill(0); // Fritsch–Carlson slopes
    m[0] = dl[0]; m[n - 1] = dl[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (dl[i - 1] * dl[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }
    }
    for (let i = 0; i < n - 1; i++) if (dl[i] === 0) { m[i] = 0; m[i + 1] = 0; } // stops stay flat
    return (t) => {
      if (t <= x[0]) return y[0];
      if (t >= x[n - 1]) return y[n - 1];
      let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
      const u = (t - x[i]) / h[i], u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * h[i] * m[i + 1];
    };
  }
  // position on stretch s (metres from its start) at the current video time
  function driveAt(s, fallback) {
    if (!driveFn || !s) return fallback;
    return clamp(driveFn(videoTime()) - (s.startOnTrip || 0), 0, s.length);
  }

  // Every frame: place the car where the video is.
  function draw(sc) {
    if (st.mode !== 'drive') return;
    if (sc.kind === 'between') {
      const a = tripPos(sc.s, SCN[sc.s].steps.length - 1), b = tripPos(sc.next, 0);
      // in the last ~2.5 s before the next scenario the 2D camera tilts and zooms into that scenario's camera, so the
      // x5 drive flows straight into it
      const c0 = camOf(stepOf(sc.next, 0));
      const remain = clock && clock.playing ? (TLD.scenarios[sc.next].steps[0] - videoTime()) / clock.rate : Infinity;
      const k = smooth(0, 1, 1 - remain / 2.5);
      pose(driveAt(st.stretch, lerp(a, b, sc.p)), lerp(BETWEEN_CAM.zoom, c0.zoom, k), lerp(BETWEEN_CAM.pitch, c0.pitch, k));
      return;
    }
    const steps = SCN[sc.s].steps, A = steps[sc.i], B = steps[sc.i + 1];
    if (isOverview(A)) return;
    const ca = camOf(A);
    const fallback = !B || isOverview(B) ? A.car.at : lerp(A.car.at, B.car.at, sc.p);
    if (!B || isOverview(B)) { pose(driveAt(st.stretch, fallback), ca.zoom, ca.pitch); return; }
    const cb = camOf(B);
    pose(driveAt(st.stretch, fallback), lerp(ca.zoom, cb.zoom, sc.p), lerp(ca.pitch, cb.pitch, sc.p));
  }

  // ───────────────────────── network (server.mjs)
  const net = window.GoAheadNet('central', (m) => {
    if (m.type !== 'clock') return;
    offset = m.serverNow - Date.now();
    clock = m.clock;
    mode = m.mode;
    setLevel(m.level);
  });

  function fitScreen() {
    SCALE = Math.min(innerWidth / W, innerHeight / H);
    $('#bezel').style.transform = `scale(${SCALE})`;
    $('#stage').style.width = `${W * SCALE}px`;
    $('#stage').style.height = `${H * SCALE}px`;
  }

  function toast(msg, ms = 1800) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
  }

  // ───────────────────────── on-screen controls of the Central screen itself
  function bindUI() {
    $('#levelBtn').addEventListener('click', () => net.send({ cmd: 'level', level: (st.level % 3) + 1 }));
    $('#recenter').addEventListener('click', recenter);
    // S1 can be played from the Central screen too: tapping the right thing goes to the next step for everyone
    const inS1 = (i) => scene && scene.kind === 'step' && scene.s === 0 && scene.i === i;
    $('.rc-card[data-route="fastest"]').addEventListener('click', () => { if (inS1(0)) net.send({ cmd: 'next' }); });
    $('#rcStart').addEventListener('click', () => { if (inS1(1)) net.send({ cmd: 'next' }); });
    // full screen (where the browser supports it); the button hides itself after a few seconds
    const fs = $('#fsBtn');
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req || window.self !== window.top) fs.remove(); // inside Mixd the whole page goes full screen, not this pane
    else {
      fs.addEventListener('click', () => { req.call(el); });
      let t;
      const wake = () => { if (document.fullscreenElement || document.webkitFullscreenElement) { fs.classList.remove('show'); return; } fs.classList.add('show'); clearTimeout(t); t = setTimeout(() => fs.classList.remove('show'), 3000); };
      addEventListener('pointermove', wake); addEventListener('pointerdown', wake);
      document.addEventListener('fullscreenchange', wake); document.addEventListener('webkitfullscreenchange', wake);
      wake();
    }
    // keyboard (useful when the Central screen runs on the Mac): sent through the server like the Control screen
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowLeft' || k === ' ') e.preventDefault();
      if (k >= '1' && k <= String(SCN.length)) net.send({ cmd: 'select', s: +k - 1 });
      else if (k === 'ArrowRight') net.send({ cmd: 'next' });
      else if (k === 'ArrowLeft') net.send({ cmd: 'prev' });
      else if (k === ' ') net.send({ cmd: clock && clock.playing ? 'pause' : 'play' });
      else if (k === 'm' || k === 'M') net.send({ cmd: 'mode', mode: mode === 'auto' ? 'step' : 'auto' });
      else if (k === 'l' || k === 'L') net.send({ cmd: 'level', level: (st.level % 3) + 1 });
    });
  }

  const ready = init();
  window.__goahead = { st, stretches, ready, map: () => map, laneOffset, laneZones, sceneAt: (t) => sceneAt(t), videoTime: () => videoTime() };
  ready.catch((e) => { console.error(e); toast('Failed to load: ' + e.message, 6000); });
})();
