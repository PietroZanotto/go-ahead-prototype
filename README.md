# Go Ahead · prototipo di navigatore per l'auto

Prototipo del progetto **Go Ahead** (Politecnico di Milano, FDS): un navigatore che aiuta il guidatore nelle
intersezioni difficili di Milano. Quattro scenari, ognuno con il suo video reale del parabrezza, scorrono
sincronizzati con lo schermo centrale dell'auto, che mostra mappa, istruzioni, corsie, punti di riferimento, e con
la voce del navigatore. Tutto è guidato da un pannello di controllo per le demo.

L'aspetto segue il file Figma «Design System», sezione **FINAL**: colori con un solo significato ciascuno, tema scuro
(principale) e chiaro, font Figtree, icone Material Symbols Rounded, card delle istruzioni e punti di riferimento in
3D. I colori sono variabili CSS in `public/css/tokens.css`.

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
| **Control** | `/control` | Pannello per la demo: scelta dello scenario (**Start** = Navigation start, poi S1–S4), play/pausa, step precedente/successivo, timeline dello scenario (trascinabile) con un puntino per ogni indicazione della voce (tocca un puntino per saltarci), velocità 1x/2x/5x, **Windshield: Normal / Smart glasses** (si può cambiare in qualsiasi momento, anche a metà scenario), tema **Dark / Light** (vale per Central screen e Control). In Start al posto di play, step, timeline e velocità c'è solo **Reset**. In alto a destra il pulsante **Sound**: musica, voce e ding suonano dal Control (vedi «Audio»). Tasti: `0` Navigation start, `1–4` S1–S4, `←/→` step, `spazio` play/pausa, `G` smart glasses sì/no, `R` reset, `T` tema. |
| **Central screen** | `/central-screen` | Lo schermo centrale dell'auto (1180×820, come i frame Figma / iPad Pro 11"): mappa (3D nelle intersezioni, punti di riferimento gialli in 3D), card dell'istruzione in alto a sinistra, card del tempo in basso a sinistra, batteria e livello di guida (L1–L3, tocca per cambiarlo) in alto a destra. In Start si naviga liberamente. |
| **Windshield** | `/windshield` | Il video del parabrezza a tutto schermo, senza suono. Con **Smart glasses** acceso sul Control mostra il video registrato con gli smart glasses (da S1 a S4; Start non ce l'ha). **Tap to start** compare solo se il browser non fa partire il video da solo. |
| **Mixd** | `/mixd` | Le tre schermate in una: Control a sinistra, Windshield in alto a destra, Central screen in basso a destra. Pulsante «Full screen» in basso a sinistra. |

Il Windshield non suona più: con più Control aperti (per esempio il Mixd più un telefono) suona solo quello dove è
stato acceso **Sound** per ultimo.

## Gli scenari

| | Durata | Dove | Cosa mostra |
|---|---|---|---|
| **Start** (Navigation start) | libera | Partenza (Via del Burchiello) | Scelta del percorso, **da esplorare liberamente sul Central screen**, senza timeline (vedi sotto) |
| **S1** | 1:21 | Piazza Piemonte | Biforcazioni con le corsie, rotonda in 3D, punto di riferimento: le due torri (i Gemelli) gialle in 3D |
| **S2** | 1:38 | Piazzale De Agostini | Rotonda in 3D, «Take 4th exit»; la voce dice quali uscite non sono quella giusta |
| **S3** | 1:35 | Via Buonarroti → P.le Giulio Cesare → Viale Ezio → Viale Belisario | Mappa 3D nella piazza con il chiosco dei fiori giallo in 3D, svolta a destra dopo il chiosco, avviso pedoni in Viale Ezio, mappa di nuovo piatta |
| **S4** | 2:00 | Via Ghisleri → Viale Papiniano → P.le Cantore → Corso Genova | **Cambio di corsia**: «Move left» per tempo, l'auto passa dalla corsia centrale a quella di sinistra, poi entra nella corsia di svolta che si apre; svolta a sinistra al semaforo in 3D; il messaggio di Marco resta in attesa fino alla fine |

### Navigation start · scelta del percorso (libera)
Navigation start (scheda **Start** sul Control) non ha una timeline: il video del parabrezza resta fermo sul primo fotogramma, niente musica né voce, e sul
Control c'è solo il tasto **Reset**. Sul Central screen si tocca tutto, come nei frame Figma:

1. **Where to?** – ricerca, Home / Work / Charging, recenti: tocca **Latterie 1952**.
2. **Scelta del percorso** – Calmer (verde acqua, suggerito) e Fastest (blu): tocca una card per sceglierla.
   Il tasto ⓘ apre il riepilogo del percorso; in quello di Fastest gli incroci sono toccabili e aprono
   l'**anteprima** dell'incrocio: una mini mappa 3D vera (con le torri gialle a Piazza Piemonte). Anche i pallini degli
   incroci sulla mappa aprono l'anteprima.
3. **Adjust** – preferenze del percorso (interruttori e tempo extra; non cambiano i percorsi).
4. **Start** (il tasto) – la vista di guida all'inizio del percorso scelto, con la prima istruzione.

**Reset** (Control, o tasto `R`) riporta tutti i Central screen a «Where to?».

- **Cosa succede** in ogni step (testi, istruzioni, corsie, telecamera, 3D, punti di riferimento):
  `public/js/scenarios.js`, gli step in ordine.
- **Quando succede** (step, posizione dell'auto, voce, musica): un file per scenario, `public/data/scenarios/Start.json`
  … `S4.json` (vedi «I file degli scenari»).
- Nelle intersezioni (S1–S4) la mappa è zoommata del 30% in più e diventa 3D: gli edifici grigi (all'80%) e i punti
  di riferimento salgono da terra in 1,6 s con un movimento morbido, e riscendono quando la mappa torna piatta (`BUILDING_OPACITY` e `setRise` in `public/js/app.js`). Il punto di
  riferimento evidenziato è un modello 3D giallo low-poly (Gemelli: corpo, gradino, torretta ottagonale, cupola,
  lanterna; chiosco: corpo, tetto, tenda inclinata, insegna) con un alone morbido: `public/js/landmarks3d.js`
  (three.js), sulle impronte reali di OpenStreetMap.
- **Card dell'istruzione** (Figma FINAL → cards): icona della manovra (o disegno della rotonda con l'angolo vero
  dell'uscita), distanza che scende mentre l'auto si avvicina, azione, relazione («after the») e punto di riferimento
  con la sua icona gialla. Si cambia con una dissolvenza di 200 ms. Niente più barra delle corsie: le corsie sono
  disegnate sulla strada.
- S3 è un tragitto a sé, non fa parte del percorso di Start: il suo tratto (`stretches.s4` in `routes.json`, segnato
  `standalone`) viene da `tools/build-s4.mjs`; il chiosco del fiorista è l'edificio OSM 994897552
  (`LANDMARKS.florist` in `scenarios.js`).

### S4 · cambio di corsia (Viale Papiniano → Corso Genova)
È lo S4 della prima versione, rifatto con il nuovo stile. Il tratto (`stretches.s5`, `tools/build-s5.mjs`) è un pezzo
del percorso Fastest (da 3184 m), quindi la linea blu continua lungo il resto del viaggio. Video: 1054–1174 s del
video lungo (2:00, 10 s prima della prima frase della voce). Voce: `voice-s4.mp3` (4 frasi: 0:10 «move over to the
left lane», 0:32 «move over to the left lane again… take the turn», 0:44 «you'll be entering the ZTL, Area C», 1:43
«now turn left», quando scatta il verde); la musica scende a 0:09, un secondo prima della prima.

| Step | Tempo | Cosa succede |
|---|---|---|
| 1 | 0:16 | Card «Move left» (icona di cambio corsia con la linea tratteggiata); media nascosti; arriva un messaggio di Marco, trattenuto (campanella) |
| 2 | 0:29 | A 0:28 l'auto passa dalla corsia centrale a quella di sinistra delle 3: la card passa a «Turn left · at the traffic light» |
| 3 | 0:38 | Si apre la 4ª corsia, quella di svolta, sul lato sinistro (la carreggiata si allarga solo a sinistra); a 0:40 l'auto ci entra; mappa 3D; «Turn left · onto Corso Genova» |
| 4 | 0:46 | Fermo al rosso nella corsia di svolta fino a 1:43, poi svolta a sinistra |
| 5 | 1:54 | Su Corso Genova: mappa piatta, tornano media e ETA, il messaggio di Marco viene mostrato |

La corsia dell'auto è scritta in `realLaneKeys` (in `scenarios.js`: `[metri, corsia contando da sinistra]`): tra due
punti cambia corsia in modo morbido; fuori da quei punti torna alla corsia di destra.

## Come funziona

### Scenari separati, un solo orologio
Ogni scenario è **un video a sé** (`public/video/Start.mp4` … `S4.mp4`) con i suoi tempi, che partono da 0.
`server.mjs` tiene lo scenario scelto e **un orologio condiviso** sul tempo di quel video (`{t, at, playing, rate}`)
e li manda a tutte le schermate con Server-Sent Events (`/events`). Il Control manda i comandi con `POST /cmd`
(`select | next | prev | play | pause | level | seek | speed | theme | reset`). Ogni schermata calcola da sola il
tempo corrente, quindi video, mappa e audio restano allineati. Start è segnato `"interactive": true`: il suo orologio
resta fermo a 0 (play, step e seek non fanno nulla).

- **Scegli lo scenario** sul Control: si carica dall'inizio, in pausa. Cambiando scenario le schermate fanno una
  dissolvenza al nero.
- **Play/pausa** in qualsiasi momento; **step precedente/successivo** salta tra gli step (in pausa resta in pausa).
- **Velocità** 1x, 2x o 5x. Alla fine dello scenario (`end`) si ferma.
- Start–S2 e S4 sono tagliati dal video lungo del parabrezza (originale `VID_20261119_165137_00_046.mp4`, nella cartella
  `viedo` accanto al progetto), da **10 s prima del primo step a 10 s dopo la fine** dello scenario (S4: 1054–1174 s,
  1280×720, H.264); S3 è un video a parte, già tagliato.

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

### Mappa degli scenari (carreggiate vere)
In S1–S4 le strade non vengono dalla mappa di base: `tools/build-roads.mjs` scarica da OpenStreetMap le strade
attorno a ogni tratto (320 m tutt'intorno) e le salva in `public/data/roads.json`, una sezione per scenario. Ogni
carreggiata è disegnata larga quanto la strada vera (corsie × 3,2 m, o la larghezza OSM), con le linee tratteggiate
tra le corsie; marciapiedi, passi carrai e parcheggi sono esclusi. Le strisce pedonali (al 50%) sono solo quelle sul
percorso dello scenario e negli incroci vicini (entro 30 m dal percorso, `NEAR_ROUTE`), dritte di traverso alla strada
e lunghe esattamente quanto la carreggiata. Dove OSM non dice quante corsie ci sono si usa un valore per tipo di
strada (`DEFAULT_LANES` nello script); le correzioni prese dai video sono in `LANE_OVERRIDES` (S3: Via Buonarroti a
una corsia, in entrambe le carreggiate, prima di Piazzale Giulio Cesare; S4: 3 corsie su Viale Papiniano e
Piazzale Cantore, 4 dal punto in cui si apre la corsia di svolta, a 244 m; OSM lì non ha il numero di corsie). Con
`SPLITS` una strada si taglia in due in un punto del percorso; con `shift` una correzione sposta la strada di lato
(la corsia di svolta di S4 si apre solo a sinistra). Start usa ancora la mappa di base.

Su queste strade l'auto sta al centro della **corsia di destra** della carreggiata su cui si trova (al centro della
strada solo dove c'è una corsia sola e dentro le rotonde), con un cambio di corsia morbido. Le corsie fatte a mano
(S1, `laneKeys` / `ROUTE_LANES` in `scenarios.js`) hanno la precedenza; in S4 la corsia è scelta con
`realLaneKeys` (vedi sopra). La traiettoria dell'auto (e della linea blu) è levigata su ±12 m (`carPath` in
`app.js`), così gli incroci si percorrono in curva e non con uno spigolo; l'icona dell'auto punta nella direzione in
cui si muove davvero.

### Corsie
- Alle intersezioni di S1: corsie disegnate a mano (`ROUTE_LANES` in `scenarios.js`).
- Nel resto delle strade: numero di corsie da OpenStreetMap, in `public/data/lanes.json` (generato da
  `tools/build-lanes.mjs`). Dove OSM sbaglia si spengono con `NO_OSM_LANES` in `scenarios.js` (per esempio l'inizio
  di S3, a una corsia).
- L'auto sceglie la corsia da sola (a sinistra prima di una svolta a sinistra, a destra prima di una a destra).

### Audio (sul Control)
Musica, voce e ding suonano **dal Control** (`public/js/sound.js`), non più dal Windshield. Si attivano con il
pulsante **Sound** in alto a destra del Control: il tocco serve anche al browser per permettere il suono. Suona un solo
Control alla volta, l'ultimo dove è stato acceso Sound (gli altri mostrano «Sound on another Control»); se quel Control
si chiude, il suono si spegne. Volumi e ding in `public/data/settings.json`; i momenti nei file degli scenari.

- **Voce** – registrazioni in `public/sound/audio/`: `voice-start-s2.mp3` (Start–S2), `voice-s3.mp3` (S3), `voice-s4.mp3` (S4) e
  `voice-fixes.mp3` (frasi registrate di nuovo). Accanto a ognuna un `.txt` con la trascrizione. Le frasi di ogni
  scenario sono elencate in `voice-start-s2.json` / `voice-s3.json` / `voice-s4.json` (id `v01`…, dove iniziano e finiscono nel file);
  una frase con `"audio": "voice-fixes.mp3"` viene da quel file e `replaces` dice quale frase vecchia sostituisce.
  I momenti `voice` degli scenari usano quegli id. La voce è **sempre al 100%**. Le frasi suonano solo a 1x. In pausa
  la voce si ferma e con Play riprende dalla stessa parola.
- **Musica** – casuale da `public/sound/song/` mentre lo scenario va avanti (in Start dal momento `music: start`). Si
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
| cambiare testi e istruzioni degli step | `public/js/scenarios.js` → `ui.instruction` (`icon`, `title`, `rel`, `what`, `lm`, `at` = metri della manovra) |
| cambiare un colore | `public/css/tokens.css` (interfaccia) e `PAL` / `UI` in `public/js/app.js` (mappa) |
| cambiare gli incroci e le anteprime di Start | `public/js/scenarios.js` → `JUNCTIONS` |
| cambiare forma o colori dei punti di riferimento 3D | `public/js/landmarks3d.js` |
| non disegnare corsie OSM sbagliate | `public/js/scenarios.js` → `NO_OSM_LANES` |
| cambiare lo zoom nelle intersezioni | `public/js/app.js` → `JUNCTION_BOOST` |

### Come dare le correzioni
Il modo più semplice è una riga per momento, con il minuto del video **dello scenario** (quello che mostra il
Control):

```
S2 · 0:44 → l'auto è qua 45.458612, 9.156319, ferma fino a 0:48
S2 · 1:10 → parte «Mm... not this one»
S3 · 1:25 → la musica torna su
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
│   ├── build-routes.mjs      percorsi Fastest / Calm e tratti di S1–S2 → data/routes.json, areac.geojson
│   ├── build-s4.mjs          tratto di S3 (Buonarroti → Giulio Cesare → Ezio → Belisario) → data/routes.json
│   ├── build-s5.mjs          tratto di S4 (Ghisleri → Papiniano → Cantore → Corso Genova), dal percorso Fastest → data/routes.json
│   ├── build-buildings.mjs   edifici 3D con altezze realistiche → data/buildings.geojson
│   ├── build-lanes.mjs       corsie da OpenStreetMap → data/lanes.json
│   ├── build-roads.mjs       carreggiate, corsie e strisce pedonali di S1–S4 → data/roads.json
│   └── get-videos.mjs        scarica i video dalla Release GitHub in public/video/
└── public/                 tutto ciò che il browser vede (servito da server.mjs)
    ├── index.html            home: scelta del ruolo
    ├── control.html          Control
    ├── central-screen.html   Central screen
    ├── windshield.html       Windshield (video normale / smart glasses, senza suono)
    ├── mixd.html             le tre schermate insieme
    ├── preview-routes.html   pagina di controllo dei percorsi (sviluppo)
    ├── css/                  tokens.css (colori, font, icone del design system), style.css (Central screen), control.css (home e Control)
    ├── img/                  hands-l3.svg (icona del livello di guida, dal Figma)
    ├── js/
    │   ├── app.js            Central screen: mappa, telecamera, auto, corsie, interfaccia, Start navigabile
    │   ├── landmarks3d.js    punti di riferimento 3D gialli con alone (three.js)
    │   ├── control.js        Control
    │   ├── net.js            collegamento al server (eventi in arrivo, comandi in uscita)
    │   ├── sound.js          musica, voce e ding (suonano dal Control)
    │   └── scenarios.js      contenuto degli step, punti di riferimento, incroci di Start, corsie a mano, livelli di guida
    ├── data/
    │   ├── settings.json     impostazioni comuni: velocità, volumi, ding
    │   ├── scenarios/        Start.json … S4.json: video, fine e momenti di ogni scenario
    │   ├── routes.json       geometria dei percorsi e dei tratti degli scenari
    │   ├── lanes.json        corsie da OpenStreetMap
    │   ├── roads.json        strade di S1–S4 (carreggiate, corsie, strisce pedonali)
    │   ├── buildings.geojson edifici 3D
    │   └── areac.geojson     perimetro Area C
    ├── sound/
    │   ├── ding.mp3
    │   ├── song/             musica (file mp3/m4a/wav, letti in automatico; non nella repo)
    │   └── audio/            voce: voice-start-s2, voice-s3, voice-s4 (.mp3, .txt, .json frasi) e voice-fixes (.mp3, .txt: frasi rifatte)
    └── video/                Start.mp4 … S4.mp4 e S1-smart.mp4 … S4-smart.mp4 (smart glasses), non nella repo, vedi Releases
```

Per rigenerare i dati (servono internet; usano OpenStreetMap, OSRM e Overpass):

```bash
node tools/build-routes.mjs
node tools/build-s4.mjs
node tools/build-s5.mjs
node tools/build-buildings.mjs
node tools/build-lanes.mjs
node tools/build-roads.mjs
```

## Repo e branch

- **`main`**: la versione pubblica, quella che le persone scaricano e usano.
- **`dev`**: il branch su cui lavoriamo. Si committa su `dev`; per pubblicare si unisce `dev` in `main` e si fa push
  di entrambi.
- Non sono nella repo: i video (`public/video/*.mp4`, allegati alla Release `videos-v2`) e la musica
  (`public/sound/song/`, brani commerciali).
- Se cambia un video: si carica nella Release (`gh release upload videos-v2 public/video/<file> --clobber`) e, se è
  un file nuovo, lo si aggiunge a `FILES` in `tools/get-videos.mjs`. Attenzione: nella Release i video hanno ancora i
  vecchi nomi (`S1.mp4` = Navigation start, `S2.mp4` = S1, … `S5.mp4` = S4); `FILES` dice quale nome locale
  corrisponde a quale file della Release.

## Registro delle modifiche

- **01/12/2026** – **Smart glasses**: per ogni scenario da S1 a S4 c'è un secondo video del parabrezza, registrato con
  gli smart glasses (`public/video/S1-smart.mp4` … `S4-smart.mp4`, dai file S22/s32/s42/s52 della cartella «smart
  glasses»; `smartVideo` nei file degli scenari). Sul Control l'interruttore **Windshield: Normal / Smart glasses**
  (tasto `G`) li scambia in qualsiasi momento: il Windshield tiene caricati i due video e mostra il nuovo solo quando è
  allo stesso secondo, quindi lo scenario continua senza salti. **Il suono ora esce dal Control**: musica, voce e ding
  sono in `public/js/sound.js`, si accendono con il pulsante **Sound** in alto a destra del Control (suona solo
  l'ultimo Control dove è stato acceso); il Windshield è solo video. Da caricare nella Release: i 4 video smart.

- **01/12/2026** – **Scenari rinominati**: il vecchio S1 (scelta del percorso) ora è **Navigation start** (scheda
  «Start», file `Start.json` / `Start.mp4`), e gli altri quattro diventano S1–S4 (S2→S1 Piazza Piemonte, S3→S2
  P.le D'Agostini, S4→S3 P.le Giulio Cesare, S5→S4 cambio di corsia). Rinominati i file degli scenari, i video e le
  voci (`voice-start-s2`, `voice-s3`, `voice-s4`). Control: schede Start · S1 · S2 · S3 · S4, tasti `0` = Navigation
  start e `1–4` = S1–S4, tasto **Reset**. I tratti in `routes.json` / `roads.json` tengono i vecchi nomi (S1 → `s2`,
  S2 → `s3`, S3 → `s4`, S4 → `s5`). Nella Release i video hanno ancora i vecchi nomi: `tools/get-videos.mjs` li
  scarica e li salva con i nuovi. Le voci del registro qui sotto usano la numerazione di allora.

- **01/12/2026** – Curve più morbide: la traiettoria dell'auto e della linea blu è levigata (`carPath`) e l'icona
  segue la direzione reale del movimento. In S5 la svolta a sinistra dopo il semaforo non sembra più un giro su se
  stessa (prima la corsia di svolta, 6,4 m dentro la curva, faceva tornare indietro il percorso nello spigolo).

- **01/12/2026** – S5: frasi della voce tutte 8 s prima («now turn left» sul verde, 1:43); il video ora parte 10 s
  prima della prima frase (1054 s del video lungo, durata 2:00): gli altri momenti sono spostati di +14 s.

- **01/12/2026** – S5: voce nuova (`voice-s5.mp3`, 4 frasi a 0:04, 0:26, 0:38, 1:37, con trascrizione e `.json`);
  musica giù da 0:03.

- **30/11/2026** – S5: il video parte 8 s dopo (1068 s del video lungo, durata 1:46; tutti i tempi −8 s). Prima frase
  della voce a 0:10 (era 0:18 nel video di prima) e musica giù solo un secondo prima (0:09).

- **30/11/2026** – S5: primo cambio di corsia a 0:22, corsia di svolta che si apre a 0:32 (sulla mappa la carreggiata
  si allarga lì, solo a sinistra: `SPLITS` e `shift` in `tools/build-roads.mjs`), l'auto ci entra a 0:34; il video
  finisce a 1:54 (`S5.mp4` ritagliato, 97 MB).

- **30/11/2026** – **Nuovo S5: cambio di corsia** (lo S4 della prima versione) con il nuovo stile: video tagliato dal
  video lungo (1060–1200 s → `public/video/S5.mp4`), voce (v41–v43), tratto dal percorso Fastest
  (`tools/build-s5.mjs`), carreggiate vere da OSM con 3 corsie su Viale Papiniano e 4 a Piazzale Cantore
  (`LANE_OVERRIDES`), corsia dell'auto con `realLaneKeys`, card «Move left», edifici 3D anche attorno a Piazzale
  Cantore. Control: le schede degli scenari stanno su una riga, tasti `1–5`. Da caricare nella Release:
  `S5.mp4`.

- **30/11/2026** – S4: una corsia sola anche nella carreggiata parallela di Via Buonarroti (opzione `parallel` in
  `LANE_OVERRIDES`).

- **30/11/2026** – Edifici 3D all'80% di opacità.

- **30/11/2026** – Chiosco dei fiori 1,5 volte più grande e più vicino alla strada (`scale`, `nearRoad` in
  `LANDMARKS.florist`). Sulle strade vere l'auto sta nella corsia di destra: S3 prima e dopo la rotonda, S4 dopo
  l'incrocio. S4: Via Buonarroti a una corsia sola prima dell'incrocio.

- **30/11/2026** – S2: l'auto resta nella corsia di destra fino a 0:21 e passa a sinistra prima della rotonda
  (`laneKeys` in `scenarios.js`). Carreggiate vere, corsie e strisce pedonali anche in S3 e S4
  (`tools/build-roads.mjs` → `data/roads.json`, al posto dello script solo per S2).

- **30/11/2026** – Edifici 3D al 70%, salita più fluida (1,6 s, senza scatti all'inizio e alla fine). S2: strisce
  pedonali al 50%, dritte di traverso alla strada e mai fuori dalla carreggiata, solo sul percorso e negli incroci vicini.

- **30/11/2026** – Mappa di S2 rifatta come lo screenshot di riferimento: carreggiate larghe come quelle vere, corsie
  tratteggiate, strisce pedonali, isola centrale della rotonda, niente marciapiedi (dati OSM, `build-s2-roads.mjs`).
- **30/11/2026** – Edifici 3D al 50% di opacità (i punti di riferimento gialli restano pieni). Passando da 2D a 3D gli
  edifici e i punti di riferimento salgono da terra (1,1 s); tornando in 2D riscendono.

- **29/11/2026** – Nuovo stile dal Figma «Design System» → FINAL, per Central screen e Control:
  - Tema scuro e chiaro (tasto Dark / Light sul Control), font Figtree, icone Material Symbols Rounded, colori con un
    solo significato (blu = il nostro percorso, verde acqua = alternativo, giallo = punti di riferimento,
    arancione = solo avvisi veri, niente rosso). Schermo 1180×820 come i frame Figma.
  - Card dell'istruzione e card del tempo come da specifica (distanza che scende dal vivo, disegno della rotonda,
    icone gialle dei punti di riferimento); tolta la barra delle corsie. Batteria e livello di guida (mani) in alto a
    destra.
  - Punti di riferimento in 3D: Gemelli e chiosco dei fiori come modelli gialli low-poly con alone morbido
    (three.js), al posto degli edifici arancioni.
  - S1 rifatto: nessuna timeline, video fermo, Central screen navigabile liberamente (Where to? → Calmer / Fastest →
    info, anteprime 3D degli incroci, preferenze → Start). Tasto Reset S1 sul Control.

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
