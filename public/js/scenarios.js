// Go Ahead – scenario definitions.
// Positions: car.at = metres along the scenario stretch (see data/routes.json → stretches),
//            car.offset = lateral metres from the route line (+ right, − left; lane width 3.2 m).
// Stretch metrics (from tools/build-routes.mjs). The stretch ids are older than the scenario names and were kept:
// scenario S1 → stretch s2, S2 → s3, S3 → s4, S4 → s5 (Navigation start uses the whole trip).
//   s2 495 m · starts just before the left turn at Piazza Wagner (turn at 22 m) · enters Piazza Piemonte at 165 m
//          · leaves the roundabout at ~220 m · Via Elba from ~274 m
//   s3 590 m · enters P.le D'Agostini at 330 m · 4th exit (Via Stendhal) at ~441 m
//   s4 425 m · its own drive, not on the trip (tools/build-s4.mjs): Via Buonarroti from no. 38 · enters Piazzale
//          Giulio Cesare at 197 m · florist kiosk at 240 m · zebra crossing of Viale Ezio at 264 m · Viale Belisario 425 m
//   s5 490 m · a piece of the trip (tools/build-s5.mjs, from 3184 m): right from Via Ghisleri onto Viale Papiniano at
//          27 m · Viale Papiniano / Piazzale Cantore 3 lanes · left-turn lane opens at 244 m (4 lanes) · stop line ~288 m ·
//          left into Corso Genova (Corso Genova from ~335 m) · right into Via Gaudenzio Ferrari at 403 m
//   trip = the whole Fastest route (used by Start only)

// Geometry overrides ([[lon,lat], ...]).
// When set, the override replaces the stretch geometry from data/routes.json.
window.STRETCH_OVERRIDES = {
  s2: null,
  s3: null,
  s4: null,
  s5: null,
};

// Landmarks at real coordinates. icon = Material Symbols name shown in yellow in the instruction card;
// model = the low-poly 3D object drawn on the map when the landmark is highlighted (js/landmarks3d.js).
window.LANDMARKS = {
  gemelli: {
    name: 'Twin towers of Piazza Piemonte (i Gemelli)',
    label: 'twin towers',
    icon: 'apartment',
    model: 'gemelli',
    square: [9.155068, 45.46663], // Piazza Piemonte: the turrets face it
    c: [9.15540, 45.46598],
    // Highlighted by colouring the two buildings orange on the 3D map (no map icon).
    // Footprints: OSM ways 139896552 (west of Via Washington) and 586103889 (east). OSM has no height for them,
    // so they get a realistic 30 m (about 9 floors).
    height: 30,
    footprints: [
      [[9.1545729, 45.4657786], [9.1546476, 45.4658704], [9.1547078, 45.4658474], [9.1547333, 45.4659077], [9.1547092, 45.4659148], [9.1547016, 45.4659286], [9.1547199, 45.4659645], [9.154734, 45.4659689], [9.1549327, 45.465929], [9.1549389, 45.4659169], [9.1549248, 45.4658778], [9.1549055, 45.4658733], [9.1548874, 45.4658754], [9.1548633, 45.4658238], [9.1548696, 45.4658165], [9.1549216, 45.4658145], [9.154914, 45.4657033], [9.1547624, 45.4657084], [9.1547698, 45.4657521], [9.1547304, 45.4657639], [9.1546948, 45.4657254], [9.1545729, 45.4657786]],
      [[9.1553736, 45.4659159], [9.1554605, 45.4659286], [9.1555039, 45.4659358], [9.155594, 45.4659493], [9.1556099, 45.4658852], [9.1555813, 45.4658802], [9.1556048, 45.4658029], [9.1556617, 45.4658227], [9.155747, 45.4656945], [9.1556725, 45.4656701], [9.1556203, 45.4656523], [9.1556041, 45.4656473], [9.1555491, 45.4657335], [9.1555426, 45.4657756], [9.1555349, 45.4657745], [9.1555291, 45.4657317], [9.1555206, 45.4656263], [9.1555133, 45.4656269], [9.1554358, 45.4656282], [9.1553635, 45.4656289], [9.1553684, 45.4657559], [9.1553695, 45.4657842], [9.155437, 45.4657799], [9.1554153, 45.4658568], [9.1553902, 45.4658514], [9.1553736, 45.4659159]],
    ],
  },
  florist: {
    name: 'Florist kiosk “Piante e Fiori” in Piazzale Giulio Cesare',
    label: 'flower kiosk',
    icon: 'local_florist',
    model: 'kiosk', // front = the side facing the road (set by app.js from the S3 stretch)
    scale: 1.5,     // drawn 1.5× its real size (footprint and heights), so it reads as a landmark
    nearRoad: 8,    // and moved so its centre is 8 m from the route line (front ~2 m from the carriageway edge)
    c: [9.15603, 45.47331],
    // OSM way 994897552 (shop=florist), a small kiosk: drawn 4 m high so it stands out on the 3D map
    height: 4,
    footprints: [
      [[9.1560184, 45.4733381], [9.1560053, 45.4732883], [9.1560446, 45.4732832], [9.1560577, 45.4733331], [9.1560184, 45.4733381]],
    ],
  },
};

// Navigation start: junctions of the Fastest route (icon-only dots on the map; tap one for its preview). preview.stretch/at = where
// the preview camera stands (metres along that stretch), looking along the route.
window.JUNCTIONS = [
  { id: 'piemonte', name: 'Piazza Piemonte', icon: 'fork_left', c: [9.15507, 45.46663], why: 'Complex junction · many entries',
    row: 'Piazza Piemonte · complex junction', todo: ['Keep right, then 2nd exit after the', 'twin towers', 'apartment'],
    preview: { stretch: 's2', at: 70, zoom: 17.3, landmark: 'gemelli' } },
  { id: 'agostini', name: "P.le D'Agostini", icon: 'roundabout_right', c: [9.15623, 45.45839], why: 'Larger roundabout · 5 exits',
    row: '1 Larger roundabout', todo: ['Take the 4th exit at the', 'roundabout', null],
    preview: { stretch: 's3', at: 250, zoom: 17 } },
  { id: 'genova', name: 'Corso Genova', icon: 'turn_slight_left', c: [9.17341, 45.45578], why: 'Two forks close together',
    row: '2 consecutive forks', todo: ['Move left, then turn left at the', 'traffic light', 'traffic'],
    preview: { stretch: 'trip', near: [9.17341, 45.45578], back: 110, zoom: 17.2 } },
];

// Trip-level numbers shown in the UI (from the spec; OSRM free-flow time is ~7 min, these are rush-hour times).
window.TRIP = {
  fastestMin: 15,
  calmMin: 20,
  departure: '17:20', // → arrival 17:35 on Fastest, 17:40 on Calmer (as in the Figma route choice)
  battery: { fastest: '−6%', calm: '−4%', now: '79%' },
};

// Guidance levels (from "Guidance levels — final"). Each level keeps everything from the level below.
// Audio features are left out for now. Shown by the level button on the Central screen and on the Control screen.
window.GUIDANCE_LEVELS = [
  { id: 1, name: 'Essential', short: 'Map and the turn arrow just before each manoeuvre', desc: 'Known or simple roads: map + route overview and the turn arrow just before the manoeuvre.' },
  { id: 2, name: 'Balanced', short: '+ landmark instructions and lanes in good time', desc: 'New roads, medium traffic: adds the instruction card with a landmark and the lane shown in good time.' },
  { id: 3, name: 'Maximum support', short: '+ focus moment, notifications held', desc: 'Critical junctions, ZTL: adds the focus moment (only the instruction during the turn, no media) and holds notifications until the manoeuvre is done.' },
];

// Start: both routes enter Area C (Milan congestion charge). The zone comes from OSM: data/areac.geojson.

// Hand-made lanes at the scenario junctions (metres along each stretch); everywhere else the lanes come from OSM (data/lanes.json, tools/build-lanes.mjs). shift = metres the carriageway
// centre sits to the right of the route line. Lane centres for 4 lanes: −4.8, −1.6, +1.6, +4.8 (car.offset in the steps).
// S1: 2 lanes on the approach to Piazza Piemonte (keep right at the first fork, keep left at the second).
window.ROUTE_LANES = {
  s2: [{ from: 35, to: 165, lanes: 2 }],
};
// Stretches where the OSM lanes (data/lanes.json) are wrong and must not be drawn: [from, to] metres.
// S3: OSM has no lane count for Via Buonarroti and the script guesses 2; in the video it is one lane at the start
// (two only near the square, where the car waits in the right lane by the florist).
window.NO_OSM_LANES = {
  s4: [[0, 150]],
};

// Instruction card (Figma FINAL → cards): icon = Material Symbols name, or 'roundabout' (drawn SVG, exit = the exit
// angle: 0 right, 90 straight on, 180 left; entry/exit = metres along the stretch to measure it from the route);
// title = line 1 (max ~13 characters); rel = line 2 ("after the", "to enter"…); what = line 3 (a landmark when there is
// one); lm = landmark id (adds its yellow icon after line 3); at = metres along the stretch where the manoeuvre is (the
// distance on the card counts down to it); headsUp = orange icon (real heads-ups only); lane: 'left' | 'right' = the
// lane-change card (one line, e.g. "Move left", icon turn_slight_left over a dashed lane line).
//
// realLaneKeys (scenarios on real roads, data/roads.json): [metres, lane] = the car is in that lane, counted from the
// left (1 = leftmost) of the carriageway it is on; between two keys it changes lane smoothly. Outside the keys it
// keeps to the right lane (as in every other scenario).

// The steps of each scenario, in order. WHEN each step starts (and where the car is, what the voice says, when the
// music goes down) is in public/data/scenarios/Start.json … S4.json: there "step": 2 means the 2nd step below.
window.SCENARIOS = [
  // ───────────────────────────────────────────── Start
  // Route choice, freely explorable on the Central screen (no timeline, the windshield video stays still):
  // Where to? → Latterie 1952 → Calmer / Fastest (info, junction previews, preferences) → Start. Reset from the Control.
  {
    id: 'Start', name: 'Navigation start · route choice, free to explore', stretch: 'trip', interactive: true,
    steps: [
      {
        title: 'Route choice',
        caption: 'Free exploration on the Central screen: search, choose a route, open the info and the junction previews, then Start.',
        camera: { mode: 'overview' },
        car: { at: 0, offset: 0 },
        landmarks: [],
        ui: { instruction: null, nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: true },
      },
    ],
  },

  // ───────────────────────────────────────────── S1
  {
    id: 'S1', name: 'Piazza Piemonte · landmark', stretch: 's2',
    // lane of the car on the hand-made 2-lane approach (metres along the stretch, offset + right / − left): in the video
    // it stays in the right lane until ~0:21 (≈110 m), then moves to the left lane before the roundabout (165 m)
    laneKeys: [[40, 1.6], [110, 1.6], [150, -1.6]],
    steps: [
      {
        title: 'Approaching Piazza Piemonte',
        caption: 'Right after the left turn at Piazza Wagner the junction gets close: media hidden, and the first fork shown early: keep right to enter Piazza Piemonte.',
        camera: { zoom: 18.2, pitch: 55 },
        car: { at: 40, offset: 1.6 }, // right lane
        landmarks: [{ id: 'gemelli', highlighted: false }],
        ui: { instruction: { icon: 'fork_left', title: 'Keep right', rel: 'to enter', what: 'Piazza Piemonte', at: 95 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'Second fork: keep left',
        caption: 'Just after, a second fork: keep left into the roundabout. The map turns 3D for the junction and the twin towers appear in yellow.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 95, offset: -1.6 }, // left lane, into the roundabout
        landmarks: [{ id: 'gemelli', highlighted: true }],
        ui: { instruction: { icon: 'fork_right', title: 'Keep left', rel: 'into the', what: 'roundabout', at: 165 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'Inside the roundabout: use the twin towers',
        caption: 'The yellow twin towers replace a distance: take the 2nd exit after the towers, Via Elba.',
        camera: { zoom: 17.4, pitch: 55, threeD: true },
        car: { at: 193, offset: 0 },
        landmarks: [{ id: 'gemelli', highlighted: true }],
        ui: { instruction: { icon: 'roundabout', entry: 165, exit: 255, title: 'Take 2nd exit', rel: 'after the', what: 'twin towers', lm: 'gemelli', at: 228 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'On Via Elba: back to calm',
        caption: 'Exit done. The map flattens again, the card fades out and media come back.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 355, offset: 0 },
        landmarks: [{ id: 'gemelli', highlighted: false }],
        ui: { instruction: null, nowPlaying: true, etaBar: true, notifications: 'none' },
      },
    ],
  },

  // ───────────────────────────────────────────── S2
  {
    id: 'S2', name: "P.le D'Agostini · 4th exit", stretch: 's3',
    steps: [
      {
        title: "Approaching Piazzale D'Agostini",
        caption: 'Media hidden as the roundabout gets close. A WhatsApp message from Giulia arrives: it is held (muted bell only) until the roundabout is done.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 130, offset: 0 },
        landmarks: [],
        ui: { instruction: { icon: 'roundabout', entry: 330, exit: 460, title: 'Take 4th exit', rel: 'at the', what: 'roundabout', at: 330 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Giulia' },
      },
      {
        title: 'Into the roundabout: take the 4th exit',
        caption: 'Entering the roundabout the map turns 3D and the music goes down. The card keeps it simple: take the 4th exit, Via Stendhal.',
        camera: { zoom: 17.4, pitch: 55, threeD: true },
        car: { at: 304, offset: 0 },
        landmarks: [],
        ui: { instruction: { icon: 'roundabout', entry: 330, exit: 460, title: 'Take 4th exit', rel: 'onto', what: 'Via Stendhal', at: 441 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Giulia' },
      },
      {
        title: 'On Via Stendhal: back to calm',
        caption: '4th exit taken onto Via Stendhal. Media come back and Giulia’s message is released quietly.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 461, offset: 0 },
        landmarks: [],
        ui: { instruction: null, nowPlaying: true, etaBar: true, notifications: 'released', notifFrom: 'Giulia' },
      },
    ],
  },

  // ───────────────────────────────────────────── S3
  // Times in data/scenarios/S3.json (0:00 Via Buonarroti 38 · 0:28 into Piazzale Giulio Cesare · 0:39 stopped by the
  // florist, right lane, red light · 1:15 turns right · 1:20 stopped on the zebra crossing of Viale Ezio · 1:42 Viale
  // Belisario). 3D map with the yellow flower kiosk from the roundabout to the turn; flat again on Viale Ezio.
  {
    id: 'S3', name: 'P.le Giulio Cesare · turn after the florist', stretch: 's4',
    steps: [
      {
        title: 'Towards Piazzale Giulio Cesare',
        caption: 'Along Via Buonarroti, about 200 m before the square: media hidden and the next manoeuvre shown early: turn right after the flower kiosk.',
        camera: { zoom: 17.4, pitch: 55 },
        car: { at: 0, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: false }],
        ui: { instruction: { icon: 'turn_right', title: 'Turn right', rel: 'after the', what: 'flower kiosk', lm: 'florist', at: 248 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'Into the square: the flower kiosk',
        caption: 'Entering Piazzale Giulio Cesare the map turns 3D and the flower kiosk appears in yellow: it replaces a distance.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 197, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { instruction: { icon: 'turn_right', title: 'Turn right', rel: 'after the', what: 'flower kiosk', lm: 'florist', at: 248 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'Waiting at the light by the kiosk',
        caption: 'The car waits at the red light in the right lane, right next to the kiosk. The instruction stays: when it turns green, turn right.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 240, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { instruction: { icon: 'turn_right', title: 'Turn right', rel: 'after the', what: 'flower kiosk', lm: 'florist', at: 248 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'Turning right into Viale Ezio',
        caption: 'Green light: the car turns right into Viale Ezio. Heads-up: pedestrians on the zebra crossing just after the turn.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 248, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { instruction: { icon: 'directions_walk', headsUp: true, title: 'Pedestrians', rel: 'crossing on', what: 'Viale Ezio', at: 264 },
              nowPlaying: false, etaBar: false, notifications: 'none' },
      },
      {
        title: 'On Viale Ezio: back to calm',
        caption: 'In Viale Ezio the map is flat again, the card fades out and media come back. Straight on into Viale Belisario.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 264, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: false }],
        ui: { instruction: null, nowPlaying: true, etaBar: true, notifications: 'none' },
      },
    ],
  },

  // ───────────────────────────────────────────── S4
  // The lane-change scenario (it was S4 in the first version too). Times in data/scenarios/S4.json (0:00 just turned right
  // onto Viale Papiniano · 0:10 Via Fra' Luca Pacioli · 0:22 moves to the left lane · 0:32 the left-turn lane opens ·
  // 0:34 moves into it · 0:40–1:37 red light · 1:38 turns left · 1:46 Corso Genova · end 1:54). A message from Marco
  // is held until the turn is done.
  {
    id: 'S4', name: 'Viale Papiniano · lane change', stretch: 's5',
    // middle lane of the 3 on Viale Papiniano → leftmost lane at 0:22 (≈190 m) → at 244 m (0:32) the left-turn lane
    // opens on the left (the car is now the 2nd of 4) → into the turn lane at 0:34 (≈255 m) → stop line
    realLaneKeys: [[30, 2], [178, 2], [204, 1], [240, 1], [248, 2], [250, 2], [262, 1], [288, 1]],
    steps: [
      {
        title: 'Lane guidance starts early',
        caption: 'About 200 m before the left turn the card asks to move left: the turn into Corso Genova is from the leftmost lane. Media hidden; a message from Marco arrives and is held (no bell icon).',
        camera: { zoom: 18.2, pitch: 55 },
        car: { at: 95, offset: 0 },
        landmarks: [],
        ui: { instruction: { lane: 'left', icon: 'turn_slight_left', title: 'Move left', at: 200 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Marco', bell: false },
      },
      {
        title: 'Lane change done',
        caption: 'The car is in the left lane. The card moves on to the next manoeuvre: turn left at the traffic light.',
        camera: { zoom: 18.2, pitch: 55 },
        car: { at: 201, offset: 0 },
        landmarks: [],
        ui: { instruction: { icon: 'turn_left', title: 'Turn left', rel: 'at the', what: 'traffic light', at: 288 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Marco', bell: false },
      },
      {
        title: 'The left-turn lane opens',
        caption: 'On Piazzale Cantore a fourth lane opens on the left: the car moves into it. The map turns 3D for the junction; the card names the street: Corso Genova.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 244, offset: 0 },
        landmarks: [],
        ui: { instruction: { icon: 'turn_left', title: 'Turn left', rel: 'onto', what: 'Corso Genova', at: 288 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Marco', bell: false },
      },
      {
        title: 'At the traffic light: turning left',
        caption: 'Red light, about a minute in the turn lane. Nothing changes on the screen; at green the car turns left into Corso Genova.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 278, offset: 0 },
        landmarks: [],
        ui: { instruction: { icon: 'turn_left', title: 'Turn left', rel: 'onto', what: 'Corso Genova', at: 288 },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Marco', bell: false },
      },
      {
        title: 'On Corso Genova: back to calm',
        caption: 'Turn done. The map flattens, the card fades out, media and arrival time come back and Marco’s message is released quietly.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 340, offset: 0 },
        landmarks: [],
        ui: { instruction: null, nowPlaying: true, etaBar: true, notifications: 'released', notifFrom: 'Marco' },
      },
    ],
  },
];
