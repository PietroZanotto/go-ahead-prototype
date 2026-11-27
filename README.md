# Go Ahead · prototipo di navigatore per l'auto

Prototipo del progetto **Go Ahead** (Politecnico di Milano, FDS): un navigatore che aiuta il guidatore nelle
intersezioni difficili di Milano. Un video reale del parabrezza (un tragitto da Via del Burchiello a Corso Genova)
scorre sincronizzato con lo schermo centrale dell'auto, che mostra mappa, istruzioni, corsie, punti di riferimento
e la voce del navigatore. Tutto è guidato da un pannello di controllo per le demo.

Si usa **in locale**, con un piccolo server Node senza dipendenze.

---

## Scaricare e usare il prototipo

Repo: **https://github.com/PietroZanotto/go-ahead-prototype**

1. Installa [Node.js](https://nodejs.org) (versione 18 o più recente).
2. Scarica la repo: pulsante verde **Code → Download ZIP** (poi estrai lo zip), oppure
   `git clone https://github.com/PietroZanotto/go-ahead-prototype.git`
3. Scarica i video (circa 1,1 GB) dentro `public/video/`:
   ```bash
   node tools/get-videos.mjs
   ```
   I video non sono nella repo (GitHub accetta file fino a 100 MB): sono allegati alla
   [Release «videos-v1»](https://github.com/PietroZanotto/go-ahead-prototype/releases/tag/videos-v1).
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

Serve Node 18 o più recente. Mappa e librerie (MapLibre, turf, font) arrivano da internet, quindi serve una connessione
(pochi MB: il video e l'audio sono file locali).

### Demo con un solo computer
Collega al Mac uno schermo HDMI e l'iPad (Sidecar, anche via cavo) come **schermi estesi**, poi apri tre finestre
del browser: Control sul Mac, Windshield sullo schermo HDMI, Central screen sull'iPad, ognuna a tutto schermo.
Tutto gira sul Mac, quindi i dispositivi non devono essere in rete.

Dopo aver modificato `public/data/timeline.json` o `server.mjs` **riavvia il server** (legge la timeline solo
all'avvio). Per le altre modifiche basta ricaricare le pagine.

## Le schermate

Dalla home (`/`) si sceglie il ruolo del dispositivo:

| Pagina | Indirizzo | Cosa fa |
|---|---|---|
| **Control** | `/control` | Pannello per la demo: scenari S1–S4, Step by step / Auto, Prev / Play / Next, velocità, timeline del video trascinabile. Tasti: `1–4` scenario, `←/→` step, `spazio` play/pausa, `M` modalità. |
| **Central screen** | `/central-screen` | Lo schermo centrale dell'auto (1280×720): mappa 3D, istruzioni, corsie, ETA, livello di guida (L1–L3). |
| **Windshield** | `/windshield` | Il video del parabrezza a tutto schermo. È l'unico dispositivo che suona: musica e voce del navigatore. Al primo avvio tocca **Tap to start** per attivare l'audio. |
| **Mixd** | `/mixd` | Le tre schermate in una: Control a sinistra, Windshield in alto a destra, Central screen in basso a destra. Pulsante «Full screen» in basso a sinistra. |

Se ci sono più Windshield aperti (per esempio il Mixd più un Windshield separato) l'audio suona solo sull'ultimo
aperto; gli altri mostrano «Sound plays on another Windshield».

## Come funziona

### Un solo orologio per tutti
`server.mjs` tiene **un orologio condiviso** sul tempo del video (`{t, at, playing, rate}`) e lo manda a tutte le
schermate con Server-Sent Events (`/events`). Il Control manda i comandi con `POST /cmd`
(`select | next | prev | play | pause | mode | level | seek | speed`). Ogni schermata calcola da sola il tempo
corrente dall'orologio, quindi video, mappa e audio restano allineati.

- **Velocità Auto:** x1 dentro gli scenari, x5 nei tratti tra uno scenario e l'altro.
- **Step by step:** il video si ferma a ogni step e aspetta Next. **Auto:** va avanti da solo.
- Il video parte da 0:50 (`start` nella timeline): la parte prima viene saltata.

Altri indirizzi del server: `/status` (stato, schermi collegati, indirizzi Wi-Fi), `/songs` (elenco della musica).

### Gli scenari
Definiti in `public/js/scenarios.js` (testi, istruzioni, corsie, telecamera di ogni step) e sincronizzati col
video in `public/data/timeline.json`.

| | Dove | Tema |
|---|---|---|
| **S1** | Partenza | Scelta del percorso (Calmer / Fastest) e avvio della navigazione |
| **S2** | Piazza Piemonte | Biforcazioni, rotonda, punto di riferimento (i Gemelli) |
| **S3** | P.le De Agostini | Rotonda, «segui il pin» fino alla 4ª uscita |
| **S4** | Viale Papiniano → Corso Genova | Cambi di corsia e svolta a sinistra |

Nelle intersezioni complesse (S2–S4) il Central screen è zoommato del 30% in più.

### Posizione dell'auto
L'auto sul Central screen segue il video grazie ai punti `drive` della timeline: coppie
`[secondo del video, metri lungo il percorso]` prese dal log del video (fermate, semafori, svolte). Tra un punto e
l'altro il movimento è interpolato in modo morbido (non torna mai indietro, resta ferma alle fermate).
Per correggere un punto in cui l'auto non coincide col video si cambia la coppia relativa.

### Corsie
- Alle intersezioni degli scenari: corsie disegnate a mano (`ROUTE_LANES` in `scenarios.js`).
- Nel resto del percorso: numero di corsie da OpenStreetMap, in `public/data/lanes.json` (generato da `tools/build-lanes.mjs`).
- L'auto sceglie la corsia da sola (a sinistra prima di una svolta a sinistra, ecc.).

### Audio (sul Windshield)
Tutte le impostazioni sono in `public/data/timeline.json`:

- **`voice`** – la voce del navigatore. Un'unica registrazione (`public/sound/audio/`) divisa in pezzi:
  ogni riga di `clips` è `[secondo del video, da, a, testo]` e suona quel pezzo del file a quel momento.
  I tempi dei pezzi vengono da `public/sound/audio/trascrizione.txt`. Le frasi suonano solo a velocità x1:
  durante i salti a x5 vengono saltate (con **Speed 1x** sul Control si sentono tutte).
- **`music`** – musica casuale da `public/sound/song/` dall'avvio della navigazione alla fine. Si ferma quando
  si ferma il video, si abbassa nelle intersezioni difficili (`critical`, in base al livello di guida) e scende
  alla metà mentre parla la voce (`voice.musicDuck`). Per aggiungere canzoni basta metterle nella cartella.
- **`dings`** – suono di conferma (`public/sound/ding.mp3`). **Ora disattivati** (`dingsOn: false`); la lista
  dei tempi è conservata.

## Struttura delle cartelle

```
MVP screen/
├── README.md               questo file
├── server.mjs              server locale: pagine, orologio condiviso, comandi
├── tools/                  script Node per rigenerare i dati (non servono per usare il prototipo)
│   ├── build-routes.mjs      percorsi Fastest / Calm e tratti degli scenari → data/routes.json, areac.geojson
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
    │   └── scenarios.js      contenuto degli scenari, punti di riferimento, corsie a mano, livelli di guida
    ├── data/
    │   ├── timeline.json     tempi del video: step, posizione dell'auto, musica, voce, ding
    │   ├── routes.json       geometria dei percorsi e dei tratti degli scenari
    │   ├── lanes.json        corsie da OpenStreetMap
    │   ├── buildings.geojson edifici 3D
    │   └── areac.geojson     perimetro Area C
    ├── sound/
    │   ├── ding.mp3
    │   ├── song/             musica (file mp3/m4a/wav, letti in automatico)
    │   └── audio/            voce del navigatore + trascrizione.txt
    └── video/                video del parabrezza, non nella repo (vedi Releases):
                                windshield-720p.mp4 (usato), windshield-new-720p.mp4 (nuovo, da integrare)
```

Per rigenerare i dati (servono internet; usano OpenStreetMap, OSRM e Overpass):

```bash
node tools/build-routes.mjs
node tools/build-buildings.mjs
node tools/build-lanes.mjs
```

## Modifiche frequenti

| Voglio… | Dove |
|---|---|
| spostare uno step nel tempo | `timeline.json → scenarios[].steps` (secondi del video) |
| correggere dove si trova l'auto in un momento | `timeline.json → drive` |
| spostare una frase della voce | `timeline.json → voice.clips` (primo numero) |
| cambiare volumi musica / voce | `timeline.json → music`, `voice` |
| riattivare i ding | `timeline.json → "dingsOn": true` |
| cambiare testi e istruzioni degli step | `public/js/scenarios.js` |
| cambiare lo zoom nelle intersezioni | `public/js/app.js → JUNCTION_BOOST` |

Ricorda: dopo aver toccato `timeline.json` riavvia il server.

## Repo e branch

- **`main`**: la versione pubblica, quella che le persone scaricano e usano.
- **`dev`**: il branch su cui lavoriamo. Ogni tanto lo uniamo a `main` e facciamo push.
- Non sono nella repo: i video (`public/video/*.mp4`, allegati alla Release `videos-v1`) e la musica (`public/sound/song/`).
- Lavoro quotidiano: si committa su `dev`; per pubblicare si unisce `dev` in `main` e si fa push di entrambi.
- Se cambia un video: si carica nella Release (`gh release upload videos-v1 public/video/<file> --clobber`)
  e, se è un file nuovo, lo si aggiunge a `FILES` in `tools/get-videos.mjs`.

## Registro delle modifiche

- **27/11/2026** – Repo pubblica su GitHub (branch `main` pubblico, `dev` per il lavoro), video nella Release `videos-v1` con lo script `tools/get-videos.mjs`. Nuovo video `windshield-new-720p.mp4` (1:42, 1280×720) aggiunto, da integrare.

- **27/11/2026** – Cartelle riorganizzate (`public/`, `tools/`), versione Netlify eliminata, README.
- **27/11/2026** – Voce del navigatore sul Windshield (43 frasi con i minutaggi del video), musica più bassa mentre parla. Ding disattivati. Audio solo sull'ultimo Windshield aperto.
- **27/11/2026** – Pagina **Mixd** (tre schermate in una). S2 step 4 spostato a 6:39.
- **25/11/2026** – Auto ferma al semaforo dentro Piazza Piemonte a 6:11. Zoom +30% nelle intersezioni complesse.
- **24/11/2026** – Corsie lungo tutto il percorso (OpenStreetMap), velocità dell'auto sincronizzata col log del video, linea blu larga come una corsia, video da 0:50, musica casuale, zoom della mappa +30%.
