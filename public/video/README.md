# Windshield videos

One video per scenario, 1280×720 (see `video` and `smartVideo` in `public/data/scenarios/*.json`):

| File | Scenario | Name on the Release |
|---|---|---|
| `Start.mp4` | Navigation start | `S1.mp4` |
| `S1.mp4` | S1 · Piazza Piemonte | `S2.mp4` |
| `S2.mp4` | S2 · P.le D'Agostini | `S3.mp4` |
| `S3.mp4` | S3 · P.le Giulio Cesare | `S4.mp4` |
| `S4.mp4` | S4 · Viale Papiniano, lane change | `S5.mp4` |
| `S1-smart.mp4` … `S4-smart.mp4` | the same drives through the smart glasses | same name |

They are not in the repo (GitHub accepts files up to 100 MB). Download them with:

    node tools/get-videos.mjs

or by hand from the repo's «videos-v2» Release
(https://github.com/PietroZanotto/go-ahead-prototype/releases/tag/videos-v2) and put them in this folder with the
names in the first column (the script renames them by itself).

Start, S1, S2 and S4 are cut from the long windshield video (10 s before the first step, 10 s after the end of the
scenario; S4: 1054–1174 s); S3 is a separate video (Via Buonarroti → Piazzale Giulio Cesare → Viale Ezio → Viale
Belisario). The smart-glasses clips have the same length and timing as the normal ones.
