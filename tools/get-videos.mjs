// Download the windshield videos from the GitHub Release into public/video/.
// Usage (from inside the project folder):  node tools/get-videos.mjs
//
// The videos are not in the repository (GitHub accepts files up to 100 MB): they are attached to the Release.
// Files already downloaded (same size) are skipped, so it is safe to run it again.

import { createWriteStream } from 'node:fs';
import { stat, mkdir, rename, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const REPO = 'PietroZanotto/go-ahead-prototype';
const TAG = 'videos-v2';
// one clip per scenario: name here → name on the Release (the Release still uses the old numbering, S1 = Navigation start)
const FILES = { 'Start.mp4': 'S1.mp4', 'S1.mp4': 'S2.mp4', 'S2.mp4': 'S3.mp4', 'S3.mp4': 'S4.mp4', 'S4.mp4': 'S5.mp4',
  'S1-smart.mp4': 'S1-smart.mp4', 'S2-smart.mp4': 'S2-smart.mp4', 'S3-smart.mp4': 'S3-smart.mp4', 'S4-smart.mp4': 'S4-smart.mp4' }; // smart glasses
const DIR = new URL('../public/video/', import.meta.url);

await mkdir(DIR, { recursive: true });
for (const [name, remote] of Object.entries(FILES)) {
  const url = `https://github.com/${REPO}/releases/download/${TAG}/${remote}`;
  const dest = new URL(name, DIR), part = new URL(name + '.part', DIR);
  const res = await fetch(url);
  if (!res.ok) { console.error(`✗ ${name}: download failed (${res.status}) – ${url}`); process.exitCode = 1; continue; }
  const size = Number(res.headers.get('content-length')) || 0;
  try { if ((await stat(dest)).size === size) { console.log(`✓ ${name} already here`); await res.body.cancel(); continue; } } catch { /* not there yet */ }
  console.log(`↓ ${name} (${(size / 1e6).toFixed(0)} MB)…`);
  let done = 0, last = 0;
  const body = Readable.fromWeb(res.body);
  body.on('data', (c) => {
    done += c.length;
    const pct = size ? Math.floor((done / size) * 100) : 0;
    if (pct >= last + 10) { last = pct - (pct % 10); process.stdout.write(`  ${last}%\n`); }
  });
  try { await pipeline(body, createWriteStream(part)); await rename(part, dest); console.log(`✓ ${name}`); }
  catch (e) { await rm(part, { force: true }); console.error(`✗ ${name}: ${e.message}`); process.exitCode = 1; }
}
