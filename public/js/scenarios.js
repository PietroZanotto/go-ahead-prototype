// Go Ahead – scenario definitions.
// Positions: car.at = metres along the scenario stretch (see data/routes.json → stretches),
//            car.offset = lateral metres from the route line (+ right, − left; lane width 3.2 m).
// Stretch metrics (from tools/build-routes.mjs):
//   s2 495 m · starts just before the left turn at Piazza Wagner (turn at 22 m) · enters Piazza Piemonte at 165 m
//          · leaves the roundabout at ~220 m · Via Elba from ~274 m
//   s3 590 m · enters P.le D'Agostini at 330 m · 4th exit (Via Stendhal) at ~441 m
//   s4 490 m · right turn from Via Ghisleri onto Viale Papiniano at 27 m · left turn into Corso Genova at 290 m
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
// S4: 3 lanes on Viale Papiniano, then the left-turn lane opens ~100 m before Corso Genova (4 lanes).
// S2: 2 lanes on the approach to Piazza Piemonte (keep right at the first fork, keep left at the second).
window.ROUTE_LANES = {
  s2: [{ from: 35, to: 165, lanes: 2 }],
  s4: [{ from: 40, to: 182, lanes: 3, shift: 1.6 }, { from: 182, to: 288, lanes: 4 }],
};

const L = (arrow, state) => ({ arrow, state });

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
        caption: 'Just after, a second fork: the lane bar stays in the same place, only the tiles change. Keep left into the roundabout; the map turns 3D for the junction.',
        camera: { zoom: 18.2, pitch: 55, threeD: true },
        car: { at: 95, offset: -1.6 }, // left lane, into the roundabout
        landmarks: [{ id: 'gemelli', highlighted: false }],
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
    id: 'S3', name: "P.le D'Agostini · follow the pin", stretch: 's3',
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
        title: 'Inside the roundabout: follow the pin',
        caption: 'Inside the roundabout a pin on the 3D map marks the exit to take: instead of counting exits, the instruction just says “Follow the pin”.',
        camera: { zoom: 17.4, pitch: 55, threeD: true },
        car: { at: 372, offset: 0 },
        landmarks: [],
        pin: { at: 470 }, // metres along s3: just past the 4th exit, on Via Stendhal
        ui: { laneBar: null,
              instruction: { arrow: 'roundabout4', title: 'Follow the pin', subtitle: '4th exit · Via Stendhal', icon: 'pin' },
              nowPlaying: false, etaBar: false, notifications: 'held', notifFrom: 'Giulia', routeChoice: null },
      },
      {
        title: 'On Via Stendhal: back to calm',
        caption: '4th exit taken onto Via Stendhal. A short ding confirms it, arrival time and media come back and Giulia’s message is released quietly.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 495, offset: 0 },
        landmarks: [],
        ui: { laneBar: null, instruction: null, nowPlaying: true, etaBar: true, notifications: 'released', notifFrom: 'Giulia', routeChoice: null },
      },
    ],
  },

  // ───────────────────────────────────────────── S4
  {
    id: 'S4', name: 'Viale D’Annunzio → Corso Genova', stretch: 's4',
    steps: [
      {
        title: 'Lane guidance starts early',
        caption: 'Right after turning from Via Ghisleri onto Viale Papiniano, about 250 m before the left turn, media and arrival time are hidden and all 4 final lanes are shown. A message from Marco arrives: it is held (muted bell only) until the manoeuvre is done.',
        camera: { zoom: 18.6, pitch: 55 },
        car: { at: 45, offset: 1.6 },
        landmarks: [],
        ui: { laneBar: { lanes: [L('↰', 'notYet'), L('↑', 'target'), L('↑', 'off'), L('↱↑', 'off')] },
              instruction: { arrow: '↖', title: 'Move to the left lane', subtitle: 'turn lane opens ahead' },
              nowPlaying: false, etaBar: false, notifications: 'held', routeChoice: null },
      },
      {
        title: 'Lane change done',
        caption: 'The car moves from lane 3 to lane 2. The lane 2 tile is checked; the turn lane is still dashed (not open yet).',
        camera: { zoom: 18.6, pitch: 55 },
        car: { at: 150, offset: -1.6 },
        landmarks: [],
        ui: { laneBar: { lanes: [L('↰', 'notYet'), L('↑', 'done'), L('↑', 'off'), L('↱↑', 'off')] },
              instruction: { arrow: '↖', title: 'Move to the left lane', subtitle: 'turn lane opens ahead' },
              nowPlaying: false, etaBar: false, notifications: 'held', routeChoice: null },
      },
      {
        title: 'The left-turn lane opens',
        caption: 'About 100 m before the turn the dashed tile becomes solid: same place, only the state changes. The car moves into lane 1.',
        camera: { zoom: 18.6, pitch: 55, threeD: true },
        car: { at: 225, offset: -4.8 },
        landmarks: [],
        ui: { laneBar: { lanes: [L('↰', 'target'), L('↑', 'off'), L('↑', 'off'), L('↱↑', 'off')] },
              instruction: { arrow: '↰', title: 'Turn left', subtitle: 'Corso Genova' },
              nowPlaying: false, etaBar: false, notifications: 'held', routeChoice: null },
      },
      {
        title: 'At the traffic light: turning left',
        caption: 'At the light the car turns left. The lane bar confirms the left lane with a check; the instruction stays the same.',
        camera: { zoom: 18.6, pitch: 55, threeD: true },
        car: { at: 285, offset: -4.8 },
        landmarks: [],
        ui: { laneBar: { lanes: [L('↰', 'done'), L('↑', 'off'), L('↑', 'off'), L('↱↑', 'off')] },
              instruction: { arrow: '↰', title: 'Turn left', subtitle: 'Corso Genova' },
              nowPlaying: false, etaBar: false, notifications: 'held', routeChoice: null },
      },
      {
        title: 'On Corso Genova: back to calm',
        caption: 'Turn done: a short ding confirms it, the map flattens, the lane bar fades out, arrival time and media come back and Marco’s message is released quietly.',
        camera: { zoom: 17, pitch: 55 },
        car: { at: 375, offset: 0 },
        landmarks: [],
        ui: { laneBar: null, instruction: null, nowPlaying: true, etaBar: true, notifications: 'released', routeChoice: null },
      },
    ],
  },
];
