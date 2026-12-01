# Video del parabrezza

Un video per scenario: **Start.mp4, S1.mp4, S2.mp4, S3.mp4, S4.mp4**, più la versione smart glasses di S1–S4
(**S1-smart.mp4 … S4-smart.mp4**, `smartVideo` nei file degli scenari) (1280×720; vedi `public/data/scenarios/*.json → video`).

Non sono nella repo (GitHub accetta file fino a 100 MB). Scaricali con:

    node tools/get-videos.mjs

oppure a mano dalla Release «videos-v2» della repo
(https://github.com/PietroZanotto/go-ahead-prototype/releases/tag/videos-v2) e mettili in questa cartella. Nella Release hanno ancora i vecchi nomi
(S1.mp4 = Start.mp4, S2.mp4 = S1.mp4, S3.mp4 = S2.mp4, S4.mp4 = S3.mp4, S5.mp4 = S4.mp4): lo script li rinomina da solo.

Start–S2 sono tagliati dal video lungo del parabrezza (10 s prima del primo step, 10 s dopo la fine dello scenario);
S3 è un video a parte; S4 è tagliato dal video lungo (1054–1174 s) (Via Buonarroti → Piazzale Giulio Cesare → Viale Ezio → Viale Belisario).
