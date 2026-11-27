// Go Ahead – scenario definitions.
// Positions: car.at = metres along the scenario stretch (see data/routes.json → stretches),
//            car.offset = lateral metres from the route line (+ right, − left; lane width 3.2 m).
// Stretch metrics (from tools/build-routes.mjs):
//   s2 495 m · starts just before the left turn at Piazza Wagner (turn at 22 m) · enters Piazza Piemonte at 165 m
//          · leaves the roundabout at ~220 m · Via Elba from ~274 m
//   s3 590 m · enters P.le D'Agostini at 330 m · 4th exit (Via Stendhal) at ~441 m
//   s4 425 m · its own drive, not on the trip (tools/build-s4.mjs): Via Buonarroti from no. 38 · enters Piazzale
//          Giulio Cesare at 197 m · florist kiosk at 240 m · zebra crossing of Viale Ezio at 264 m · Viale Belisario 425 m
//   trip = the whole Fastest route (used by S1 only)

// Geometry overrides ([[lon,lat], ...]).
// When set, the override replaces the stretch geometry from data/routes.json.
window.STRETCH_OVERRIDES = {
  s2: null,
  s3: null,
  s4: null,
};

// Landmarks at real coordinates. icon: 'twinTowers' (inline SVG) or any emoji.
window.LANDMARKS = {
  gemelli: {
    name: 'Twin towers of Piazza Piemonte (i Gemelli)',
    icon: 'twinTowers',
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
    icon: '💐',
    c: [9.15603, 45.47331],
    // OSM way 994897552 (shop=florist), a small kiosk: drawn 4 m high so it stands out on the 3D map
    height: 4,
    footprints: [
      [[9.1560184, 45.4733381], [9.1560053, 45.4732883], [9.1560446, 45.4732832], [9.1560577, 45.4733331], [9.1560184, 45.4733381]],
    ],
  },
};

// S1 "guided junction" pills on the Fastest line (Option B: framed as support, not as danger).
window.WARNINGS = [
  { text: 'Piazza Piemonte', c: [9.15507, 45.46663] },
  { text: "P.le D'Agostini", c: [9.15623, 45.45839] },
  { text: 'Corso Genova', c: [9.17341, 45.45578] },
];

// Trip-level numbers shown in the UI (from the spec; OSRM free-flow time is ~7 min, these are rush-hour times).
window.TRIP = {
  fastestMin: 15,
  calmMin: 20,
  departure: '20:00', // → arrival 20:15 on Fastest, 20:20 on Calm
};

// Guidance levels (from "Guidance levels — final"). Each level keeps everything from the level below.
// Audio features are left out for now. Shown by the level button on the Central screen and on the Control screen.
window.GUIDANCE_LEVELS = [
  { id: 1, name: 'Essential', short: 'Map and the turn arrow just before each manoeuvre', desc: 'Known or simple roads: map + route overview and the turn arrow just before the manoeuvre.' },
  { id: 2, name: 'Balanced', short: '+ landmark instructions and lanes in good time', desc: 'New roads, medium traffic: adds the instruction card with a landmark and the lane shown in good time.' },
  { id: 3, name: 'Maximum support', short: '+ focus moment, notifications held', desc: 'Critical junctions, ZTL: adds the focus moment (only the instruction during the turn, no media) and holds notifications until the manoeuvre is done.' },
];

// S1: both routes enter Area C (Milan congestion charge). The zone comes from OSM: data/areac.geojson.

// Hand-made lanes at the scenario junctions (metres along each stretch); everywhere else the lanes come from OSM (data/lanes.json, tools/build-lanes.mjs). shift = metres the carriageway
// centre sits to the right of the route line. Lane centres for 4 lanes: −4.8, −1.6, +1.6, +4.8 (car.offset in the steps).
// S2: 2 lanes on the approach to Piazza Piemonte (keep right at the first fork, keep left at the second).
window.ROUTE_LANES = {
  s2: [{ from: 35, to: 165, lanes: 2 }],
};
// Stretches where the OSM lanes (data/lanes.json) are wrong and must not be drawn: [from, to] metres.
// S4: OSM has no lane count for Via Buonarroti and the script guesses 2; in the video it is one lane at the start
// (two only near the square, where the car waits in the right lane by the florist).
window.NO_OSM_LANES = {
  s4: [[0, 150]],
};

const L = (arrow, state) => ({ arrow, state });

// The steps of each scenario, in order. WHEN each step starts (and where the car is, what the voice says, when the
// music goes down) is in public/data/scenarios/S1.json … S4.json: there "step": 2 means the 2nd step below.
window.SCENARIOS = [
  // ───────────────────────────────────────────── S1
  {
    id: 'S1', name: 'Route choice', stretch: 'trip',
    steps: [
      {
        title: 'Go Ahead suggests the calmer route',
        caption: 'Go Ahead suggests the calmer route. Fastest stays one tap away, and its 3 busier junctions are shown as junctions Go Ahead will guide you through, not as dangers.',
        camera: { mode: 'overview' },
        car: { at: 0, offset: 0 },
        landmarks: [],
        ui: { laneBar: null, instruction: null, nowPlaying: false, etaBar: false, notifications: 'none',
              routeChoice: { selected: 'calm' } },
      },
      {
        title: 'Lucia is in a hurry: she picks Fastest',
        caption: 'One tap on the Fastest card: it becomes selected and the preview switches to the blue Fastest line, with its 3 guided junctions.',
        tap: 'fastestCard',
        camera: { mode: 'overview' },
        car: { at: 0, offset: 0 },
        landmarks: [],
        ui: { laneBar: null, instruction: null, nowPlaying: false, etaBar: false, notifications: 'none',
              routeChoice: { selected: 'fastest' } },
      },
      {
        title: 'Start: navigation begins',
        caption: 'Tap on Start: the navigation view opens at the start of the trip with time and distance (Fastest), the first instruction and media visible.',
        tap: 'startButton',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 0, offset: 0 },
        landmarks: [],
        ui: { laneBar: null,
              instruction: { arrow: '↰', title: 'Turn left', subtitle: 'Via Piero Capponi' },
              nowPlaying: true, etaBar: { label: 'Fastest' }, notifications: 'none', routeChoice: null },
      },
    ],
  },

  // ───────────────────────────────────────────── S2
  {
    id: 'S2', name: 'Piazza Piemonte · landmark', stretch: 's2',
    steps: [
      {
        title: 'Approaching Piazza Piemonte',
        caption: 'Right after the left turn at Piazza Wagner the junction gets close: Go Ahead removes what isn’t needed (media and arrival time hidden, time and distance stay) and shows the lane early: keep right.',
        camera: { zoom: 18.2, pitch: 55 },
        car: { at: 40, offset: 1.6 }, // right lane
        landmarks: [{ id: 'gemelli', highlighted: false }],
        ui: { laneBar: { lanes: [L('↖', 'off'), L('↗', 'target')] },
              instruction: { arrow: '↗', title: 'Keep right', subtitle: 'to enter Piazza Piemonte' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'Second fork: keep left',
        caption: 'Just after, a second fork: the lane bar stays in the same place, only the tiles change. Keep left into the roundabout; the map turns 3D for the junction and the twin towers are already shown in orange.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 95, offset: -1.6 }, // left lane, into the roundabout
        landmarks: [{ id: 'gemelli', highlighted: true }],
        ui: { laneBar: { lanes: [L('↖', 'target'), L('↑', 'off')] },
              instruction: { arrow: '↖', title: 'Keep left', subtitle: 'into the roundabout' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'Inside the roundabout: use the twin towers',
        caption: 'After Via Washington, the twin towers turn orange on the 3D map and replace a distance: pass the towers, then take the next exit, Via Elba.',
        camera: { zoom: 17.4, pitch: 55, threeD: true },
        car: { at: 193, offset: 0 },
        landmarks: [{ id: 'gemelli', highlighted: true }],
        ui: { laneBar: { lanes: [L('↰', 'off'), L('↗', 'target')] },
              instruction: { arrow: '↗', icon: 'twinTowers', title: 'Pass the twin towers', subtitle: 'then take the next exit · Via Elba' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'On Via Elba: back to calm',
        caption: 'Exit done. A short ding confirms it, the map flattens again, the lane bar fades out and arrival time and media come back.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 355, offset: 0 },
        landmarks: [{ id: 'gemelli', highlighted: false }],
        ui: { laneBar: null, instruction: null, nowPlaying: true, etaBar: true, notifications: 'none', routeChoice: null },
      },
    ],
  },

  // ───────────────────────────────────────────── S3
  {
    id: 'S3', name: "P.le D'Agostini · 4th exit", stretch: 's3',
    steps: [
      {
        title: "Approaching Piazzale D'Agostini",
        caption: 'Media and ETA are hidden as the roundabout gets close. A WhatsApp message from Giulia arrives: it is held (muted bell only) until the roundabout is done.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 130, offset: 0 },
        landmarks: [],
        ui: { laneBar: null,
              instruction: { arrow: 'roundabout4', title: 'At the roundabout', subtitle: 'take the 4th exit' },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Giulia', routeChoice: null },
      },
      {
        title: 'Into the roundabout: take the 4th exit',
        caption: 'Entering the roundabout the map turns 3D and the music goes down. The card keeps it simple: take the 4th exit, Via Stendhal; the voice says which exits are not the one.',
        camera: { zoom: 17.4, pitch: 55, threeD: true },
        car: { at: 304, offset: 0 },
        landmarks: [],
        ui: { laneBar: null,
              instruction: { arrow: 'roundabout4', title: 'Take the 4th exit', subtitle: 'Via Stendhal' },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Giulia', routeChoice: null },
      },
      {
        title: 'On Via Stendhal: back to calm',
        caption: '4th exit taken onto Via Stendhal. A short ding confirms it, arrival time and media come back and Giulia’s message is released quietly.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 461, offset: 0 },
        landmarks: [],
        ui: { laneBar: null, instruction: null, nowPlaying: true, etaBar: true, notifications: 'released', notifFrom: 'Giulia', routeChoice: null },
      },
    ],
  },

  // ───────────────────────────────────────────── S4
  // Times in data/scenarios/S4.json (0:00 Via Buonarroti 38 · 0:28 into Piazzale Giulio Cesare · 0:39 stopped by the
  // florist, right lane, red light · 1:15 turns right · 1:20 stopped on the zebra crossing of Viale Ezio · 1:42 Viale
  // Belisario). 3D map with the florist kiosk in orange from the roundabout to the turn; flat again on Viale Ezio.
  {
    id: 'S4', name: 'P.le Giulio Cesare · turn after the florist', stretch: 's4',
    steps: [
      {
        title: 'Towards Piazzale Giulio Cesare',
        caption: 'Along Via Buonarroti, about 200 m before the square: media and arrival time are hidden and the next manoeuvre is shown early: turn right after the florist, into Viale Ezio.',
        camera: { zoom: 17.4, pitch: 55 },
        car: { at: 0, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: false }],
        ui: { laneBar: null,
              instruction: { arrow: '↱', title: 'At Piazzale Giulio Cesare', subtitle: 'turn right after the florist · Viale Ezio' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'Into the square: the florist',
        caption: 'Entering Piazzale Giulio Cesare the map turns 3D and the florist kiosk turns orange: it replaces a distance. Turn right right after it.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 197, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { laneBar: null,
              instruction: { arrow: '↱', icon: '💐', title: 'Turn right after the florist', subtitle: 'Viale Ezio' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'Waiting at the light by the florist',
        caption: 'The car waits at the red light in the right lane, right next to the florist. The instruction stays: when it turns green, turn right.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 240, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { laneBar: null,
              instruction: { arrow: '↱', icon: '💐', title: 'Turn right after the florist', subtitle: 'at the green light · Viale Ezio' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'Turning right into Viale Ezio',
        caption: 'Green light: the car turns right into Viale Ezio. Watch the zebra crossing just after the turn.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 248, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: true }],
        ui: { laneBar: null,
              instruction: { arrow: '↱', title: 'Turn right', subtitle: 'Viale Ezio · zebra crossing ahead' },
              nowPlaying: false, etaBar: false, notifications: 'none', routeChoice: null },
      },
      {
        title: 'On Viale Ezio: back to calm',
        caption: 'In Viale Ezio the map is flat again, the instruction disappears and arrival time and media come back. Straight on into Viale Belisario.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 264, offset: 0 },
        landmarks: [{ id: 'florist', highlighted: false }],
        ui: { laneBar: null, instruction: null, nowPlaying: true, etaBar: true, notifications: 'none', routeChoice: null },
      },
    ],
  },
];
