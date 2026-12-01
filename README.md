# Go Ahead · in-car navigation prototype

Prototype of the **Go Ahead** project (Politecnico di Milano, FDS): a navigation system that helps the driver through
Milan's difficult intersections. Five scenarios, each with its own real windshield video, run in sync with the car's
central screen (map, instructions, lanes, landmarks) and with the navigator's voice. Everything is driven from a
control panel for demos. The windshield can also show the same drive as seen through **smart glasses**.

The look follows the Figma file «Design System», section **FINAL**: colours with a single meaning each, dark theme
(main) and light theme, Figtree font, Material Symbols Rounded icons, instruction cards and 3D landmarks. Colours are
CSS variables in `public/css/tokens.css`.

It runs **locally**, with a small Node server and no dependencies.

---

## Download and use the prototype

Repo: **https://github.com/PietroZanotto/go-ahead-prototype**

1. Install [Node.js](https://nodejs.org) (version 18 or newer).
2. Download the repo: green **Code → Download ZIP** button (then unzip it), or
   `git clone https://github.com/PietroZanotto/go-ahead-prototype.git`
3. Download the scenario videos into `public/video/` (about 390 MB, plus about 540 MB for the smart-glasses versions):
   ```bash
   node tools/get-videos.mjs
   ```
   The videos are not in the repo (GitHub accepts files up to 100 MB): they are attached to the
   [«videos-v2» Release](https://github.com/PietroZanotto/go-ahead-prototype/releases/tag/videos-v2).
   You can also download them from there by hand and put them in `public/video/` (see `public/video/README.md` for
   the names).
4. (Optional) Put some `.mp3` music files in `public/sound/song/`: they play while driving.
5. Start the server as explained below and open http://localhost:3000.

## Starting

From the project folder:

```bash
node server.mjs
```

- On this Mac: **http://localhost:3000**
- Other devices on the same Wi-Fi: the address the server prints when it starts (also shown at the bottom of the home page)
- To stop it: `Ctrl+C`
- This Mac only: `HOST=127.0.0.1 node server.mjs` · another port: `PORT=8080 node server.mjs`

The map and libraries (MapLibre, turf, fonts) come from the internet, so a connection is needed (a few MB: videos and
audio are local files).

When a project file changes (pages, scripts, data, voice lines) **the open pages reload themselves** within a couple
of seconds, so no screen keeps running an old version. After a reload the sound is off: tap **Sound** on the Control
again. The server only needs a restart after changing `server.mjs` or `lib/`. If a screen is still on an old version
of the page (opened before an update), the Control says so: «⚠ N screens on an old version: reload them» → reload it
by hand once.

### Demo with a single computer
Connect an HDMI screen and the iPad (Sidecar, also via cable) to the Mac as **extended displays**, then open three
browser windows: Control on the Mac, Windshield on the HDMI screen, Central screen on the iPad, each in full screen.
Everything runs on the Mac, so the devices don't need to be on a network. The sound comes out of the Mac (the
Control). Alternatively, the **Mixd** page shows all three screens on a single display.

## The screens

From the home page (`/`) you choose the device's role:

| Page | Address | What it does |
|---|---|---|
| **Control** | `/control` | Demo panel: choose the scenario (**Start** = Navigation start, then S1–S4), play/pause, previous/next step, the scenario's timeline (draggable) with a dot for every voice instruction (tap a dot to jump there), speed 1x/2x/5x, **Windshield: Normal / Smart glasses** (switch at any moment, also in the middle of a scenario), **Dark / Light** theme (for the Central screen and the Control). In Start, play, steps, timeline and speed are replaced by a single **Reset** button. Top right, the **Sound** button: music, voice and dings play from the Control (see «Audio»). Keys: `0` Navigation start, `1–4` S1–S4, `←/→` step, `space` play/pause, `G` smart glasses on/off, `R` reset, `T` theme. |
| **Central screen** | `/central-screen` | The car's central screen (1180×820, like the Figma frames / iPad Pro 11"): map (3D at intersections, yellow 3D landmarks), instruction card top left, time card bottom left, guidance level top right: a small square button with only the hands icon (1–3 hands lit = L1–L3; tap it to change level). A message held during a junction is shown afterwards as «1 message from …» above the time card; no music or held-notification icons. In Start you can navigate freely. |
| **Windshield** | `/windshield` | The windshield video in full screen, without sound. With **Smart glasses** on (Control) it shows the clip recorded through the smart glasses (S1 to S4; Start has none). **Tap to start** only appears if the browser won't start the video on its own. |
| **Mixd** | `/mixd` | The three screens in one: Control on the left, Windshield top right, Central screen bottom right. «Full screen» button bottom left. |

The Windshield never plays sound. With several Controls open (for example Mixd plus a phone), only the one where
**Sound** was turned on last plays it.

## The scenarios

| | Length | Where | What it shows |
|---|---|---|---|
| **Start** (Navigation start) | free | Departure (Via del Burchiello) | Route choice, **explored freely on the Central screen**, no timeline (see below) |
| **S1** | 1:21 | Piazza Piemonte | Forks with lanes, 3D roundabout, landmark: the twin towers (the Gemelli) in yellow 3D |
| **S2** | 1:38 | Piazzale De Agostini | 3D roundabout, «Take 4th exit»; the voice says which exits are not the right one |
| **S3** | 1:35 | Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario | 3D map in the square with the flower kiosk in yellow 3D, right turn after the kiosk, pedestrian warning in Viale Ezio, map flat again |
| **S4** | 2:00 | Via Ghisleri → Viale Papiniano → P.le Cantore → Corso Genova | **Lane change**: «Move left» in good time, the car moves from the centre lane to the left one, then into the turn lane that opens; left turn at the traffic light in 3D; Marco's message is held until the end |

S1–S4 each also have a smart-glasses clip (`S1-smart.mp4` … `S4-smart.mp4`): same drive, same timing, switchable on
the Control at any moment.

### Navigation start · route choice (free)
Navigation start (the **Start** tab on the Control) has no timeline: the windshield video stays on its first frame
and the Control only has the **Reset** button. On the Central screen everything is tappable, like the Figma frames:

1. **Where to?** – search, Home / Work / Charging, recents: tap **Latterie 1952**.
2. **Route choice** – Calmer (teal, suggested) and Fastest (blue): tap a card to choose it. The ⓘ button opens the
   route summary; in Fastest's summary the junctions are tappable and open the junction **preview**: a real 3D mini map
   (with the yellow towers at Piazza Piemonte). The junction dots on the map open the preview too.
3. **Adjust** – route preferences (switches and extra time; they don't change the routes).
4. **Start** (the button) – the driving view at the start of the chosen route, with the first instruction; the music
   starts here.

**Reset** (Control, or the `R` key) brings every Central screen back to «Where to?».

- **What happens** in each step (texts, instructions, lanes, camera, 3D, landmarks): `public/js/scenarios.js`, the
  steps in order.
- **When it happens** (steps, car position, voice, music): one file per scenario, `public/data/scenarios/Start.json`
  … `S4.json` (see «The scenario files»).
- The whole Central screen map is zoomed in ×1.5 (`CS_ZOOM` in `public/js/app.js`: driving, «Where to?» and the junction
  previews; the route-choice overview still fits both routes). At intersections (S1–S4) the map zooms in 30% more and turns 3D: grey buildings (at 80%) and landmarks rise from the
  ground in 1.6 s with a smooth movement, and sink back when the map goes flat again (`BUILDING_OPACITY` and `setRise`
  in `public/js/app.js`). The highlighted landmark is a yellow low-poly 3D model (Gemelli: body, step, octagonal
  turret, dome, lantern; kiosk: body, roof, slanted awning, sign) with a soft glow: `public/js/landmarks3d.js`
  (three.js), on the real OpenStreetMap footprints.
- **Instruction card** (Figma FINAL → cards): manoeuvre icon (or a drawing of the roundabout with the real exit
  angle), distance counting down as the car gets closer, action, relation («after the») and landmark with its yellow
  icon. It changes with a 200 ms fade. No lane bar any more: lanes are drawn on the road.
- S3 is a drive of its own, not part of the Start route: its stretch (`stretches.s4` in `routes.json`, marked
  `standalone`) comes from `tools/build-s4.mjs`; the florist kiosk is OSM building 994897552 (`LANDMARKS.florist` in
  `scenarios.js`).

### S4 · lane change (Viale Papiniano → Corso Genova)
It was S4 in the first version too, redone in the new style. Its stretch (`stretches.s5`, `tools/build-s5.mjs`) is a
piece of the Fastest route (from 3184 m), so the blue line goes on along the rest of the trip. Video: 1054–1174 s of
the long video (2:00, 10 s before the first voice line). Voice: `voice-s4.mp3` (4 lines: 0:10 «move over to the left
lane», 0:32 «move over to the left lane again… take the turn», 0:44 «you'll be entering the ZTL, Area C», 1:43 «now
turn left», when the light turns green); the music goes down at 0:09, one second before the first line.

| Step | Time | What happens |
|---|---|---|
| 1 | 0:16 | «Move left» card (lane-change icon with the dashed line); a message from Marco arrives and is held (nothing on screen) |
| 2 | 0:29 | At 0:28 the car moves from the centre lane to the left one of the 3: the card becomes «Turn left · at the traffic light» |
| 3 | 0:38 | The 4th lane, the turn lane, opens on the left side (the carriageway only widens on the left); at 0:40 the car moves into it; 3D map; «Turn left · onto Corso Genova» |
| 4 | 0:46 | Stopped at the red light in the turn lane until 1:43, then left turn |
| 5 | 1:54 | On Corso Genova: flat map, the ETA card comes back, Marco's message is shown («1 message from Marco») |

The car's lane is written in `realLaneKeys` (in `scenarios.js`: `[metres, lane counted from the left]`): between two
keys it changes lane smoothly; outside the keys it goes back to the right lane.

## How it works

### Separate scenarios, one clock
Each scenario is **its own video** (`public/video/Start.mp4` … `S4.mp4`) with its own times, starting from 0.
`server.mjs` holds the selected scenario and **a shared clock** on that video's time (`{t, at, playing, rate}`) and
sends them to every screen over a WebSocket (`/ws`; Server-Sent Events on `/events` only as a fallback). The Control
sends commands with `POST /cmd`
(`select | next | prev | play | pause | level | seek | speed | theme | smart | sound | reset`). Every screen works out
the current time on its own, so video, map and audio stay aligned. Start is marked `"interactive": true`: its clock
stays at 0 (play, steps and seek do nothing).

- **Choose the scenario** on the Control: it loads from the start, paused. When the scenario changes the screens fade
  to black.
- **Play/pause** at any moment; **previous/next step** jumps between steps (paused stays paused).
- **Speed** 1x, 2x or 5x. At the end of the scenario (`end`) it stops.
- **Smart glasses** (`smart` in the server state): the Windshield has a single video element. When you switch, it
  holds the last frame on screen (about half a second), loads the other clip (`video` / `smartVideo` in the scenario
  file) a little ahead of the clock and starts it exactly when the clock gets there, so the drive goes on at the same
  second, without starting over.
- **Why WebSocket**: a browser opens at most 6 HTTP connections to the same server, shared by all its tabs. With
  Server-Sent Events every open page kept one busy, and the videos took more: with Control + Windshield + Mixd open
  (and a second video per Windshield for the smart glasses) the Control's commands got stuck. WebSockets don't count
  towards that limit.
- **Sound** (`soundId` in the server state): the Control that plays the sound. It is the last one where Sound was
  turned on; if that Control closes, the sound goes off.
- Start–S2 and S4 are cut from the long windshield video (original `VID_20261119_165137_00_046.mp4`, in the `viedo`
  folder next to the project), from **10 s before the first step to 10 s after the end** of the scenario (S4:
  1054–1174 s, 1280×720, H.264); S3 is a separate video, already cut. The smart-glasses clips (from the «smart
  glasses» folder next to the project) have the same length and timing as the normal ones.

Other server addresses: `/status` (state, connected screens, Wi-Fi addresses), `/songs` (list of the music),
`/data/timeline.json` (the timeline built from the scenario files).

### The scenario files (the «moments»)
Each `public/data/scenarios/*.json` has the video (`video`, and `smartVideo` for the smart-glasses clip), the end
(`end`), the voice-lines file (`voice`) and a **list of moments in time order**, written as minutes:seconds of that
scenario's video:

```json
{ "t": "0:43", "step": 2, "music": "low" },
{ "t": "0:44", "car": [45.458612, 9.156319], "until": "0:48", "note": "stopped before the roundabout" },
{ "t": "1:10", "voice": "v19", "say": "Mm... not this one." }
```

| Key | Meaning |
|---|---|
| `step` | step n starts (its content is the n-th step in `scenarios.js`) |
| `car` | where the car is: `[latitude, longitude]` as you read them from the video; `until` = it stays still until then. Alternatively `{"m": 511}` = metres along the stretch |
| `voice` | the voice says the line with that id from the voice file; `say` repeats the text, only for reading |
| `music` | `start` (the music starts), `low` (a focus moment starts: music at 10%), `normal` (back up) |
| `ding` | confirmation sound (currently off) |
| `note` | what happens in the video, only for us |

The server turns these files into the timeline the pages use (`lib/timeline.mjs`): it converts the coordinates into
metres along the scenario's road. Between two points the car moves smoothly (it never goes backwards and stays still at
stops). If a file has an error (for example a missing comma), the server prints it in the Terminal and keeps the last
good version.

### Scenario maps (real carriageways)
In S1–S4 the roads don't come from the base map: `tools/build-roads.mjs` downloads the roads around each stretch from
OpenStreetMap (320 m all around) and saves them in `public/data/roads.json`, one section per stretch. Each
carriageway is drawn as wide as the real road (lanes × 3.2 m, or the OSM width), with dashed lines between lanes;
sidewalks, driveways and parking are left out. Zebra crossings (at 50%) are only those on the scenario's route and at
nearby junctions (within 30 m of the route, `NEAR_ROUTE`), straight across the road and exactly as long as the
carriageway. Where OSM doesn't give the number of lanes, a value per road type is used (`DEFAULT_LANES` in the
script); the corrections taken from the videos are in `LANE_OVERRIDES` (S3: Via Buonarroti with one lane, in both
carriageways, before Piazzale Giulio Cesare; S4: 3 lanes on Viale Papiniano and Piazzale Cantore, 4 from where the turn
lane opens, at 244 m; OSM has no lane count there). With `SPLITS` a road is cut in two at a point of the route; with
`shift` an override moves the road sideways (S4's turn lane only opens on the left). Start still uses the base map.

The stretch ids are older than the scenario names and were kept: S1 → `s2`, S2 → `s3`, S3 → `s4`, S4 → `s5`.

On these roads the car stays in the middle of the **right lane** of the carriageway it is on (in the middle of the
road only where there is a single lane and inside roundabouts), with a smooth lane change. Hand-made lanes (S1,
`laneKeys` / `ROUTE_LANES` in `scenarios.js`) take priority; in S4 the lane is chosen with `realLaneKeys` (see above).
The car's path (and the blue line) is smoothed over ±12 m (`carPath` in `app.js`), so junctions are driven as curves
and not as sharp corners; the car icon points where it is really moving.

### Lanes
- At the S1 intersections: hand-drawn lanes (`ROUTE_LANES` in `scenarios.js`).
- On the other roads: number of lanes from OpenStreetMap, in `public/data/lanes.json` (generated by
  `tools/build-lanes.mjs`). Where OSM is wrong they are switched off with `NO_OSM_LANES` in `scenarios.js` (for
  example the start of S3, with one lane).
- The car picks its lane by itself (left before a left turn, right before a right turn).

### Audio (on the Control)
Music, voice and dings play **from the Control** (`public/js/sound.js`), not from the Windshield. They are turned on
with the **Sound** button at the top right of the Control: the tap is also what lets the browser play sound. Only one
Control plays at a time, the last one where Sound was turned on (the others show «Sound on another Control»); if that
Control closes, the sound goes off. Volumes and dings in `public/data/settings.json`; the moments in the scenario
files.

- **Voice** – recordings in `public/sound/audio/`: `voice-start-s2.mp3` (Start–S2), `voice-s3.mp3` (S3),
  `voice-s4.mp3` (S4) and `voice-fixes.mp3` (lines recorded again). Next to each one, a `.txt` with the transcript.
  Each scenario's lines are listed in `voice-start-s2.json` / `voice-s3.json` / `voice-s4.json` (ids `v01`…, where
  each line starts and ends in the file); a line with `"audio": "voice-fixes.mp3"` comes from that file and `replaces`
  says which old line it replaces. The scenarios' `voice` moments use those ids. The voice is **always at 100%**. Lines
  only play at 1x. When paused the voice stops, and Play goes on from the same word.
- **Music** – random songs from `public/sound/song/` while the scenario plays (in Start from the `music: start`
  moment). It stops whenever the video stops. The normal level is **70%** of the maximum. In **focus moments**
  (between `music: low` and `music: normal`, when entering the intersection) it goes down to **10%**; when the voice
  speaks outside those moments it goes down to **20%**, starting **1 second before** the line, gradually
  (`music.normal`, `music.focus`, `music.voice`, `music.voiceLead`, `fade` in `settings.json`; `music.volume` is the
  maximum). To add songs, just put them in the folder.
- **Dings** – confirmation sound (`public/sound/ding.mp3`, `ding` moments). **Currently off** (`dingsOn: false`).

## Common changes

| I want to… | Where |
|---|---|
| move a step in time | `data/scenarios/Sx.json` → the `t` of the moment with `step` |
| fix where the car is at a moment | `data/scenarios/Sx.json` → a `car` moment with the coordinates (and `until` if it is still) |
| move a voice line | `data/scenarios/Sx.json` → the `t` of the moment with `voice` |
| add the voice to a scenario | audio + the lines' `.json` in `public/sound/audio/`, then `voice` in the scenario file and the `voice` moments |
| change when the music goes down | `data/scenarios/Sx.json` → `music: low` / `music: normal` moments |
| end a scenario earlier | `data/scenarios/Sx.json` → `end` |
| change the music volume | `data/settings.json` → `music` (`volume` = maximum, `normal`, `focus`, `voice`, `voiceLead`) |
| replace a voice line | new audio in `public/sound/audio/`, a line with `audio` in the lines' `.json`, then the new id in the `voice` moment |
| turn the dings back on | `data/settings.json` → `"dingsOn": true` |
| change a step's texts and instructions | `public/js/scenarios.js` → `ui.instruction` (`icon`, `title`, `rel`, `what`, `lm`, `at` = metres of the manoeuvre) |
| change or add a smart-glasses clip | `public/video/Sx-smart.mp4` and `smartVideo` in `data/scenarios/Sx.json` |
| change a colour | `public/css/tokens.css` (interface) and `PAL` / `UI` in `public/js/app.js` (map) |
| change the Start junctions and previews | `public/js/scenarios.js` → `JUNCTIONS` |
| change the shape or colours of the 3D landmarks | `public/js/landmarks3d.js` |
| hide wrong OSM lanes | `public/js/scenarios.js` → `NO_OSM_LANES` |
| change the zoom of the whole map | `public/js/app.js` → `CS_ZOOM` (now ×1.5) |
| change the zoom at intersections | `public/js/app.js` → `JUNCTION_BOOST` |

### How to send corrections
The simplest way is one line per moment, with the minute of **the scenario's** video (the one the Control shows):

```
S1 · 0:44 → the car is here 45.458612, 9.156319, stopped until 0:48
S1 · 1:10 → «Mm... not this one» starts
S2 · 1:25 → the music comes back up
```

Each line becomes (or corrects) a moment in the scenario file.

## Folder structure

```
MVP screen/
├── README.md               this file
├── server.mjs              local server: pages, shared clock, commands
├── lib/
│   └── timeline.mjs          turns the scenario files into the pages' timeline
├── tools/                  Node scripts to rebuild the data (not needed to use the prototype)
│   ├── build-routes.mjs      Fastest / Calm routes and the S1–S2 stretches → data/routes.json, areac.geojson
│   ├── build-s4.mjs          S3 stretch (Buonarroti → Giulio Cesare → Ezio → Belisario) → data/routes.json
│   ├── build-s5.mjs          S4 stretch (Ghisleri → Papiniano → Cantore → Corso Genova), from the Fastest route → data/routes.json
│   ├── build-buildings.mjs   3D buildings with realistic heights → data/buildings.geojson
│   ├── build-lanes.mjs       lanes from OpenStreetMap → data/lanes.json
│   ├── build-roads.mjs       carriageways, lanes and zebra crossings of S1–S4 → data/roads.json
│   └── get-videos.mjs        downloads the videos from the GitHub Release into public/video/
└── public/                 everything the browser sees (served by server.mjs)
    ├── index.html            home: choose the role
    ├── control.html          Control
    ├── central-screen.html   Central screen
    ├── windshield.html       Windshield (normal / smart-glasses video, no sound)
    ├── mixd.html             the three screens together
    ├── preview-routes.html   route check page (development)
    ├── css/                  tokens.css (design-system colours, fonts, icons), style.css (Central screen), control.css (home and Control)
    ├── img/                  hands-l3.svg (guidance-level icon, from Figma)
    ├── js/
    │   ├── app.js            Central screen: map, camera, car, lanes, interface, explorable Start
    │   ├── landmarks3d.js    yellow 3D landmarks with glow (three.js)
    │   ├── control.js        Control
    │   ├── net.js            link to the server (incoming events, outgoing commands)
    │   ├── sound.js          music, voice and dings (played by the Control)
    │   └── scenarios.js      step content, landmarks, Start junctions, hand-made lanes, guidance levels
    ├── data/
    │   ├── settings.json     shared settings: speeds, volumes, dings
    │   ├── scenarios/        Start.json … S4.json: video, end and moments of each scenario
    │   ├── routes.json       geometry of the routes and of the scenario stretches
    │   ├── lanes.json        lanes from OpenStreetMap
    │   ├── roads.json        roads of S1–S4 (carriageways, lanes, zebra crossings)
    │   ├── buildings.geojson 3D buildings
    │   └── areac.geojson     Area C perimeter
    ├── sound/
    │   ├── ding.mp3
    │   ├── song/             music (mp3/m4a/wav files, picked up automatically; not in the repo)
    │   └── audio/            voice: voice-start-s2, voice-s3, voice-s4 (.mp3, .txt, .json lines) and voice-fixes (.mp3, .txt: re-recorded lines)
    └── video/                Start.mp4 … S4.mp4 and S1-smart.mp4 … S4-smart.mp4 (smart glasses); not in the repo, see Releases
```

To rebuild the data (internet needed; they use OpenStreetMap, OSRM and Overpass):

```bash
node tools/build-routes.mjs
node tools/build-s4.mjs
node tools/build-s5.mjs
node tools/build-buildings.mjs
node tools/build-lanes.mjs
node tools/build-roads.mjs
```

## Repo and branches

- **`main`**: the public version, the one people download and use.
- **`dev`**: the branch we work on. Commits go to `dev`; to publish, `dev` is merged into `main` and both are pushed.
- Not in the repo: the videos (`public/video/*.mp4`, attached to the `videos-v2` Release) and the music
  (`public/sound/song/`, commercial songs).
- When a video changes: upload it to the Release (`gh release upload videos-v2 public/video/<file> --clobber`) and,
  if it is a new file, add it to `FILES` in `tools/get-videos.mjs`. Note: on the Release the normal videos still have
  their old names (`S1.mp4` = Navigation start, `S2.mp4` = S1, … `S5.mp4` = S4); `FILES` says which local name
  matches which Release file. The smart-glasses clips have the same name locally and on the Release.

## Change log

Entries before 01/12/2026 («Scenarios renamed») use the old numbering: S1 = route choice, S2–S5 = today's S1–S4.

- **01/12/2026** – Central screen map zoomed in ×1.5 everywhere (`CS_ZOOM`): every driving camera, «Where to?» and the
  junction previews; the route-choice overview still fits both routes. Max map zoom raised to 20.5.

- **01/12/2026** – Central screen: music icon and held-notifications bell removed in every scenario (the column under
  the hands button is gone); the released message now only says «1 message from …» (no «· released quietly»).

- **01/12/2026** – Fix: switching Smart glasses → Normal froze the Control. Cause: the browser's limit of 6 connections
  per server, shared by all tabs, was used up (one events connection per page + a second, hidden video per Windshield),
  so the Control's commands waited forever. Now the screens get the clock over a **WebSocket** (`/ws`, outside that
  limit; Server-Sent Events stay as a fallback) and the Windshield uses **one video element**: on a switch it holds the
  last frame, loads the other clip just ahead of the clock and goes on at the same second. Checked with Control,
  Windshield and Mixd open together: commands answer in about 10 ms, switching back and forth keeps the time.

- **01/12/2026** – Local port changed from 8765 to **3000** (`http://localhost:3000`; `PORT=…` still overrides it).

- **01/12/2026** – Central screen top right: battery removed; the guidance level is now a small square button (52 px)
  with only the hands icon (no «L3» text: the level is how many hands are lit). S4: no held-notifications bell
  (`ui.bell: false` in its steps; its «z» looked like a ZTL sign); Marco's message is still held and released at the end.

- **01/12/2026** – README files translated into English and brought up to date (sound on the Control, smart glasses,
  video sizes).

- **01/12/2026** – **Smart glasses**: each scenario from S1 to S4 has a second windshield video, recorded through the
  smart glasses (`public/video/S1-smart.mp4` … `S4-smart.mp4`, from the files S22/s32/s42/s52 of the «smart glasses»
  folder; `smartVideo` in the scenario files). On the Control, the **Windshield: Normal / Smart glasses** switch (`G`
  key) swaps them at any moment: the Windshield keeps both videos loaded and shows the new one only once it is at the
  same second, so the scenario goes on without a jump. **The sound now comes from the Control**: music, voice and dings
  are in `public/js/sound.js` and are turned on with the **Sound** button at the top right of the Control (only the
  last Control where it was turned on plays); the Windshield is video only. To upload to the Release: the 4 smart
  videos.

- **01/12/2026** – **Scenarios renamed**: the old S1 (route choice) is now **Navigation start** («Start» tab, files
  `Start.json` / `Start.mp4`), and the other four become S1–S4 (S2→S1 Piazza Piemonte, S3→S2 P.le D'Agostini, S4→S3
  P.le Giulio Cesare, S5→S4 lane change). Scenario files, videos and voice files renamed (`voice-start-s2`,
  `voice-s3`, `voice-s4`). Control: tabs Start · S1 · S2 · S3 · S4, keys `0` = Navigation start and `1–4` = S1–S4,
  **Reset** button. The stretches in `routes.json` / `roads.json` keep their old names (S1 → `s2`, S2 → `s3`,
  S3 → `s4`, S4 → `s5`). On the Release the videos still have their old names: `tools/get-videos.mjs` downloads them
  and saves them under the new ones.

- **01/12/2026** – Smoother corners: the path of the car and of the blue line is smoothed (`carPath`) and the icon
  follows the real direction of movement. In S5 the left turn after the traffic light no longer looks like a spin
  (before, the turn lane, 6.4 m inside the curve, made the path fold back at the corner).

- **01/12/2026** – S5: all voice lines 8 s earlier («now turn left» on the green, 1:43); the video now starts 10 s
  before the first line (1054 s of the long video, length 2:00): the other moments moved by +14 s.

- **01/12/2026** – S5: new voice (`voice-s5.mp3`, 4 lines at 0:04, 0:26, 0:38, 1:37, with transcript and `.json`);
  music down from 0:03.

- **30/11/2026** – S5: the video starts 8 s later (1068 s of the long video, length 1:46; all times −8 s). First voice
  line at 0:10 (it was 0:18 in the previous video) and music down only one second before (0:09).

- **30/11/2026** – S5: first lane change at 0:22, turn lane opening at 0:32 (on the map the carriageway widens there,
  only on the left: `SPLITS` and `shift` in `tools/build-roads.mjs`), the car moves into it at 0:34; the video ends at
  1:54 (`S5.mp4` re-cut, 97 MB).

- **30/11/2026** – **New S5: lane change** (S4 of the first version) in the new style: video cut from the long video
  (1060–1200 s → `public/video/S5.mp4`), voice (v41–v43), stretch from the Fastest route (`tools/build-s5.mjs`), real
  OSM carriageways with 3 lanes on Viale Papiniano and 4 at Piazzale Cantore (`LANE_OVERRIDES`), car lane with
  `realLaneKeys`, «Move left» card, 3D buildings around Piazzale Cantore too. Control: the scenario tabs fit on one row,
  keys `1–5`. To upload to the Release: `S5.mp4`.

- **30/11/2026** – S4: a single lane in the parallel carriageway of Via Buonarroti too (`parallel` option in
  `LANE_OVERRIDES`).

- **30/11/2026** – 3D buildings at 80% opacity.

- **30/11/2026** – Flower kiosk 1.5 times bigger and closer to the road (`scale`, `nearRoad` in `LANDMARKS.florist`).
  On real roads the car stays in the right lane: S3 before and after the roundabout, S4 after the junction. S4: Via
  Buonarroti with a single lane before the junction.

- **30/11/2026** – S2: the car stays in the right lane until 0:21 and moves left before the roundabout (`laneKeys` in
  `scenarios.js`). Real carriageways, lanes and zebra crossings in S3 and S4 too (`tools/build-roads.mjs` →
  `data/roads.json`, replacing the S2-only script).

- **30/11/2026** – 3D buildings at 70%, smoother rise (1.6 s, no jerk at the start or end). S2: zebra crossings at 50%,
  straight across the road and never outside the carriageway, only on the route and at nearby junctions.

- **30/11/2026** – S2 map redone like the reference screenshot: carriageways as wide as the real ones, dashed lanes,
  zebra crossings, the roundabout's central island, no sidewalks (OSM data, `build-s2-roads.mjs`).
- **30/11/2026** – 3D buildings at 50% opacity (the yellow landmarks stay solid). Going from 2D to 3D, buildings and
  landmarks rise from the ground (1.1 s); going back to 2D they sink.

- **29/11/2026** – New style from the Figma «Design System» → FINAL, for the Central screen and the Control:
  - Dark and light theme (Dark / Light button on the Control), Figtree font, Material Symbols Rounded icons, colours
    with a single meaning (blue = our route, teal = alternative, yellow = landmarks, orange = only real warnings, no
    red). 1180×820 screen like the Figma frames.
  - Instruction card and time card as specified (live countdown of the distance, roundabout drawing, yellow landmark
    icons); lane bar removed. Battery and guidance level (hands) top right.
  - 3D landmarks: Gemelli and flower kiosk as yellow low-poly models with a soft glow (three.js), replacing the orange
    buildings.
  - S1 redone: no timeline, video still, Central screen freely explorable (Where to? → Calmer / Fastest → info, 3D
    junction previews, preferences → Start). Reset S1 button on the Control.

- **28/11/2026** – Music at 70% in normal moments (before 100%); focus 10% and voice 20% unchanged.
- **27/11/2026**
  - The Control flags screens still on an old version of the page (cause of the wrong lines in S2: the Windshield
    opened before the update played the new lines from S1's old file).
  - Pages reload themselves when a project file changes: a Windshield opened before an update played the new lines
    from the old file (in S2 you heard «exit the parking lot…» cut off). Navigator voice always at 100%. S4: music
    down from 0:22, before entering the intersection.
  - Music at 10% in focus moments and at 20% when the voice speaks outside them, with a gradual fade starting 1 s
    before the line. 4 voice lines replaced with the new ones (`voice-fixes.mp3`): S2 0:40 and 0:49, S3 1:22, S4 0:37.
    S3: the car is at 45.458414, 9.156215 at 1:07 (not 1:17).
  - README updated and reorganised.
  - Deleted `windshield-720p.mp4` (the long video S1–S3 are cut from): no longer needed by the prototype.
  - References reorganised: no more `timeline.json`. One file per scenario (`data/scenarios/S1–S4.json`) with the
    moments in time order (step, car position in coordinates, voice, music, notes), `data/settings.json` for the shared
    settings, list of voice lines next to each audio file. The server builds the pages' timeline from these and
    updates it by itself when they change. No change in order or timing.
  - Fixes: music at 30% in focus moments and under the voice; 3D buildings 40% transparent (except the highlighted
    one); Control timeline with the instruction dots instead of the steps; pausing also stops the voice. S2: Gemelli
    highlighted from 0:19, step 4 and voice at 0:55, music down from 0:13. S3: 3D and music down from 0:43, «not this
    one» at 1:10 and 1:18, no pin («Take the 4th exit»), step 3 at 1:28, end at 1:38, car re-synced with the video.
    S4: «Not here» at 0:29, music up at 1:25, end at 1:35, a single lane at the start. Release `videos-v1` deleted.
  - S4 voice (5 lines: 0:02, 0:24, 0:31, 0:37, 1:13) from `voice-s4.mp3`. Audio files renamed (`voice-s1-s3`,
    `voice-s4`) with their transcripts. Control speeds spread across the full width.
  - **Separate scenarios**: no more single timeline, each scenario has its own video (S1–S3 cut ±10 s, new S4) and
    its own times. Control: scenario choice, play/pause, step forward/back, speed 1x/2x/5x (Auto, Step by step and 10x
    removed). **New S4**: Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario, 3D map with the florist
    kiosk highlighted, 2D in Viale Ezio.
  - Public GitHub repo (`main` branch public, `dev` for work), videos on the Release with the
    `tools/get-videos.mjs` script.
  - Folders reorganised (`public/`, `tools/`), Netlify version deleted, first README.
  - Navigator voice on the Windshield, music lower while it speaks. Dings off. Audio only on the last Windshield
    opened.
  - **Mixd** page (three screens in one).
- **25/11/2026** – Car stopped at the traffic light inside Piazza Piemonte at 6:11 (old single timeline). Zoom +30% at
  complex intersections.
- **24/11/2026** – Lanes along the whole route (OpenStreetMap), car speed synced with the video log, blue line as
  wide as a lane, random music, map zoom +30%.
