/* Go Ahead – Central screen (car screen, 1180 × 820).
   Driven by the shared clock (server.mjs; timeline built from data/scenarios/S*.json): one scenario at a time, each with its own video clip.
   The car position on the map is computed from the clip time, so the screen stays in sync with the video.
   Start (route choice) is different: no timeline, the screen is explored freely (Where to? → route choice → info,
   junction previews, preferences → Start); the Control's Reset puts it back to "Where to?".
   Look: Figma "Design System" → FINAL (css/tokens.css); theme dark/light chosen on the Control.
   Sound: none here (music and voice play on the Windshield device, see windshield.html). */
(() => {
  'use strict';

  const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
  const W = 1180, H = 820;
  const CAM_PADDING = { top: 330, bottom: 0, left: 0, right: 0 }; // puts the car in the lower third
  const ZOOM_BOOST = Math.log2(1.3); // the whole driving map 30% closer (added on top of every camera zoom)

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const line = (coords) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.length > 1 ? coords : [coords[0], coords[0]] } });
  const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ms = (name, cls = '') => `<i class="ms ${cls}">${esc(name)}</i>`;

  const SCN = window.SCENARIOS;
  const LEVELS = window.GUIDANCE_LEVELS;
  let data, TLD, map, carMarker, SCALE = 1, ALLOWED = null, booted = false, baseStyle = null, lmLayer = null;
  let theme = 'dark';
  const stretches = {};
  const rcMarkers = { all: [], choice: [], pills: {}, junctions: {} };
  const st = { s: 0, i: 0, mode: null, stretch: null, pos: null, follow: true, level: 3 };

  // ───────────────────────── colours of the map (Figma FINAL → Colors: "Map details" and the route choice palette)
  const PAL = {
    drive: {
      dark: { bg: '#0D1112', water: '#15232A', park: '#142019', land: '#0D1112', street: '#3A4446', minor: '#2C3537', casing: '#4A555A', rail: '#232B2D', label: '#9FAAAC', halo: '#0D1112',
        bTop: '#2A3335', bSide: '#232B2D', lane: 'rgba(159,170,172,0.6)', edge: '#4A555A', zebra: '#D4DBDD' },
      light: { bg: '#E3E8EA', water: '#C9DCE6', park: '#D3E4D5', land: '#E3E8EA', street: '#FFFFFF', minor: '#F1F4F5', casing: '#FFFFFF', rail: '#D3DBDE', label: '#56605F', halo: '#FFFFFF',
        bTop: '#F7F9FA', bSide: '#ECEFF1', lane: 'rgba(163,173,178,0.7)', edge: '#FFFFFF', zebra: '#8E989D' },
    },
    choice: {
      dark: { bg: '#20272A', water: '#22313A', park: '#26332D', land: '#20272A', street: '#3B4649', minor: '#2B3437', casing: '#3B4649', rail: '#2B3437', label: '#A6B0B2', halo: '#20272A',
        bTop: '#2A3335', bSide: '#232B2D', lane: 'rgba(166,176,178,0.5)', edge: '#3B4649', zebra: '#D4DBDD' },
      light: { bg: '#E3E8EA', water: '#C9DCE6', park: '#D3E4D5', land: '#E3E8EA', street: '#FFFFFF', minor: '#F1F4F5', casing: '#FFFFFF', rail: '#D3DBDE', label: '#56605F', halo: '#FFFFFF',
        bTop: '#F7F9FA', bSide: '#ECEFF1', lane: 'rgba(163,173,178,0.7)', edge: '#FFFFFF', zebra: '#8E989D' },
    },
  };
  const UI = {
    dark: { blue: '#5B9BFF', teal: '#3CCBC0', yellow: '#C7A044', orange: '#FF9466', rcTeal: '#3CCBC0', rcBlue: '#5B9BFF', rcPin: '#C7A044', rcGround: '#20272A', rcPanel: '#1A2023', you: '#EEF2F2' },
    light: { blue: '#005D97', teal: '#026F5B', yellow: '#BD871C', orange: '#C2360C', rcTeal: '#00A98A', rcBlue: '#3069A8', rcPin: '#CBA436', rcGround: '#E3E8EA', rcPanel: '#F7F9FA', you: '#101415' },
  };
  const ui = () => UI[theme];
  const palette = () => PAL[st.mode === 'overview' ? 'choice' : 'drive'][theme];

  // which paint property of each base-map layer takes which palette colour
  function paintKeys(l) {
    const id = l.id, sl = l['source-layer'];
    if (id === 'background') return { 'background-color': 'bg' };
    if (id === 'water') return { 'fill-color': 'water' };
    if (id === 'waterway') return { 'line-color': 'water' };
    if (id === 'park' || id === 'landcover_wood') return { 'fill-color': 'park' };
    if (id.startsWith('landcover') || id === 'landuse_residential' || id === 'aeroway-area') return { 'fill-color': 'land' };
    if (id === 'building') return { 'fill-color': 'bTop', 'fill-outline-color': 'bTop' };
    if (id.startsWith('boundary')) return { 'line-color': 'land' };
    if (sl === 'aeroway' && l.type === 'line') return { 'line-color': 'minor' };
    if (sl === 'transportation' && l.type === 'line') {
      if (id.startsWith('railway')) return { 'line-color': 'rail' };
      if (id.includes('casing')) return { 'line-color': 'casing' };
      if (/minor|path|pier|subtle/.test(id)) return { 'line-color': 'minor' };
      return { 'line-color': 'street' };
    }
    if (sl === 'transportation' && l.type === 'fill') return { 'fill-color': 'minor' };
    if (l.type === 'symbol' && l.layout && l.layout['text-field'] !== undefined) return { 'text-color': 'label', 'text-halo-color': 'halo' };
    return null;
  }
  // the base style recoloured once (so the first frame already has the right colours)
  function restyle(style, p) {
    for (const l of style.layers) {
      const k = paintKeys(l);
      if (!k) continue;
      l.paint = l.paint || {};
      for (const [prop, key] of Object.entries(k)) l.paint[prop] = p[key];
      if (l.type === 'symbol' && l.paint['text-halo-width'] == null) l.paint['text-halo-width'] = 1.2;
      if (l.paint['line-opacity'] != null && l['source-layer'] === 'transportation') delete l.paint['line-opacity'];
    }
    return style;
  }
  function applyMapTheme(m = map, p = palette(), withRoute = true) {
    if (!m || !baseStyle) return;
    for (const l of baseStyle.layers) {
      const k = paintKeys(l);
      if (!k || !m.getLayer(l.id)) continue;
      for (const [prop, key] of Object.entries(k)) m.setPaintProperty(l.id, prop, p[key]);
    }
    const set = (id, prop, v) => { if (m.getLayer(id)) m.setPaintProperty(id, prop, v); };
    set('buildings-3d', 'fill-extrusion-color', p.bSide);
    set('lm-dim', 'fill-extrusion-color', p.bSide);
    set('lane-surface', 'fill-color', p.street);
    set('lane-edge', 'line-color', p.edge);
    set('lane-dash', 'line-color', p.lane);
    set('rr-road', 'line-color', p.street);
    set('rr-lane', 'line-color', p.zebra);
    set('rr-cross', 'line-color', p.zebra);
    const u = ui();
    set('areac-fill', 'fill-color', u.orange);
    set('areac-line', 'line-color', u.orange);
    set('pv-route', 'line-color', u.rcBlue);
    if (m === map && withRoute) {
      routeGeo.p = -1;
      if (st.mode === 'overview') setSelectedRoute(rc.sel);
      else if (st.stretch && st.pos) showRoute(st.stretch, st.pos.at);
    }
    m.setLight({ anchor: 'map', color: '#ffffff', intensity: theme === 'dark' ? 0.25 : 0.35, position: [1.5, 210, 40] });
  }
  function setTheme(t) {
    if (t !== 'dark' && t !== 'light') return;
    if (t === theme && document.documentElement.dataset.theme === t) return;
    theme = t;
    document.documentElement.dataset.theme = t;
    if (!booted) return;
    applyMapTheme();
    if (lmLayer) lmLayer.setTheme(t);
    if (pv.map) { applyMapTheme(pv.map, PAL.drive[t], false); pv.lm && pv.lm.setTheme(t); }
    paintRcSvgs();
  }

  // ───────────────────────── icons
  const CAR_SVG = '<svg viewBox="0 0 48 48"><path d="M24 5L38.5 41 24 32.5 9.5 41z" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/></svg>';
  // roundabout (Figma cards spec, D): only the movement, entry from the bottom, anticlockwise, out at the exit angle
  function roundaboutSVG(exitDeg) {
    const cx = 48, cy = 46, r = 18, R = 40, rad = (a) => (a * Math.PI) / 180;
    const P = (a, rr) => [cx + rr * Math.cos(rad(a)), cy - rr * Math.sin(rad(a))];
    let d = 'M 48 92 L 48 64', a = -90;
    while (a < exitDeg - 0.01) {
      const b = Math.min(a + 90, exitDeg), h = (4 / 3) * Math.tan(rad(b - a) / 4) * r;
      const [x0, y0] = P(a, r), [x3, y3] = P(b, r);
      const t0 = [-Math.sin(rad(a)), -Math.cos(rad(a))], t1 = [-Math.sin(rad(b)), -Math.cos(rad(b))];
      d += ` C ${x0 + h * t0[0]} ${y0 + h * t0[1]} ${x3 - h * t1[0]} ${y3 - h * t1[1]} ${x3} ${y3}`;
      a = b;
    }
    const [ex, ey] = P(exitDeg, R);
    d += ` L ${ex} ${ey}`;
    const ux = Math.cos(rad(exitDeg)), uy = -Math.sin(rad(exitDeg)), px = -uy, py = ux;
    const head = `M ${ex - 10 * ux + 10 * px} ${ey - 10 * uy + 10 * py} L ${ex} ${ey} L ${ex - 10 * ux - 10 * px} ${ey - 10 * uy - 10 * py}`;
    return `<svg viewBox="0 0 96 96" width="96" height="96" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/><path d="${head}"/></svg>`;
  }
  // dashed lane line drawn UNDER the lane-change arrow (x 61 for Move left, 71 for Move right; y 32–98)
  const laneLineSVG = (x) => `<svg class="lane-line" style="left:${x - 2 - 2}px" width="4" height="66" viewBox="0 0 4 66"><line x1="2" y1="2" x2="2" y2="64" stroke="var(--text-2)" stroke-opacity=".6" stroke-width="4" stroke-linecap="round" stroke-dasharray="8 9"/></svg>`;
  // Start map markers, recoloured with the theme
  const YOU_SVG = () => { const c = ui().you; return `<svg viewBox="0 0 120 120" width="120" height="120"><defs><linearGradient id="yc" x1="60" y1="0" x2="116" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><circle cx="60" cy="60" r="28" fill="${c}" fill-opacity=".14"/><path d="M60 60L108.5 32C118.5 49.3 118.5 70.7 108.5 88Z" fill="url(#yc)"/><circle cx="60" cy="60" r="12.5" fill="${c}" stroke="${theme === 'dark' ? '#20272A' : '#fff'}" stroke-width="3" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.3))"/></svg>`; };
  const DEST_SVG = () => { const u = ui(); return `<svg viewBox="0 0 54 68" width="54" height="68"><circle cx="27" cy="57" r="9" fill="${u.rcPanel}" stroke="${u.rcGround}" stroke-width="4"/><path d="M27 56C19 46 7 35 7 24C7 13 16 4 27 4C38 4 47 13 47 24C47 35 35 46 27 56Z" fill="${u.rcPin}" stroke="${u.rcGround}" stroke-width="2" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.3))"/><circle cx="27" cy="24" r="7" fill="${u.rcGround}"/></svg>`; };
  function paintRcSvgs() {
    if (rcMarkers.you) rcMarkers.you.getElement().innerHTML = YOU_SVG();
    if (rcMarkers.dest) rcMarkers.dest.getElement().innerHTML = DEST_SVG();
  }

  // distance format (cards spec): ≥ 1000 m "1.2 km" · 100–999 m to 50 m · under 100 m to 10 m
  const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : m >= 100 ? `${Math.round(m / 50) * 50} m` : `${Math.max(0, Math.round(m / 10) * 10)} m`);
  const hhmm = (mins) => { const [h, m] = TRIP.departure.split(':').map(Number); const d = new Date(2000, 0, 1, h, m + Math.round(mins)); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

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


  // ───────────────────────── init
  async function init() {
    fade.el = $('#fade');
    fitScreen();
    addEventListener('resize', fitScreen);
    loadHands();
    [data, TLD] = await Promise.all([fetch('data/routes.json').then((r) => r.json()), fetch('data/timeline.json').then((r) => r.json())]);
    driveFns = TLD.scenarios.map((sc) => buildDrive(sc.drive));
    laneData = await fetch('data/lanes.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    roadsData = await fetch('data/roads.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const areaC = await fetch('data/areac.geojson').then((r) => r.json()).catch(() => null);
    buildingsData = await fetch('data/buildings.geojson').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const ov = window.STRETCH_OVERRIDES || {};
    for (const [id, s] of Object.entries(data.stretches)) {
      stretches[id] = makeStretch(id, ov[id] && ov[id].length > 1 ? ov[id] : s.coordinates, { startOnTrip: s.startOnTrip, standalone: !!s.standalone });
    }
    stretches.trip = makeStretch('trip', data.routes.fastest.coordinates, { startOnTrip: 0 });
    stretches.calmTrip = makeStretch('calmTrip', data.routes.calm.coordinates, { startOnTrip: 0 });
    const all = stretches.trip.coords.concat(stretches.calmTrip.coords);
    const PAD = 0.012; // ~1.3 km of free panning around the trip, like Google Maps' soft limits
    ALLOWED = [Math.min(...all.map((c) => c[0])) - PAD, Math.min(...all.map((c) => c[1])) - PAD, Math.max(...all.map((c) => c[0])) + PAD, Math.max(...all.map((c) => c[1])) + PAD];
    // the kiosk's front faces the road where the car waits (S3, 240 m)
    if (window.LANDMARKS?.florist && stretches.s4) window.LANDMARKS.florist.front = pointAt(stretches.s4, 240);
    // landmarks drawn bigger (scale) and/or closer to the road (nearRoad = metres from the route line to their centre)
    for (const lm of Object.values(window.LANDMARKS || {})) {
      if (!lm.footprints || (!lm.scale && !lm.nearRoad)) continue;
      const sc = SCN.find((x) => x.steps.some((st_) => (st_.landmarks || []).some((l) => window.LANDMARKS[l.id] === lm)));
      const s = sc && stretches[sc.stretch];
      lm.footprints = lm.footprints.map((fp) => {
        const c = turf.centroid(turf.polygon([fp])).geometry.coordinates, k = lm.scale || 1;
        let move = [0, 0];
        if (s && lm.nearRoad) {
          const np = turf.nearestPointOnLine(line(s.coords), c), dist = turf.distance(c, np, { units: 'meters' });
          const f = dist > lm.nearRoad ? (dist - lm.nearRoad) / dist : 0;
          move = [(np.geometry.coordinates[0] - c[0]) * f, (np.geometry.coordinates[1] - c[1]) * f];
        }
        return fp.map(([x, y]) => [c[0] + (x - c[0]) * k + move[0], c[1] + (y - c[1]) * k + move[1]]);
      });
      lm.c = turf.centroid(turf.polygon([lm.footprints[0]])).geometry.coordinates;
    }

    baseStyle = await (await fetch(STYLE_URL)).json();
    map = new maplibregl.Map({
      container: 'map', style: restyle(structuredClone(baseStyle), PAL.choice[theme]), center: data.start.c, zoom: 16, pitch: 0,
      attributionControl: { compact: true }, maxPitch: 70, minZoom: 12, maxZoom: 19,
      pixelRatio: Math.max(2, window.devicePixelRatio || 1),
      canvasContextAttributes: { antialias: true },
    });
    window.__map = map;
    await new Promise((r) => map.on('load', r));
    addLayers(map, areaC);
    document.querySelectorAll('.maplibregl-ctrl-attrib').forEach((e) => e.classList.remove('maplibregl-compact-show'));
    addMarkers();
    setupInteraction();
    bindUI();
    fillRcTexts();
    setLevel(st.level, { silent: true });
    booted = true;
    applyMapTheme();
    requestAnimationFrame(frame);
  }
  let buildingsData = null;
  const BH = { h: null, b: null }; // height / base expressions of the 3D buildings (scaled while they rise)
  const BUILDING_OPACITY = 0.8; // 3D buildings at 80%, so the road stays readable through them; landmarks stay solid

  // 2D → 3D: the buildings (and the landmark models) rise from the ground; 3D → 2D: they sink back.
  // Heights can't use a paint transition (they are data expressions), so a scale factor k is animated by hand.
  const rise = { k: 0, target: 0, raf: 0 };
  function applyRise(k) {
    map.setPaintProperty('buildings-3d', 'fill-extrusion-height', ['*', BH.h, k]);
    map.setPaintProperty('buildings-3d', 'fill-extrusion-base', ['*', BH.b, k]);
    map.setPaintProperty('lm-dim', 'fill-extrusion-height', ['*', ['get', 'height'], k]);
    if (lmLayer) lmLayer.setRise(k);
  }
  function setRise(target, instant = false) {
    if (target === rise.target && !instant) return;
    rise.target = target;
    cancelAnimationFrame(rise.raf);
    if (instant) { rise.k = target; applyRise(target); return; }
    // smootherstep (zero speed and zero acceleration at both ends): no jolt when the rise starts or stops
    const from = rise.k, t0 = performance.now(), ms = target > from ? 1600 : 900;
    const step = (now) => {
      const u = Math.min(1, (now - t0) / ms), e = u * u * u * (u * (u * 6 - 15) + 10);
      rise.k = from + (target - from) * e;
      applyRise(rise.k);
      if (u < 1) rise.raf = requestAnimationFrame(step);
    };
    rise.raf = requestAnimationFrame(step);
  }

  // 3D buildings source + layer (used by the main map and by the junction preview)
  function addBuildings(m, opacity) {
    const p = PAL.drive[theme];
    const paint = { 'fill-extrusion-opacity': opacity, 'fill-extrusion-opacity-transition': { duration: 700 }, 'fill-extrusion-vertical-gradient': true, 'fill-extrusion-color': p.bSide };
    if (buildingsData && buildingsData.features?.length) {
      m.addSource('osm-buildings', { type: 'geojson', data: buildingsData });
      Object.assign(BH, { h: ['get', 'h'], b: ['get', 'b'] });
      m.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'osm-buildings', paint: { ...paint, 'fill-extrusion-height': BH.h, 'fill-extrusion-base': BH.b } });
    } else {
      Object.assign(BH, { h: ['let', 'h', ['coalesce', ['get', 'render_height'], 5], ['case', ['==', ['var', 'h'], 5], 18, ['var', 'h']]], b: ['coalesce', ['get', 'render_min_height'], 0] });
      m.addLayer({
        id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: { ...paint, 'fill-extrusion-height': BH.h, 'fill-extrusion-base': BH.b },
      });
    }
  }

  function addLayers(m, areaC) {
    const empty = line([[0, 0], [0, 0]]);
    addLaneLayers();
    addRealRoads(m);
    // Start: Area C zone (heads-up = orange), under everything else
    m.addSource('areac', { type: 'geojson', data: areaC || { type: 'FeatureCollection', features: [] } });
    m.addLayer({ id: 'areac-fill', type: 'fill', source: 'areac', layout: { visibility: 'none' }, paint: { 'fill-color': ui().orange, 'fill-opacity': 0.08 } });
    m.addLayer({ id: 'areac-line', type: 'line', source: 'areac', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': ui().orange, 'line-opacity': 0.7, 'line-width': 2, 'line-dasharray': [3, 2] } });
    // routes of the route choice: Calmer teal, Fastest blue; the selected one on top, the other at 55%
    m.addSource('trip-calm', { type: 'geojson', data: line(stretches.calmTrip.coords) });
    m.addSource('trip-fastest', { type: 'geojson', data: line(stretches.trip.coords) });
    const lay = { 'line-cap': 'round', 'line-join': 'round' };
    for (const r of ['calm', 'fastest']) {
      m.addLayer({ id: `trip-${r}-casing`, type: 'line', source: `trip-${r}`, layout: { ...lay, visibility: 'none' }, paint: { 'line-color': ui().rcGround, 'line-width': 12, 'line-opacity': 0 } });
      m.addLayer({ id: `trip-${r}`, type: 'line', source: `trip-${r}`, layout: { ...lay, visibility: 'none' }, paint: { 'line-color': ui().rcBlue, 'line-width': 7, 'line-opacity-transition': { duration: 200 } } });
    }
    // driving route: one geometry, the part already driven = blue 40%, the rest = blue, cut at the car (line-gradient)
    m.addSource('route', { type: 'geojson', data: empty, lineMetrics: true });
    const lanePx = (z) => (LANE_W * 512 * 2 ** z) / (40075016.686 * Math.cos((45.46 * Math.PI) / 180));
    const routeWidth = (extra) => ['interpolate', ['exponential', 2], ['zoom'], 12, 4 + extra, 16, 6 + extra, 17.5, lanePx(17.5) + extra, 22, lanePx(22) + extra];
    m.addLayer({ id: 'driven', type: 'line', source: 'route', layout: lay, paint: { 'line-gradient': cutAt(0, ui().blue, false), 'line-width': routeWidth(0), 'line-opacity': 0.4 } });
    m.addLayer({ id: 'ahead', type: 'line', source: 'route', layout: lay, paint: { 'line-gradient': cutAt(0, ui().blue, true), 'line-width': routeWidth(0) } });
    // 3D buildings (100% opacity, only around junctions) go above the route lines: lines lie flat on the ground, so the
    // buildings standing in front of them hide them (correct perspective) instead of being painted over.
    addBuildings(m, 0);
    // landmarks while not highlighted: grey like every other building (filter set per step)
    const lmFeatures = [];
    for (const [id, lm] of Object.entries(window.LANDMARKS || {})) {
      for (const fp of lm.footprints || []) {
        const poly = turf.polygon([fp]);
        poly.properties = { id, height: lm.model === 'gemelli' ? 27 : (lm.model === 'kiosk' ? 2.8 : lm.height || 4) * (lm.scale || 1) };
        lmFeatures.push(poly);
      }
    }
    m.addSource('lm-buildings', { type: 'geojson', data: { type: 'FeatureCollection', features: lmFeatures } });
    m.addLayer({
      id: 'lm-dim', type: 'fill-extrusion', source: 'lm-buildings',
      paint: { 'fill-extrusion-color': PAL.drive[theme].bSide, 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0, 'fill-extrusion-opacity-transition': { duration: 700 }, 'fill-extrusion-vertical-gradient': true },
    });
    // highlighted landmarks: low-poly yellow models with a soft glow (three.js, js/landmarks3d.js)
    if (window.THREE && window.GoAheadLandmarks) {
      lmLayer = window.GoAheadLandmarks.layer(m, { id: 'landmarks-3d', theme });
      m.addLayer(lmLayer);
    }
  }

  // Real lanes all along the route. Two sources:
  //  - data/lanes.json (tools/build-lanes.mjs): lane count of the car's side of the road from OpenStreetMap, for the
  //    whole trip and each scenario stretch. On two-way roads the car's lanes sit right of the centre line (shift).
  //  - scenarios.js → ROUTE_LANES: hand-made lanes at the S1 / S3 junctions, driven by the steps' car.offset. They win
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
    const keepOut = man.map((z) => [z.from - TAPER - 15, z.to + MERGE + 15]).concat((window.NO_OSM_LANES || {})[sid] || []);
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
  // ───────────────────────── real roads (data/roads.json, tools/build-roads.mjs)
  // The driving scenarios (S1–S4) are drawn like the S1 reference screenshot: every carriageway as wide as the real
  // road, dashed lines between its lanes, zebra crossings on the route, no footways or driveways. One section per
  // stretch; the one being driven is shown instead of the base-map roads. Widths are real metres, turned into pixels
  // for each zoom; the lines merge into continuous surfaces and roundabouts keep their central island.
  let roadsData = null;
  const mPx = (z) => (512 * 2 ** z) / (40075016.686 * Math.cos((45.466 * Math.PI) / 180)); // pixels per metre
  const metres = (expr, z0 = 13, z1 = 22) => ['interpolate', ['exponential', 2], ['zoom'], z0, ['*', expr, mPx(z0)], z1, ['*', expr, mPx(z1)]];
  const fc = (f) => ({ type: 'FeatureCollection', features: f });
  function roadFeatures(sec) {
    const roads = [], lanes = [], cross = [];
    for (const r of sec.roads) {
      roads.push({ type: 'Feature', properties: { w: r.w }, geometry: { type: 'LineString', coordinates: r.c } });
      for (let k = 1; k < r.lanes; k++) lanes.push({ type: 'Feature', properties: { o: -r.w / 2 + (k * r.w) / r.lanes }, geometry: { type: 'LineString', coordinates: r.c } });
    }
    for (const c of sec.crossings) cross.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c.c } });
    return { roads: fc(roads), lanes: fc(lanes), cross: fc(cross) };
  }
  function addRealRoads(m) {
    if (!roadsData) return;
    for (const id of ['rr-roads', 'rr-lanes', 'rr-cross']) m.addSource(id, { type: 'geojson', data: fc([]) });
    const p = PAL.drive[theme], hidden = { visibility: 'none' };
    m.addLayer({ id: 'rr-road', type: 'line', source: 'rr-roads', layout: { ...hidden, 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.street, 'line-width': metres(['get', 'w']) } });
    m.addLayer({ id: 'rr-lane', type: 'line', source: 'rr-lanes', layout: { ...hidden, 'line-join': 'round' }, paint: { 'line-color': p.zebra, 'line-opacity': 0.7, 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 1.2, 19, 2.6, 21, 4], 'line-offset': metres(['get', 'o']), 'line-dasharray': [4, 5] } });
    // zebra (50%): a 3.5 m wide band straight across the road, cut into ~0.55 m stripes (dash units = line widths)
    m.addLayer({ id: 'rr-cross', type: 'line', source: 'rr-cross', layout: { ...hidden, 'line-cap': 'butt' }, paint: { 'line-color': p.zebra, 'line-opacity': 0.5, 'line-width': metres(3.5), 'line-dasharray': [0.16, 0.16] } });
  }
  // base-map road layers (hidden where the real roads replace them)
  const baseRoadIds = () => baseStyle.layers.filter((l) => l['source-layer'] === 'transportation' && (l.type === 'line' || l.type === 'fill')).map((l) => l.id);
  const realRoadsFor = (sid) => !!(roadsData && sid && roadsData[sid]);
  let rrShown = null; // stretch whose real roads are on the map (null = base map)
  function showRealRoads(sid) {
    if (!roadsData || sid === rrShown) return;
    const was = rrShown;
    rrShown = sid;
    if (sid) {
      const f = roadFeatures(roadsData[sid]);
      map.getSource('rr-roads').setData(f.roads); map.getSource('rr-lanes').setData(f.lanes); map.getSource('rr-cross').setData(f.cross);
    }
    if (!!sid === !!was) return;
    for (const id of ['rr-road', 'rr-lane', 'rr-cross']) map.setLayoutProperty(id, 'visibility', sid ? 'visible' : 'none');
    for (const id of baseRoadIds()) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', sid ? 'none' : 'visible');
  }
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
    // lane points: the scenario's laneKeys ([metres, offset]) if it has them, otherwise the steps' car.at / car.offset
    const keys = !sc ? [] : sc.laneKeys ? sc.laneKeys.map(([at, off]) => ({ at, off })) : sc.steps.filter((x) => x.camera?.mode !== 'overview').map((x) => ({ at: x.car.at, off: x.car.offset || 0 }));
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
    if (realRoadsFor(s.id)) { // real roads (data/roads.json): the right lane of the carriageway the car is on
      const raw = new Float32Array(n), man = new Array(n), key = new Array(n);
      for (let i = 0; i < n; i++) {
        const d = i * PROF_STEP;
        man[i] = manualOffset(s.id, d); key[i] = man[i] == null ? realLaneOffset(s, d) : null; raw[i] = man[i] ?? realRight(s, d);
      }
      // realLaneKeys (S4): exact inside the keys; just outside them it joins the right-lane profile over KEY_BLEND metres
      const KEY_BLEND = 30, kIn = key.map((v, i) => (v != null ? i : -1)).filter((i) => i >= 0);
      const k0 = kIn.length ? kIn[0] : -1, k1 = kIn.length ? kIn[kIn.length - 1] : -1;
      for (let i = 0; i < n; i++) {
        if (man[i] != null) { out[i] = man[i]; continue; } // hand-made lanes (S1) win
        if (key[i] != null) { out[i] = key[i]; continue; }
        let sum = 0, cnt = 0;
        for (let k = Math.max(0, i - W); k <= Math.min(n - 1, i + W); k++) { sum += raw[k]; cnt++; }
        out[i] = sum / cnt;
        const gap = k0 < 0 ? Infinity : i < k0 ? (k0 - i) * PROF_STEP : (i - k1) * PROF_STEP;
        if (gap < KEY_BLEND) out[i] = lerp(key[i < k0 ? k0 : k1], out[i], smooth(0, 1, gap / KEY_BLEND));
      }
      return (offCache[s.id] = out);
    }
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
  // Real roads: centre of the right lane of the road the car is on, in metres from the route line (+ = right). The road
  // is the nearest one going the same way (within 8 m). Single-lane roads and roundabouts: the middle (0).
  const R_KX = 6371008.8 * (Math.PI / 180) * Math.cos((45.466 * Math.PI) / 180), R_KY = 6371008.8 * (Math.PI / 180);
  const toXY = ([lng, lat]) => [lng * R_KX, lat * R_KY];
  const realSegCache = {};
  function realSegs(sid) {
    if (realSegCache[sid]) return realSegCache[sid];
    const segs = [];
    for (const r of roadsData[sid].roads) { const Q = r.c.map(toXY); for (let k = 0; k < Q.length - 1; k++) segs.push({ a: Q[k], b: Q[k + 1], r }); }
    return (realSegCache[sid] = segs);
  }
  function realRoadAt(s, d) {
    const p = toXY(pointAt(s, d)), p0 = toXY(pointAt(s, Math.max(0, d - 4))), p1 = toXY(pointAt(s, Math.min(s.length, d + 4)));
    const dir = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    let best = null;
    for (const { a, b, r } of realSegs(s.id)) {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (Math.abs(Math.sin(Math.atan2(dy, dx) - dir)) > 0.6) continue; // crossing roads are not the one we are on
      const L = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1);
      const dist = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
      if (dist < 8 && (!best || dist < best.dist)) best = { dist, r };
    }
    return best && best.r;
  }
  function realRight(s, d) {
    const r = realRoadAt(s, d);
    if (!r || r.circ) return 0;
    return (r.sh || 0) + r.w / 2 - r.w / r.lanes / 2; // sh = road centre moved off the route line (build-roads shift)
  }
  // scenarios.js → realLaneKeys ([metres, lane from the left]): the lane centre on the road at each key, changing lane
  // smoothly between two keys; null outside the keys (→ right lane)
  function realLaneOffset(s, d) {
    const sc = SCN.find((x) => x.stretch === s.id), keys = sc && sc.realLaneKeys;
    if (!keys || d < keys[0][0] || d > keys[keys.length - 1][0]) return null;
    const off = ([at, lane]) => { const r = realRoadAt(s, at); return r ? (r.sh || 0) - r.w / 2 + (r.w / r.lanes) * (Math.min(lane, r.lanes) - 0.5) : 0; };
    for (let k = 0; k < keys.length - 1; k++) {
      const a = keys[k], b = keys[k + 1];
      if (d >= a[0] && d <= b[0]) return lerp(off(a), off(b), smooth(0.2, 0.8, (d - a[0]) / (b[0] - a[0] || 1)));
    }
    return off(keys[keys.length - 1]);
  }
  function laneOffset(d, s = st.stretch) {
    if (!s || (!laneGroups(s.id).length && !realRoadsFor(s.id))) return 0;
    const P = offsetProfile(s), x = clamp(d, 0, s.length) / PROF_STEP, i = Math.floor(x);
    return i >= P.length - 1 ? P[P.length - 1] : lerp(P[i], P[i + 1], x - i);
  }
  // the side direction is measured over a window that grows with the offset: on a sharp corner a big offset to the
  // inside (S4: the left-turn lane, 6.4 m) would otherwise fold the path back on itself; with the wider window the
  // offset path turns smoothly around the corner
  function offsetPoint(s, d, off) {
    const p = pointAt(s, d);
    return off ? turf.destination(p, off, bearingAt(s, d, 4 + 1.6 * Math.abs(off)) + 90, { units: 'meters' }).geometry.coordinates : p;
  }
  // The car's path: the lane path (route line + lane offset) sampled every 2 m and smoothed with a weighted average
  // over ±12 m, so corners are driven as curves (S4: the left turn from the turn lane into Corso Genova) instead of
  // a sharp vertex. The car and the blue line both follow it; carHeading = the direction the car really moves in, so
  // changing lane and turning look like one smooth movement.
  const SMOOTH_STEP = 2, SMOOTH_H = 6, smoothCache = {};
  function carPath(s) {
    if (smoothCache[s.id]) return smoothCache[s.id];
    const n = Math.ceil(s.length / SMOOTH_STEP) + 1, raw = [];
    for (let i = 0; i < n; i++) { const d = Math.min(i * SMOOTH_STEP, s.length); raw.push(offsetPoint(s, d, laneOffset(d, s))); }
    const out = raw.map((_, i) => {
      const h = Math.min(SMOOTH_H, i, n - 1 - i); // shorter window at the ends: the first and last points stay put
      let x = 0, y = 0, w = 0;
      for (let k = i - h; k <= i + h; k++) { const wk = h + 1 - Math.abs(k - i); x += raw[k][0] * wk; y += raw[k][1] * wk; w += wk; }
      return [x / w, y / w];
    });
    return (smoothCache[s.id] = out);
  }
  function carPoint(s, d) {
    const P = carPath(s), x = clamp(d, 0, s.length) / SMOOTH_STEP, i = Math.min(Math.floor(x), P.length - 2), t = Math.min(1, x - i);
    return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t)];
  }
  function carHeading(s, d) {
    let a = d - 5, b = d + 5;
    if (a < 0) { b -= a; a = 0; }
    if (b > s.length) { a = Math.max(0, a - (b - s.length)); b = s.length; }
    return turf.bearing(carPoint(s, a), carPoint(s, b));
  }
  // The route line: one geometry per stretch = the trip before it + the stretch + the trip after it (following the
  // lanes), so after a scenario the blue line simply carries on along the rest of the trip. It is built once per
  // stretch; while driving only the cut point moves (line-gradient), so it never flickers or lags behind the car.
  function pathPts(s) { // the stretch sampled every 4 m, offset into the car's lane
    let pc = pathCache[s.id];
    if (!pc) {
      pc = pathCache[s.id] = [];
      for (let d = 0; d < s.length; d += 4) pc.push(carPoint(s, d)); // the same smoothed path the car drives on
      pc.push(carPoint(s, s.length));
    }
    return pc;
  }
  const routeGeo = { sid: null, ds: [], cum: [], total: 1, p: -1 };
  function buildRoute(s) {
    const whole = s.id === 'trip' || s.id === 'calmTrip' || s.standalone; // a drive of its own, not a piece of the trip
    const trip = stretches.trip, so = whole ? 0 : s.startOnTrip || 0;
    const pts = [], ds = [];
    const part = (str, from, to, base, withEnd) => {
      const pc = pathPts(str);
      for (let k = Math.ceil(from / 4); k * 4 < to && k < pc.length; k++) { pts.push(pc[k]); ds.push(base + k * 4); }
      if (withEnd) { pts.push(pc[pc.length - 1]); ds.push(base + str.length); }
    };
    if (whole) part(s, 0, s.length, 0, true); // the whole trip (Start), or S3: its own drive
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
    map.setPaintProperty('driven', 'line-gradient', cutAt(p, ui().blue, false));
    map.setPaintProperty('ahead', 'line-gradient', cutAt(p, ui().blue, true));
  }



  // ───────────────────────── markers
  function addMarkers() {
    const el = document.createElement('div');
    el.className = 'car-marker'; el.innerHTML = CAR_SVG; el.style.display = 'none';
    carMarker = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(data.start.c).addTo(map);

    const mk = (html, cls, c, opts = {}, group = 'choice') => {
      const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.display = 'none';
      const m = new maplibregl.Marker({ element: e, ...opts }).setLngLat(c).addTo(map);
      rcMarkers.all.push(m); if (group) rcMarkers[group].push(m);
      return m;
    };
    const t = stretches.trip;
    rcMarkers.you = mk('', 'rc-you', data.start.c, { rotationAlignment: 'map', rotation: turf.bearing(t.coords[0], pointAt(t, 40)) - 90 }, null);
    rcMarkers.dest = mk('', 'rc-dest', data.end.c, { anchor: 'bottom', offset: [0, 11] });
    mk(`${ms('block')}Area C · ZTL`, 'rc-ztl', [9.1772, 45.4618]); // label inside the zone, not on the routes
    const f = stretches.trip, c = stretches.calmTrip;
    rcMarkers.pills.fastest = mk(`${TRIP.fastestMin} min`, 'rc-pill fastest', pointAt(f, f.length * 0.6));
    rcMarkers.pills.calm = mk(`${TRIP.calmMin} min`, 'rc-pill calm', pointAt(c, c.length * 0.52));
    for (const j of window.JUNCTIONS || []) {
      const m = mk(ms(j.icon), 'rc-junction', j.c);
      m.getElement().addEventListener('click', (e) => { e.stopPropagation(); openPreview(j.id); });
      rcMarkers.junctions[j.id] = m;
    }
    paintRcSvgs();
  }
  const showMk = (m, on) => { m.getElement().style.display = on ? '' : 'none'; };

  // ───────────────────────── draggable map (pan / pinch-zoom, soft limits, re-centre)
  function setupInteraction() {
    map.dragRotate.disable(); map.keyboard.disable(); map.boxZoom.disable();
    if (map.touchPitch) map.touchPitch.disable();
    map.touchZoomRotate.enable(); map.touchZoomRotate.disableRotation();
    map.dragPan.enable(); map.scrollZoom.enable();
    map.doubleClickZoom.disable(); // double taps (e.g. on the Start cards) were zooming the map by surprise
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
    map.on('move', placeSelDot);
  }
  let touching = false;
  function setFollow(on) {
    st.follow = on;
    $('#recenter').classList.toggle('show', !on);
  }
  function recenter() {
    setFollow(true);
    if (st.mode === 'overview') return rcCamera(500);
    if (!st.pos || !st.stretch) return;
    const s = st.stretch, p = st.pos;
    map.easeTo({ center: pointAt(s, p.at), bearing: cam.bearing ?? bearingAt(s, p.at, 15, 35), zoom: p.zoom + ZOOM_BOOST, pitch: p.pitch, padding: CAM_PADDING, duration: 600 });
  }

  // ───────────────────────── modes: 'overview' (Start route choice) or 'drive'
  function setMode(mode, stretchId) {
    const changed = mode !== st.mode;
    st.mode = mode;
    st.stretch = stretchId ? stretches[stretchId] : null;
    const ov = mode === 'overview';
    const vis = (id, on) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    for (const id of ['driven', 'ahead', 'lane-surface', 'lane-edge', 'lane-dash']) vis(id, !ov);
    const real = !ov && realRoadsFor(stretchId);
    showLanesOf(ov || real ? null : stretchId); // the real roads have their own lanes
    showRealRoads(real ? stretchId : null);
    carMarker.getElement().style.display = ov ? 'none' : '';
    $('#etaCard').classList.toggle('show', !ov);
    if (ov) { setInstruction(null); applyGA(EMPTY_UI); lmLayer && lmLayer.show([]); map.setPaintProperty('buildings-3d', 'fill-extrusion-opacity', 0); map.setPaintProperty('lm-dim', 'fill-extrusion-opacity', 0); setRise(0, true); }
    if (changed) applyMapTheme();
  }

  function setSelectedRoute(sel) {
    const u = ui(), other = sel === 'calm' ? 'fastest' : 'calm';
    const col = { calm: u.rcTeal, fastest: u.rcBlue };
    for (const r of ['calm', 'fastest']) {
      map.setPaintProperty(`trip-${r}`, 'line-color', col[r]);
      map.setPaintProperty(`trip-${r}`, 'line-opacity', r === sel ? 1 : 0.55);
      map.setPaintProperty(`trip-${r}-casing`, 'line-opacity', r === sel ? 1 : 0);
      map.setPaintProperty(`trip-${r}-casing`, 'line-color', u.rcGround);
    }
    map.moveLayer(`trip-${other}-casing`, 'driven'); map.moveLayer(`trip-${other}`, 'driven');
    map.moveLayer(`trip-${sel}-casing`, 'driven'); map.moveLayer(`trip-${sel}`, 'driven');
    rcMarkers.pills[sel].getElement().classList.add('sel');
    rcMarkers.pills[other].getElement().classList.remove('sel');
  }

  // Draw car + route split + camera for a given position on the active stretch.
  // Smoothness: the camera eases towards the road direction / zoom / tilt instead of copying them every frame.
  const cam = { bearing: null, car: null, zoom: 17, pitch: 55, ms: 0, snap: true };
  const lines = { at: -1, sid: null, ms: 0 };
  const angleTo = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
  function pose(at, zoom, pitch) {
    const s = st.stretch, nowMs = performance.now();
    const dt = Math.min(0.1, cam.ms ? (nowMs - cam.ms) / 1000 : 0.016);
    cam.ms = nowMs;
    const heading = carHeading(s, at), road = bearingAt(s, at, 15, 35);
    if (cam.snap || cam.bearing == null) { cam.bearing = road; cam.car = heading; cam.zoom = zoom; cam.pitch = pitch; cam.snap = false; }
    else {
      cam.bearing = angleTo(cam.bearing, road, 1 - Math.exp(-dt / 0.5));
      cam.car = angleTo(cam.car, heading, 1 - Math.exp(-dt / 0.15));
      const kz = 1 - Math.exp(-dt / 0.7);
      cam.zoom += (zoom - cam.zoom) * kz; cam.pitch += (pitch - cam.pitch) * kz;
    }
    carMarker.setLngLat(carPoint(s, at)).setRotation(cam.car); // heading along the lane path (lane changes included)
    showRoute(s, at); // every frame: the blue line always starts exactly under the car
    if (s.id !== lines.sid || nowMs - lines.ms > 200 || Math.abs(at - lines.at) > 5) {
      etaLive(at);
      updateDist(at);
      Object.assign(lines, { at, sid: s.id, ms: nowMs });
    }
    if (st.follow && !touching && !map.isEasing()) map.jumpTo({ center: pointAt(s, at), bearing: cam.bearing, zoom: cam.zoom + ZOOM_BOOST, pitch: cam.pitch, padding: CAM_PADDING });
    st.pos = { at, zoom, pitch };
  }

  // ───────────────────────── guidance level (from "Guidance levels — final")
  // L3 = the scenarios as designed. L2 = no focus moment, notifications not held. L1 = also no landmark highlight.
  // The instruction card stays, with the same information, at every level.
  const EMPTY_UI = { instruction: null, nowPlaying: false, etaBar: false, notifications: 'none' };
  function effUI(stepIndex) {
    const steps = SCN[st.s].steps, step = steps[stepIndex];
    const u = { ...EMPTY_UI, ...step.ui };
    if (st.level === 3) return u;
    u.nowPlaying = true;
    const held = u.notifications === 'held';
    const prevHeld = stepIndex > 0 && steps[stepIndex - 1].ui.notifications === 'held';
    u.notifications = held && !prevHeld ? 'live' : u.notifications === 'released' ? 'none' : held ? 'none' : u.notifications;
    return u;
  }
  async function loadHands() {
    try {
      const txt = await (await fetch('img/hands-l3.svg')).text();
      const ds = [...txt.matchAll(/<path id="hand (\d)" d="([^"]+)"/g)];
      $('#levelBtn .hands').innerHTML = ds.map((m) => `<path class="h${m[1]}" d="${m[2]}"/>`).join('');
    } catch { /* the label alone still works */ }
  }
  function setLevel(l, { silent = false } = {}) {
    if (![1, 2, 3].includes(l)) return;
    const changed = l !== st.level;
    st.level = l;
    $('#levelBtn').dataset.level = l;
    $('#levelBtn').setAttribute('aria-label', `Guidance level ${l}`);
    if (!booted || !changed) return;
    if (scene && st.mode === 'drive' && !isInteractive()) { applyGA(effUI(st.i)); syncStepExtras(st.i); }
    if (!silent) {
      const lv = LEVELS.find((x) => x.id === l);
      $('#levelName').textContent = `Guidance · ${lv.name}`;
      $('#levelDesc').textContent = lv.short;
      const t = $('#levelToast');
      t.classList.add('show');
      clearTimeout(setLevel._t); setLevel._t = setTimeout(() => t.classList.remove('show'), 2200);
    }
  }

  // landmark models (yellow, with glow) and 3D buildings for the current step
  function syncStepExtras(stepIndex, instant = false) {
    const step = SCN[st.s].steps[stepIndex];
    const drive = st.mode === 'drive' && !!step;
    const threeD = drive && !!step.camera?.threeD;
    const hl = threeD && st.level >= 2 ? (step.landmarks || []).filter((l) => l.highlighted && window.LANDMARKS[l.id]?.footprints).map((l) => l.id) : [];
    map.setFilter('lm-dim', ['!', ['in', ['get', 'id'], ['literal', hl]]]);
    if (lmLayer) lmLayer.show(hl);
    map.setPaintProperty('buildings-3d', 'fill-extrusion-opacity', threeD ? BUILDING_OPACITY : 0);
    map.setPaintProperty('lm-dim', 'fill-extrusion-opacity', threeD ? BUILDING_OPACITY : 0);
    setRise(threeD ? 1 : 0, instant);
  }

  // complex junctions (S1 Piazza Piemonte, S2 P.le De Agostini, S3 P.le Giulio Cesare, S4 P.le Cantore): 30% closer still
  const JUNCTION_BOOST = Math.log2(1.3);
  const JUNCTION_STEPS = new Set(SCN.filter((sc) => !sc.interactive).flatMap((sc) => sc.steps));
  const camOf = (step) => ({ zoom: (step.camera?.zoom ?? 17) + (JUNCTION_STEPS.has(step) ? JUNCTION_BOOST : 0), pitch: step.camera?.pitch ?? 55 });

  // ───────────────────────── instruction card (Figma FINAL → cards)
  let curIns = null, swapT = 0;
  const exitCache = new Map();
  function exitDeg(ins) {
    const s = st.stretch, key = `${s.id}:${ins.entry}:${ins.exit}`;
    if (ins.exitDeg != null) return ins.exitDeg;
    if (!exitCache.has(key)) {
      const a = turf.bearing(pointAt(s, ins.entry - 25), pointAt(s, ins.entry));
      const b = turf.bearing(pointAt(s, ins.exit), pointAt(s, ins.exit + 25));
      const delta = ((b - a + 540) % 360) - 180; // + = to the right
      exitCache.set(key, clamp(90 - delta, -10, 270));
    }
    return exitCache.get(key);
  }
  function setInstruction(ins, instant = false) {
    const el = $('#instruction');
    curIns = ins;
    if (!ins) { el.classList.remove('show'); return; }
    const sig = JSON.stringify(ins);
    const fill = () => {
      const lane = !!ins.lane;
      let ic = '';
      if (ins.icon === 'roundabout') ic = roundaboutSVG(exitDeg(ins));
      else ic = (lane ? laneLineSVG(ins.lane === 'left' ? 61 : 71) : '') + ms(ins.icon);
      $('.in-ic', el).innerHTML = ic;
      el.classList.toggle('heads-up', !!ins.headsUp);
      el.classList.toggle('lane', lane);
      $('.in-l1', el).textContent = ins.title;
      $('.in-l2', el).textContent = lane ? '' : ins.rel || '';
      $('.in-what', el).textContent = lane ? '' : ins.what || '';
      $('.in-lm', el).textContent = ins.lm && window.LANDMARKS[ins.lm] ? window.LANDMARKS[ins.lm].icon : '';
      el.dataset.sig = sig;
      if (st.pos) updateDist(st.pos.at, true);
    };
    if (el.dataset.sig === sig) { el.classList.add('show'); return; }
    clearTimeout(swapT);
    if (el.classList.contains('show') && !instant) { // fade the old one out (200 ms), the new one in (200 ms)
      el.classList.add('swapping');
      swapT = setTimeout(() => { fill(); el.classList.remove('swapping'); }, 200);
    } else { el.classList.remove('swapping'); fill(); el.classList.add('show'); }
  }
  function updateDist(at, force) {
    if (!curIns || curIns.at == null) { $('#instruction .in-dist').textContent = ''; return; }
    const t = fmtDist(Math.max(0, curIns.at - at)), d = $('#instruction .in-dist');
    if (force || d.textContent !== t) d.textContent = t;
  }

  function applyGA(u, { instant = false } = {}) {
    const ov = $('#overlay');
    if (instant) ov.classList.add('instant');
    u = { ...EMPTY_UI, ...u };
    setInstruction(u.instruction, instant);
    $('#nowPlaying').classList.toggle('show', !!u.nowPlaying);
    $('#bell').classList.toggle('show', u.notifications === 'held' && u.bell !== false); // ui.bell: false = no bell icon (S4)
    if (u.notifications === 'released') $('#releasedFrom').textContent = `1 message from ${u.notifFrom || 'Marco'}`;
    $('#released').classList.toggle('show', u.notifications === 'released');
    if (u.notifications === 'live') $('#liveFrom').textContent = u.notifFrom || 'Marco';
    $('#liveNotif').classList.toggle('show', u.notifications === 'live');
    if (instant) { void ov.offsetWidth; ov.classList.remove('instant'); }
  }

  // ETA card: time left · arrival (24 h) · distance left, live
  function etaLive(at) {
    const s = st.stretch;
    const key = s && s.id === 'calmTrip' ? 'calm' : 'fastest';
    const tripAt = ((s && s.startOnTrip) || 0) + at; // S3 is placed at the end of the trip (startOnTrip)
    const total = data.routes[key].distance, mins = key === 'calm' ? TRIP.calmMin : TRIP.fastestMin;
    const remaining = Math.max(0, total - tripAt);
    $('#etaMin').textContent = `${Math.max(1, Math.round((mins * remaining) / total))} min`;
    $('#etaRest').textContent = `${hhmm(mins)} · ${fmtDist(remaining)}`;
  }

  // ═════════════════════════ Start · route choice, free to explore
  const rc = { view: 'where', sel: 'calm', popup: null, preview: null, driving: false };
  const isInteractive = () => !!(TLD && TLD.scenarios[curS] && TLD.scenarios[curS].interactive);
  function fillRcTexts() {
    const r = data.routes;
    $$('[data-min="calm"]').forEach((e) => (e.textContent = TRIP.calmMin));
    $$('[data-min="fastest"]').forEach((e) => (e.textContent = TRIP.fastestMin));
    $('[data-arr="calm"]').textContent = `${hhmm(TRIP.calmMin)} · ${fmtDist(r.calm.distance)}  ·`;
    $('[data-arr="fastest"]').textContent = `${hhmm(TRIP.fastestMin)} · ${fmtDist(r.fastest.distance)}  ·`;
    $('[data-bat="calm"]').textContent = TRIP.battery.calm;
    $('[data-bat="fastest"]').textContent = TRIP.battery.fastest;
  }
  function rcCamera(duration = 600) {
    const pad = { left: 500 + 70, right: 90, top: 90, bottom: 90 };
    if (rc.view === 'where') { map.easeTo({ center: data.start.c, zoom: 15.4, bearing: 0, pitch: 0, padding: { left: 500, right: 0, top: 0, bottom: 0 }, offset: [120, -120], duration }); return; }
    const all = stretches.trip.coords.concat(stretches.calmTrip.coords);
    const b = all.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(all[0], all[0]));
    map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); // the map keeps the last camera padding: fitBounds would add to it
    map.fitBounds(b, { padding: pad, bearing: 0, pitch: 0, duration });
  }
  function rcReset() {
    Object.assign(rc, { view: 'where', sel: 'calm', popup: null, preview: null, driving: false });
    $$('.rc-pref').forEach((p, k) => p.classList.toggle('on', k < 3));
    $$('.rc-seg button').forEach((b, k) => b.classList.toggle('on', k === 1));
    setFollow(true);
    renderRc({ camera: true, instant: true });
  }
  function enterS1() {
    st.s = curS; st.i = 0; scene = null; sceneKey = '';
    flying = false;
    rcReset();
  }
  function renderRc({ camera = false, instant = false } = {}) {
    const root = $('#rc');
    if (rc.driving) { hideRouteChoice(); return; }
    if (st.mode !== 'overview') setMode('overview');
    root.classList.add('show');
    root.dataset.sel = rc.sel;
    $$('.rc-view', root).forEach((v) => v.classList.toggle('show', v.dataset.v === rc.view));
    const routes = rc.view !== 'where';
    for (const id of RC_LAYERS) map.setLayoutProperty(id, 'visibility', routes ? 'visible' : 'none');
    rcMarkers.choice.forEach((m) => showMk(m, routes));
    showMk(rcMarkers.you, true);
    if (routes) setSelectedRoute(rc.sel);
    $$('.rc-card', root).forEach((c) => { c.classList.toggle('selected', c.dataset.route === rc.sel); c.classList.toggle('open', c.dataset.route === rc.popup); });
    // popup / preview
    root.classList.toggle('modal', !!(rc.popup || rc.preview));
    renderPopup();
    $('#rcPreview').classList.toggle('show', !!rc.preview);
    placeSelDot();
    if (camera) rcCamera(instant ? 0 : 600);
  }
  const RC_LAYERS = ['trip-fastest', 'trip-fastest-casing', 'trip-calm', 'trip-calm-casing', 'areac-fill', 'areac-line'];
  function hideRouteChoice() {
    $('#rc').classList.remove('show', 'modal');
    rcMarkers.all.forEach((m) => showMk(m, false));
    for (const id of RC_LAYERS) map.setLayoutProperty(id, 'visibility', 'none');
    placeSelDot();
  }
  function renderPopup() {
    const p = $('#rcPopup'), k = rc.popup;
    p.classList.toggle('show', !!k);
    if (!k) return;
    p.classList.toggle('calm', k === 'calm');
    const row = (icon, text, jid) => (jid ? `<button class="rp-row" data-j="${jid}">${ms(icon)}<span>${esc(text)}</span></button>` : `<div class="rp-row">${ms(icon)}<span>${esc(text)}</span></div>`);
    const J = window.JUNCTIONS || [];
    if (k === 'calm') {
      $('.rp-title', p).textContent = 'Calmer route';
      $('.rp-chip', p).innerHTML = `${ms('schedule')}+${TRIP.calmMin - TRIP.fastestMin} min vs Fastest`;
      $('.rp-body', p).innerHTML = `<div class="rp-group"><div class="rp-eyebrow">THE ROUTE</div>${row('straight', 'Mostly straight · only 4 turns')}${row('remove_road', 'Narrower, slower streets')}</div>`
        + `<div class="rp-group"><div class="rp-eyebrow">AVOIDS</div>${J.map((j) => row(j.icon, j.row)).join('')}</div>`;
      p.style.top = '100px';
    } else {
      $('.rp-title', p).textContent = 'Fastest route';
      $('.rp-chip', p).innerHTML = `${ms('bolt')}${TRIP.calmMin - TRIP.fastestMin} min faster than Calmer`;
      $('.rp-body', p).innerHTML = `<div class="rp-group"><div class="rp-eyebrow">ON THIS ROUTE</div><div class="rp-note">Includes situations you usually avoid:</div>${J.map((j) => row(j.icon, j.row, j.id)).join('')}</div>`
        + `<div class="rp-reassure">${ms('visibility')}<span>Click on each one for a preview</span></div>`;
      p.style.top = '267px';
    }
    // the pointer aims at the card's i button
    const card = $(`.rc-card[data-route="${k}"]`), btn = $('.rc-info', card);
    const y = card.offsetTop + btn.offsetTop + btn.offsetHeight / 2;
    $('.rc-pointer', p).style.top = `${y - parseFloat(p.style.top) - 14 - 2}px`;
  }
  function placeSelDot() {
    const d = $('#rcSelDot'), j = rc.preview && (window.JUNCTIONS || []).find((x) => x.id === rc.preview);
    if (!j || rc.driving) { d.classList.remove('show'); return; }
    const p = map.project(j.c);
    d.style.left = `${p.x}px`; d.style.top = `${p.y}px`;
    d.innerHTML = `<i>${ms(j.icon)}</i>`;
    d.classList.add('show');
  }
  function rcGo(view) {
    const camera = (view === 'where') !== (rc.view === 'where');
    rc.view = view; rc.popup = null; rc.preview = null;
    setFollow(true);
    renderRc({ camera });
  }
  function rcSelect(sel) { rc.sel = sel; renderRc(); }
  function openPopup(k) { rc.sel = k; rc.popup = k; rc.preview = null; renderRc(); }
  function closeModal() { rc.popup = null; rc.preview = null; renderRc(); }

  // first real manoeuvre of the chosen route (from the OSRM steps in data/routes.json)
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  function firstInstruction(key, s) {
    const steps = data.routes[key].steps || [];
    const st0 = steps.find((x) => ['turn', 'fork', 'rotary', 'roundabout', 'end of road', 'merge', 'on ramp', 'off ramp'].includes(x.type) && x.modifier !== 'uturn');
    if (!st0) return null;
    const at = turf.nearestPointOnLine(line(s.coords), st0.location).properties.location * 1000;
    const mod = st0.modifier || 'straight', side = mod.includes('left') ? 'left' : 'right';
    if (st0.type === 'rotary' || st0.type === 'roundabout') {
      const deg = { right: 10, 'slight right': 45, straight: 90, 'slight left': 135, left: 170, 'sharp left': 200, 'sharp right': -5 }[mod] ?? 90;
      return { icon: 'roundabout', exitDeg: deg, title: `Take ${ORD[(st0.exit || 1) - 1] || ''} exit`, rel: 'onto', what: st0.name, at };
    }
    if (st0.type === 'fork') return { icon: side === 'left' ? 'fork_right' : 'fork_left', title: side === 'left' ? 'Keep left' : 'Keep right', rel: 'onto', what: st0.name, at };
    const icon = mod === 'straight' ? 'straight' : `turn_${mod.replace(' ', '_')}`;
    const title = mod === 'straight' ? 'Go straight' : mod.startsWith('slight') ? `Bear ${side}` : `Turn ${side}`;
    return { icon, title, rel: 'onto', what: st0.name, at };
  }
  async function rcStart() {
    rc.driving = true; rc.popup = null; rc.preview = null;
    renderRc();
    const key = rc.sel === 'calm' ? 'calm' : 'fastest';
    setMode('drive', key === 'calm' ? 'calmTrip' : 'trip');
    const s = st.stretch;
    carMarker.setLngLat(pointAt(s, 0)).setRotation(bearingAt(s, 0, 3));
    showRoute(s, 0);
    etaLive(0);
    setFollow(true);
    flying = true;
    await new Promise((res) => {
      map.flyTo({ center: pointAt(s, 0), zoom: 17 + ZOOM_BOOST, pitch: 55, bearing: bearingAt(s, 0, 15, 35), padding: CAM_PADDING, duration: 2400, curve: 1.3, essential: true });
      map.once('moveend', res);
    });
    if (!rc.driving) return; // reset while flying
    flying = false; cam.snap = true;
    pose(0, 17, 55);
    applyGA({ instruction: firstInstruction(key, s), nowPlaying: true, etaBar: true });
  }

  // ───────────────────────── junction preview: a live 3D mini map of the junction
  const pv = { map: null, lm: null, car: null, ready: null };
  function ensurePreviewMap() {
    if (pv.ready) return pv.ready;
    pv.ready = new Promise((resolve) => {
      pv.map = new maplibregl.Map({
        container: 'pvMap', style: restyle(structuredClone(baseStyle), PAL.drive[theme]), center: data.start.c, zoom: 17, pitch: 60,
        interactive: false, attributionControl: false, maxPitch: 70, pixelRatio: Math.max(2, window.devicePixelRatio || 1), canvasContextAttributes: { antialias: true },
      });
      pv.map.on('load', () => {
        pv.map.addSource('pv-route', { type: 'geojson', data: line(stretches.trip.coords) });
        pv.map.addLayer({ id: 'pv-route', type: 'line', source: 'pv-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ui().rcBlue, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 4, 18, 9] } });
        addBuildings(pv.map, 0.55);
        if (window.THREE && window.GoAheadLandmarks) { pv.lm = window.GoAheadLandmarks.layer(pv.map, { id: 'pv-landmarks', theme }); pv.map.addLayer(pv.lm); }
        const el = document.createElement('div'); el.className = 'car-marker'; el.style.width = el.style.height = '34px'; el.innerHTML = CAR_SVG;
        pv.car = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(data.start.c).addTo(pv.map);
        applyMapTheme(pv.map, PAL.drive[theme], false);
        resolve();
      });
    });
    return pv.ready;
  }
  async function openPreview(jid) {
    const j = (window.JUNCTIONS || []).find((x) => x.id === jid);
    if (!j) return;
    rc.preview = jid; rc.popup = null;
    const p = $('#rcPreview');
    $('.pv-ic .ms', p).textContent = j.icon;
    $('.pv-place', p).textContent = j.name;
    $('.pv-why', p).textContent = j.why;
    const [txt, bold, icon] = j.todo;
    $('.pv-todo', p).innerHTML = `<span>${esc(txt)}</span><b>${esc(bold)}</b>${icon ? ms(icon) : ''}`;
    renderRc();
    await ensurePreviewMap();
    if (rc.preview !== jid) return;
    pv.map.resize();
    const P = j.preview, s = stretches[P.stretch];
    let d = P.at;
    if (P.near) d = turf.nearestPointOnLine(line(s.coords), P.near).properties.location * 1000 - (P.back || 100);
    d = clamp(d, 0, s.length);
    const car = pointAt(s, d), bearing = turf.bearing(car, pointAt(s, Math.min(s.length, d + 70)));
    pv.map.jumpTo({ center: pointAt(s, Math.min(s.length, d + 75)), zoom: P.zoom || 17, pitch: 62, bearing });
    pv.car.setLngLat(car).setRotation(bearing);
    if (pv.lm) pv.lm.show(P.landmark ? [P.landmark] : []);
  }

  // ───────────────────────── the shared clock → scene
  let clock = null, offset = 0, curS = 0, wantReset = false, lastReset = null; // curS = the scenario selected on the Control
  const videoTime = () => (!clock ? 0 : clock.playing ? clock.t + ((Date.now() + offset - clock.at) / 1000) * clock.rate : clock.t);

  // Which step of the selected scenario the clip is in (before the first step: still step 1), and how far towards the
  // next step.
  function sceneAt(t) {
    const sc = TLD.scenarios[curS];
    let i = 0;
    for (let k = 0; k < sc.steps.length; k++) if (t >= sc.steps[k] - 1e-6) i = k;
    const tNext = i < sc.steps.length - 1 ? sc.steps[i + 1] : null;
    return { kind: 'step', s: curS, i, p: tNext == null ? 0 : clamp((t - sc.steps[i]) / (tNext - sc.steps[i]), 0, 1) };
  }
  const stepOf = (s, i) => SCN[s].steps[i];
  // black screen with a fade when the scenario changes (the Windshield does the same)
  const fade = {
    el: null,
    cut() { this.el.classList.add('on', 'cut'); void this.el.offsetWidth; this.el.classList.remove('cut'); },
    in(delay) { clearTimeout(this.t); this.t = setTimeout(() => this.el.classList.remove('on'), delay); },
  };

  let scene = null, sceneKey = '', lastT = null, lastS = null, flying = false;
  function frame() {
    requestAnimationFrame(frame);
    if (!booted || !clock || !TLD) return;
    const newScenario = lastS !== curS;
    if (newScenario && lastS != null) { fade.cut(); fade.in(600); }
    if (isInteractive()) {
      if (newScenario || wantReset) { wantReset = false; enterS1(); }
      lastS = curS; lastT = null;
      if (st.mode === 'drive' && !flying && rc.driving) pose(0, 17, 55);
      return;
    }
    wantReset = false;
    if (newScenario) { rc.driving = false; rc.preview = null; hideRouteChoice(); setFollow(true); }
    const t = videoTime();
    const next = sceneAt(t);
    const key = `${next.s}:${next.i}`;
    const expected = lastT == null ? 0 : (clock.playing ? 0.25 * clock.rate + 0.3 : 0.05);
    const jumped = lastT == null || newScenario || Math.abs(t - lastT) > expected;
    lastT = t; lastS = curS;
    if (key !== sceneKey || newScenario) {
      scene = next; sceneKey = key;
      if (jumped) cam.snap = true;
      enterScene(next, jumped);
    } else scene = next;
    if (flying) return;
    draw(next);
  }

  // A new step begins: switch to its stretch and apply its screen.
  function enterScene(sc, jumped) {
    st.s = sc.s; st.i = sc.i;
    flying = false;
    setMode('drive', SCN[sc.s].stretch);
    applyGA(effUI(sc.i), { instant: jumped });
    syncStepExtras(sc.i, jumped);
  }

  // Where the car is, from the video log (data/scenarios/S*.json → car moments, served as drive: [clip s, metres along
  // the scenario stretch]). A monotone cubic through the points: the car accelerates and brakes smoothly, never rolls
  // back, and stands still at the stops. Without that data the step-to-step interpolation (fallback) is used.
  let driveFns = [];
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
  function driveAt(s, fallback) {
    const f = driveFns[st.s];
    if (!f || !s) return fallback;
    return clamp(f(videoTime()), 0, s.length);
  }

  // Every frame: place the car where the video is.
  function draw(sc) {
    if (st.mode !== 'drive') return;
    const steps = SCN[sc.s].steps, A = steps[sc.i], B = steps[sc.i + 1];
    const ca = camOf(A);
    const fallback = !B ? A.car.at : lerp(A.car.at, B.car.at, sc.p);
    if (!B) { pose(driveAt(st.stretch, fallback), ca.zoom, ca.pitch); return; }
    const cb = camOf(B);
    pose(driveAt(st.stretch, fallback), lerp(ca.zoom, cb.zoom, sc.p), lerp(ca.pitch, cb.pitch, sc.p));
  }

  // ───────────────────────── network (server.mjs)
  const net = window.GoAheadNet('central', (m) => {
    if (m.type !== 'clock') return;
    offset = m.serverNow - Date.now();
    clock = m.clock;
    if (Number.isInteger(m.s)) curS = m.s;
    setLevel(m.level);
    setTheme(m.theme || 'dark');
    if (m.reset != null) { if (lastReset != null && m.reset !== lastReset) wantReset = true; lastReset = m.reset; }
  });

  function fitScreen() {
    SCALE = Math.min(innerWidth / W, innerHeight / H);
    $('#bezel').style.transform = `scale(${SCALE})`;
    $('#stage').style.width = `${W * SCALE}px`;
    $('#stage').style.height = `${H * SCALE}px`;
  }

  function toast(msg, ms_ = 1800) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms_);
  }

  // ───────────────────────── on-screen controls of the Central screen itself
  function bindUI() {
    $('#levelBtn').addEventListener('click', () => net.send({ cmd: 'level', level: (st.level % 3) + 1 }));
    $('#recenter').addEventListener('click', recenter);
    // Start: everything on the panel is tappable
    const root = $('#rc');
    root.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]'); if (go) return rcGo(go.dataset.go);
      const info = e.target.closest('[data-info]'); if (info) { e.stopPropagation(); return openPopup(info.dataset.info); }
      if (e.target.closest('[data-close]')) return closeModal();
      const jr = e.target.closest('[data-j]'); if (jr) return openPreview(jr.dataset.j);
      if (e.target.closest('#rcStart')) return rcStart();
      const card = e.target.closest('.rc-card'); if (card) return rcSelect(card.dataset.route);
      const pref = e.target.closest('.rc-pref'); if (pref) return pref.classList.toggle('on');
      const seg = e.target.closest('.rc-seg button'); if (seg) { $$('.rc-seg button').forEach((b) => b.classList.toggle('on', b === seg)); return; }
      if (e.target.id === 'rcDim') return closeModal();
    });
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
      else if (k === 'l' || k === 'L') net.send({ cmd: 'level', level: (st.level % 3) + 1 });
      else if (k === 'r' || k === 'R') net.send({ cmd: 'reset' });
      else if (k === 't' || k === 'T') net.send({ cmd: 'theme', theme: theme === 'dark' ? 'light' : 'dark' });
    });
  }

  const ready = init();
  window.__goahead = { st, rc, stretches, ready, map: () => map, pv, laneOffset, laneZones, carPoint, carHeading, sceneAt: (t) => sceneAt(t), videoTime: () => videoTime(), openPreview, lm: () => lmLayer, setRise, rise };
  ready.catch((e) => { console.error(e); toast('Failed to load: ' + e.message, 6000); });
})();
