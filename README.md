# Go Ahead · prototipo di navigatore per l'auto

Prototipo del progetto **Go Ahead** (Politecnico di Milano, FDS): un navigatore che aiuta il guidatore nelle
intersezioni difficili di Milano. Quattro scenari, ognuno con il suo video reale del parabrezza, scorrono
sincronizzati con lo schermo centrale dell'auto, che mostra mappa, istruzioni, corsie, punti di riferimento, e con
la voce del navigatore. Tutto è guidato da un pannello di controllo per le demo.

Si usa **in locale**, con un piccolo server Node senza dipendenze.

---

## Scaricare e usare il prototipo

Repo: **https://github.com/PietroZanotto/go-ahead-prototype**

1. Installa [Node.js](https://nodejs.org) (versione 18 o più recente).
2. Scarica la repo: pulsante verde **Code → Download ZIP** (poi estrai lo zip), oppure
   `git clone https://github.com/PietroZanotto/go-ahead-prototype.git`
3. Scarica i video degli scenari (circa 275 MB) dentro `public/video/`:
   ```bash
   node tools/get-videos.mjs
   ```
   I video non sono nella repo (GitHub accetta file fino a 100 MB): sono allegati alla
   [Release «videos-v2»](https://github.com/PietroZanotto/go-ahead-prototype/releases/tag/videos-v2).
   In alternativa scaricali da lì a mano e mettili in `public/video/`.
4. (Facoltativo) Metti dei file musicali `.mp3` in `public/sound/song/`: suonano durante la guida.
5. Avvia il server come spiegato sotto e apri http://localhost:8765.

## Avvio

Dalla cartella del progetto:

```bash
node server.mjs
```

- Su questo Mac: **http://localhost:8765**
- Altri dispositivi sulla stessa Wi-Fi: l'indirizzo che il server stampa all'avvio (compare anche in fondo alla home)
- Per fermarlo: `Ctrl+C`
- Solo questo Mac: `HOST=127.0.0.1 node server.mjs` · altra porta: `PORT=8080 node server.mjs`

Mappa e librerie (MapLibre, turf, font) arrivano da internet, quindi serve una connessione (pochi MB: video e
audio sono file locali).

Quando cambia un file del progetto (pagine, script, dati, frasi della voce) **le pagine aperte si ricaricano da
sole** entro un paio di secondi, così nessuno schermo resta con la versione vecchia (sul Windshield va ritoccato
«Tap to start» se il browser lo chiede). Il server va riavviato solo dopo aver modificato `server.mjs` o `lib/`.
Se uno schermo è rimasto con una versione vecchia della pagina (aperto prima di un aggiornamento), il Control lo
segnala: «⚠ N screens on an old version: reload them» → ricaricalo a mano una volta.

### Demo con un solo computer
Collega al Mac uno schermo HDMI e l'iPad (Sidecar, anche via cavo) come **schermi estesi**, poi apri tre finestre
del browser: Control sul Mac, Windshield sullo schermo HDMI, Central screen sull'iPad, ognuna a tutto schermo.
Tutto gira sul Mac, quindi i dispositivi non devono essere in rete. In alternativa la pagina **Mixd** mostra tutte e
tre le schermate su un solo schermo.

## Le schermate

Dalla home (`/`) si sceglie il ruolo del dispositivo:

| Pagina | Indirizzo | Cosa fa |
|---|---|---|
| **Control** | `/control` | Pannello per la demo: scelta dello scenario (S1–S4), play/pausa, step precedente/successivo, timeline dello scenario (trascinabile) con un puntino per ogni indicazione della voce (tocca un puntino per saltarci), velocità 1x/2x/5x. Tasti: `1–4` scenario, `←/→` step, `spazio` play/pausa. |
| **Central screen** | `/central-screen` | Lo schermo centrale dell'auto (1280×720): mappa (3D nelle intersezioni), istruzioni, corsie, tempo e distanza, livello di guida (L1–L3). |
| **Windshield** | `/windshield` | Il video del parabrezza a tutto schermo. È l'unico dispositivo che suona: musica e voce del navigatore. Al primo avvio tocca **Tap to start** per attivare l'audio. |
| **Mixd** | `/mixd` | Le tre schermate in una: Control a sinistra, Windshield in alto a destra, Central screen in basso a destra. Pulsante «Full screen» in basso a sinistra. |

Se ci sono più Windshield aperti (per esempio il Mixd più un Windshield separato) l'audio suona solo sull'ultimo
aperto; gli altri mostrano «Sound plays on another Windshield».

## Gli scenari

| | Durata | Dove | Cosa mostra |
|---|---|---|---|
| **S1** | 0:36 | Partenza (Via del Burchiello) | Scelta del percorso (Calmer / Fastest) e avvio della navigazione |
| **S2** | 1:21 | Piazza Piemonte | Biforcazioni con le corsie, rotonda in 3D, punto di riferimento: le due torri (i Gemelli) in arancione |
| **S3** | 1:38 | Piazzale De Agostini | Rotonda in 3D, «Take the 4th exit»; la voce dice quali uscite non sono quella giusta |
| **S4** | 1:35 | Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario | Mappa 3D nella piazza con il chiosco del fiorista «Piante e Fiori» in arancione, svolta a destra dopo il fiorista, mappa di nuovo piatta in Viale Ezio |

- **Cosa succede** in ogni step (testi, istruzioni, corsie, telecamera, 3D, punti di riferimento):
  `public/js/scenarios.js`, gli step in ordine.
- **Quando succede** (step, posizione dell'auto, voce, musica): un file per scenario, `public/data/scenarios/S1.json`
  … `S4.json` (vedi «I file degli scenari»).
- Nelle intersezioni (S2–S4) la mappa è zoommata del 30% in più. In 3D gli edifici sono trasparenti al 40%, tranne
  il punto di riferimento evidenziato (pieno, arancione).
- S4 è un tragitto a sé, non fa parte del percorso di S1: il suo tratto (`stretches.s4` in `routes.json`, segnato
  `standalone`) viene da `tools/build-s4.mjs`; il chiosco del fiorista è l'edificio OSM 994897552
  (`LANDMARKS.florist` in `scenarios.js`).

## Come funziona

### Scenari separati, un solo orologio
Ogni scenario è **un video a sé** (`public/video/S1.mp4` … `S4.mp4`) con i suoi tempi, che partono da 0.
`server.mjs` tiene lo scenario scelto e **un orologio condiviso** sul tempo di quel video (`{t, at, playing, rate}`)
e li manda a tutte le schermate con Server-Sent Events (`/events`). Il Control manda i comandi con `POST /cmd`
(`select | next | prev | play | pause | level | seek | speed`). Ogni schermata calcola da sola il tempo corrente,
quindi video, mappa e audio restano allineati.

- **Scegli lo scenario** sul Control: si carica dall'inizio, in pausa. Cambiando scenario le schermate fanno una
  dissolvenza al nero.
- **Play/pausa** in qualsiasi momento; **step precedente/successivo** salta tra gli step (in pausa resta in pausa).
- **Velocità** 1x, 2x o 5x. Alla fine dello scenario (`end`) si ferma.
- S1–S3 sono tagliati dal video lungo del parabrezza (originale `VID_20261119_165137_00_046.mp4`), da **10 s prima
  del primo step a 10 s dopo la fine** dello scenario; S4 è un video a parte, già tagliato.

Altri indirizzi del server: `/status` (stato, schermi collegati, indirizzi Wi-Fi), `/songs` (elenco della musica),
`/data/timeline.json` (la timeline costruita dai file degli scenari).

### I file degli scenari (i «momenti»)
Ogni `public/data/scenarios/Sx.json` ha il video, la fine (`end`), il file delle frasi della voce (`voice`) e una
**lista di momenti in ordine di tempo**, scritti come minuti:secondi del video di quello scenario:

```json
{ "t": "0:43", "step": 2, "music": "low" },
{ "t": "0:44", "car": [45.458612, 9.156319], "until": "0:48", "note": "fermo prima della rotonda" },
{ "t": "1:10", "voice": "v19", "say": "Mm... not this one." }
```

| Chiave | Significato |
|---|---|
| `step` | inizia lo step n (il suo contenuto è l'n-esimo step in `scenarios.js`) |
| `car` | dov'è l'auto: `[latitudine, longitudine]` come le prendi dal video; `until` = resta ferma fino a quel momento. In alternativa `{"m": 511}` = metri lungo il tratto |
| `voice` | la voce dice la frase con quell'id del file voce; `say` ripete il testo, solo per leggerlo |
| `music` | `start` (parte la musica), `low` (inizia un momento focus: musica al 10%), `normal` (torna su) |
| `ding` | suono di conferma (ora spenti) |
| `note` | cosa succede nel video, solo per noi |

Il server trasforma questi file nella timeline che usano le pagine (`lib/timeline.mjs`): converte le coordinate in
metri lungo la strada dello scenario. Tra un punto e l'altro l'auto si muove in modo morbido (non torna mai
indietro, resta ferma alle fermate). Se un file ha un errore (per esempio una virgola mancante), il server lo scrive
nel Terminale e continua con l'ultima versione buona.

### Corsie
- Alle intersezioni di S2: corsie disegnate a mano (`ROUTE_LANES` in `scenarios.js`).
- Nel resto delle strade: numero di corsie da OpenStreetMap, in `public/data/lanes.json` (generato da
  `tools/build-lanes.mjs`). Dove OSM sbaglia si spengono con `NO_OSM_LANES` in `scenarios.js` (per esempio l'inizio
  di S4, a una corsia).
- L'auto sceglie la corsia da sola (a sinistra prima di una svolta a sinistra, a destra prima di una a destra).

### Audio (sul Windshield)
Volumi e ding in `public/data/settings.json`; i momenti nei file degli scenari.

- **Voce** – registrazioni in `public/sound/audio/`: `voice-s1-s3.mp3` (S1–S3), `voice-s4.mp3` (S4) e
  `voice-fixes.mp3` (frasi registrate di nuovo). Accanto a ognuna un `.txt` con la trascrizione. Le frasi di ogni
  scenario sono elencate in `voice-s1-s3.json` / `voice-s4.json` (id `v01`…, dove iniziano e finiscono nel file);
  una frase con `"audio": "voice-fixes.mp3"` viene da quel file e `replaces` dice quale frase vecchia sostituisce.
  I momenti `voice` degli scenari usano quegli id. La voce è **sempre al 100%**. Le frasi suonano solo a 1x. In pausa
  la voce si ferma e con Play riprende dalla stessa parola.
- **Musica** – casuale da `public/sound/song/` mentre lo scenario va avanti (in S1 dal momento `music: start`). Si
  ferma quando si ferma il video. Il livello normale è il **70%** del massimo. Nei **momenti focus** (tra `music: low` e `music: normal`, quando si entra
  nell'incrocio) scende al **10%**; quando la voce parla fuori da quei momenti scende al **20%**, cominciando
  **1 secondo prima** della frase, in modo graduale (`music.normal`, `music.focus`, `music.voice`,
  `music.voiceLead`, `fade` in `settings.json`; `music.volume` è il massimo). Per aggiungere canzoni basta metterle nella cartella.
- **Ding** – suono di conferma (`public/sound/ding.mp3`, momenti `ding`). **Ora disattivati** (`dingsOn: false`).

## Modifiche frequenti

| Voglio… | Dove |
|---|---|
| spostare uno step nel tempo | `data/scenarios/Sx.json` → il `t` del momento con `step` |
| correggere dove si trova l'auto in un momento | `data/scenarios/Sx.json` → un momento `car` con le coordinate (e `until` se è ferma) |
| spostare una frase della voce | `data/scenarios/Sx.json` → il `t` del momento con `voice` |
| aggiungere la voce a uno scenario | audio + `.json` delle frasi in `public/sound/audio/`, poi `voice` nel file dello scenario e i momenti `voice` |
| quando la musica si abbassa | `data/scenarios/Sx.json` → momenti `music: low` / `music: normal` |
| far finire prima uno scenario | `data/scenarios/Sx.json` → `end` |
| cambiare il volume della musica | `data/settings.json` → `music` (`volume` = massimo, `normal`, `focus`, `voice`, `voiceLead`) |
| sostituire una frase della voce | nuovo audio in `public/sound/audio/`, una riga con `audio` nel `.json` delle frasi, poi il nuovo id nel momento `voice` |
| riattivare i ding | `data/settings.json` → `"dingsOn": true` |
| cambiare testi e istruzioni degli step | `public/js/scenarios.js` |
| non disegnare corsie OSM sbagliate | `public/js/scenarios.js` → `NO_OSM_LANES` |
| cambiare lo zoom nelle intersezioni | `public/js/app.js` → `JUNCTION_BOOST` |

### Come dare le correzioni
Il modo più semplice è una riga per momento, con il minuto del video **dello scenario** (quello che mostra il
Control):

```
S3 · 0:44 → l'auto è qua 45.458612, 9.156319, ferma fino a 0:48
S3 · 1:10 → parte «Mm... not this one»
S4 · 1:25 → la musica torna su
```

Ogni riga diventa (o corregge) un momento del file dello scenario.

## Struttura delle cartelle

```
MVP screen/
├── README.md               questo file
├── server.mjs              server locale: pagine, orologio condiviso, comandi
├── lib/
│   └── timeline.mjs          trasforma i file degli scenari nella timeline delle pagine
├── tools/                  script Node per rigenerare i dati (non servono per usare il prototipo)
│   ├── build-routes.mjs      percorsi Fastest / Calm e tratti di S2–S3 → data/routes.json, areac.geojson
│   ├── build-s4.mjs          tratto di S4 (Buonarroti → Giulio Cesare → Ezio → Belisario) → data/routes.json
│   ├── build-buildings.mjs   edifici 3D con altezze realistiche → data/buildings.geojson
│   ├── build-lanes.mjs       corsie da OpenStreetMap → data/lanes.json
│   └── get-videos.mjs        scarica i video dalla Release GitHub in public/video/
└── public/                 tutto ciò che il browser vede (servito da server.mjs)
    ├── index.html            home: scelta del ruolo
    ├── control.html          Control
    ├── central-screen.html   Central screen
    ├── windshield.html       Windshield (video + musica + voce)
    ├── mixd.html             le tre schermate insieme
    ├── preview-routes.html   pagina di controllo dei percorsi (sviluppo)
    ├── css/                  style.css (Central screen), control.css (home e Control)
    ├── js/
    │   ├── app.js            Central screen: mappa, telecamera, auto, corsie, interfaccia
    │   ├── control.js        Control
    │   ├── net.js            collegamento al server (eventi in arrivo, comandi in uscita)
    │   └── scenarios.js      contenuto degli step, punti di riferimento, corsie a mano, livelli di guida
    ├── data/
    │   ├── settings.json     impostazioni comuni: velocità, volumi, ding
    │   ├── scenarios/        S1.json … S4.json: video, fine e momenti di ogni scenario
    │   ├── routes.json       geometria dei percorsi e dei tratti degli scenari
    │   ├── lanes.json        corsie da OpenStreetMap
    │   ├── buildings.geojson edifici 3D
    │   └── areac.geojson     perimetro Area C
    ├── sound/
    │   ├── ding.mp3
    │   ├── song/             musica (file mp3/m4a/wav, letti in automatico; non nella repo)
    │   └── audio/            voce: voice-s1-s3, voice-s4 (.mp3, .txt, .json frasi) e voice-fixes (.mp3, .txt: frasi rifatte)
    └── video/                S1.mp4 … S4.mp4, un video per scenario (non nella repo, vedi Releases)
```

Per rigenerare i dati (servono internet; usano OpenStreetMap, OSRM e Overpass):

```bash
node tools/build-routes.mjs
node tools/build-s4.mjs
node tools/build-buildings.mjs
node tools/build-lanes.mjs
```

## Repo e branch

- **`main`**: la versione pubblica, quella che le persone scaricano e usano.
- **`dev`**: il branch su cui lavoriamo. Si committa su `dev`; per pubblicare si unisce `dev` in `main` e si fa push
  di entrambi.
- Non sono nella repo: i video (`public/video/*.mp4`, allegati alla Release `videos-v2`) e la musica
  (`public/sound/song/`, brani commerciali).
- Se cambia un video: si carica nella Release (`gh release upload videos-v2 public/video/<file> --clobber`) e, se è
  un file nuovo, lo si aggiunge a `FILES` in `tools/get-videos.mjs`.

## Registro delle modifiche

- **28/11/2026** – Musica al 70% nei momenti normali (prima 100%); focus 10% e voce 20% invariati.
- **27/11/2026**
  - Il Control segnala gli schermi rimasti con una versione vecchia della pagina (causa delle frasi sbagliate in S2:
    il Windshield aperto prima dell'aggiornamento suonava le frasi nuove dal file vecchio di S1).
  - Le pagine si ricaricano da sole quando cambia un file del progetto: un Windshield aperto prima di un
    aggiornamento suonava le frasi nuove dal file vecchio (in S2 si sentiva «exit the parking lot…» interrotta).
    Voce del navigatore sempre al 100%. S4: musica giù da 0:22, prima di entrare nell'incrocio.
  - Musica al 10% nei momenti focus e al 20% quando parla la voce fuori da quei momenti, con discesa graduale che
    inizia 1 s prima della frase. 4 frasi della voce sostituite con quelle nuove (`voice-fixes.mp3`): S2 0:40 e 0:49,
    S3 1:22, S4 0:37. S3: l'auto è al punto 45.458414, 9.156215 a 1:07 (non 1:17).
  - README aggiornato e riordinato.
  - Eliminato `windshield-720p.mp4` (il video lungo da cui sono tagliati S1–S3): non serve più al prototipo.
  - Riferimenti riordinati: niente più `timeline.json`. Un file per scenario (`data/scenarios/S1–S4.json`) con i
    momenti in ordine di tempo (step, posizione dell'auto in coordinate, voce, musica, note), `data/settings.json`
    per le impostazioni comuni, elenco delle frasi della voce accanto a ogni audio. Il server costruisce da questi la
    timeline delle pagine e si aggiorna da solo quando cambiano. Nessun cambiamento nell'ordine o nei tempi.
  - Correzioni: musica al 30% nei momenti focus e sotto la voce; edifici 3D trasparenti al 40% (tranne quello
    evidenziato); timeline del Control con i puntini delle indicazioni al posto degli step; in pausa si ferma anche la
    voce. S2: Gemelli evidenziati da 0:19, step 4 e voce a 0:55, musica giù da 0:13. S3: 3D e musica giù da 0:43,
    «not this one» a 1:10 e 1:18, niente pin («Take the 4th exit»), step 3 a 1:28, fine a 1:38, auto risincronizzata
    col video. S4: «Not here» a 0:29, musica su a 1:25, fine a 1:35, una sola corsia all'inizio. Release `videos-v1`
    eliminata.
  - Voce di S4 (5 frasi: 0:02, 0:24, 0:31, 0:37, 1:13) da `voice-s4.mp3`. File audio rinominati (`voice-s1-s3`,
    `voice-s4`) con le loro trascrizioni. Velocità del Control distribuite su tutta la larghezza.
  - **Scenari separati**: niente più timeline unica, ogni scenario ha il suo video (S1–S3 tagliati ±10 s, S4 nuovo) e
    i suoi tempi. Control: scelta scenario, play/pausa, step avanti/indietro, velocità 1x/2x/5x (tolti Auto, Step by
    step e 10x). **Nuovo S4**: Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario, mappa 3D con il
    chiosco del fiorista evidenziato, 2D in Viale Ezio.
  - Repo pubblica su GitHub (branch `main` pubblico, `dev` per il lavoro), video nella Release con lo script
    `tools/get-videos.mjs`.
  - Cartelle riorganizzate (`public/`, `tools/`), versione Netlify eliminata, primo README.
  - Voce del navigatore sul Windshield, musica più bassa mentre parla. Ding disattivati. Audio solo sull'ultimo
    Windshield aperto.
  - Pagina **Mixd** (tre schermate in una).
- **25/11/2026** – Auto ferma al semaforo dentro Piazza Piemonte a 6:11 (vecchia timeline unica). Zoom +30% nelle
  intersezioni complesse.
- **24/11/2026** – Corsie lungo tutto il percorso (OpenStreetMap), velocità dell'auto sincronizzata col log del
  video, linea blu larga come una corsia, musica casuale, zoom della mappa +30%.
