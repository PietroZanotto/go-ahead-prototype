// Go Ahead – sound of the demo: music, navigator voice and dings. It plays on the Control (the device in the presenter's
// hands), not on the Windshield. Only one Control plays it: the one where "Sound" was last turned on (server.mjs →
// state.soundId); the others stay silent.
//
// GoAheadSound() → { update({ clock, offset, s }), setOwner(bool), unlock(), get running() }
//   update   – the shared clock and the selected scenario (every clock message from the server)
//   setOwner – true on the Control that plays the sound
//   unlock   – call inside a tap: browsers only allow sound after the page has been touched
window.GoAheadSound = function GoAheadSound() {
  'use strict';
  let clock = null, offset = 0, curS = null, tl = null, owner = false, dingUntil = 0;
  const now = () => Date.now() + offset;
  const videoTime = () => (!clock ? 0 : clock.playing ? clock.t + ((now() - clock.at) / 1000) * clock.rate : clock.t);
  const SC = () => tl.scenarios[curS];

  // Web Audio: once resumed by one tap it can play any time after (also on iPad Safari); HTML audio is the fallback.
  const ding = new Audio('sound/ding.mp3');
  ding.preload = 'auto';
  let actx = null, buf = null;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    fetch('sound/ding.mp3').then((r) => r.arrayBuffer())
      .then((a) => new Promise((ok, ko) => actx.decodeAudioData(a, ok, ko))).then((b) => { buf = b; }).catch(() => {});
  } catch { actx = null; }
  const running = () => !!actx && actx.state === 'running';

  function playDing() {
    if (!owner) return;
    dingUntil = performance.now() + ((tl && tl.music && tl.music.dingHold) || 1.6) * 1000; // the music steps aside
    try {
      if (running() && buf) { const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); src.start(); return; }
      ding.muted = false; ding.currentTime = 0; ding.play().catch(() => {});
    } catch { /* ignore */ }
  }

  // ───────── music: random songs while a scenario plays (from scenarios[].music.start, e.g. Navigation start after the
  // Start button). Quieter at the difficult junctions (scenarios[].music.focus), under every ding and under the voice.
  // Settings in data/settings.json → music, moments in data/scenarios/*.json; songs = every file in sound/song.
  const music = new Audio();
  music.preload = 'auto';
  let songs = [], order = [], idx = 0, started = false, mGain = null, lastVol = -1, fails = 0;
  if (actx) {
    try { mGain = actx.createGain(); mGain.gain.value = 0; actx.createMediaElementSource(music).connect(mGain).connect(actx.destination); } catch { mGain = null; }
  }
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function newOrder() { const last = order[idx]; order = shuffle(songs); if (order.length > 1 && order[0] === last) order.push(order.shift()); idx = 0; music.src = order[0]; }
  function nextSong() {
    if (!songs.length) return;
    idx += 1;
    if (idx >= order.length) newOrder(); else music.src = order[idx];
    music.play().catch(() => {});
  }
  window.__music = { el: music, gain: () => (mGain ? mGain.gain.value : music.volume), song: () => decodeURIComponent(order[idx] || '') }; // for checking from the console
  music.addEventListener('ended', nextSong);
  music.addEventListener('playing', () => { fails = 0; });
  music.addEventListener('error', () => { if (++fails < 5) nextSong(); });
  fetch('/songs').then((r) => r.json()).then((list) => { songs = list; if (songs.length) newOrder(); }).catch(() => {});
  function setVol(vol, fade) {
    if (Math.abs(vol - lastVol) < 0.005) return;
    lastVol = vol;
    if (mGain) { const g = mGain.gain, at = actx.currentTime; g.cancelScheduledValues(at); g.setValueAtTime(g.value, at); g.setTargetAtTime(vol, at, fade / 3); }
    else music.volume = Math.max(0, Math.min(1, vol)); // fallback (iOS ignores it, but there Web Audio works)
  }
  function musicTick(t) {
    const M = tl.music, SM = SC().music || { start: 0, focus: [] };
    if (!M || !songs.length) return;
    const inDrive = t >= SM.start - 1e-6 && t < SC().duration - 0.3;
    const want = inDrive && clock.playing && owner; // the music goes with the car: it stops whenever the video stops
    if (want && !started) { started = true; music.currentTime = 0; music.play().catch(() => {}); }
    else if (want && music.paused && !music.ended) music.play().catch(() => {});
    else if (!want && !music.paused) music.pause();
    if (t < SM.start - 1 && started) { started = false; music.pause(); newOrder(); } // back before the start: a new random order
    // focus moments (scenarios[].music.focus): down to M.focus. Voice outside them: down to M.voice, starting
    // M.voiceLead (1 s) before the line (only at 1x, the only speed where the voice plays).
    const focus = (SM.focus || []).some(([a, b]) => t >= a && t < b);
    const lead = M.voiceLead != null ? M.voiceLead : 1;
    const voiceSoon = clock.rate <= 1.01 && (SC().voice || []).some((c) => t >= c[0] - lead && t < c[0] + (c[2] - c[1]));
    let k = focus ? (M.focus != null ? M.focus : 0.1) : voiceSoon || performance.now() < voiceUntil ? (M.voice != null ? M.voice : 0.2) : (M.normal != null ? M.normal : 1);
    if (performance.now() < dingUntil) k = Math.min(k, M.dingDuck != null ? M.dingDuck : 0.3);
    setVol(want ? (M.volume != null ? M.volume : 0.7) * k : 0, M.fade || 0.5);
  }

  // ───────── navigator voice: pieces of each scenario's recording (scenarios[].voiceFile), each played at its time in
  // the scenario (scenarios[].voice). Only at 1x. Pausing stops the line and Play goes on from the same word; jumping
  // elsewhere cuts it.
  const vBufs = {}; // voice file → decoded audio
  let vSrc = null, vGain = null, voiceUntil = 0, vFired = null, vClip = -1, vPaused = -1;
  if (actx) { try { vGain = actx.createGain(); vGain.connect(actx.destination); } catch { vGain = null; } }
  function stopVoice() { if (vSrc) { try { vSrc.stop(); } catch { /* already over */ } vSrc = null; } voiceUntil = 0; vClip = -1; }
  function playVoice([, from, to, , file], k, skip = 0) { // skip = seconds into the line (resuming after a pause)
    const b = vBufs[file || SC().voiceFile]; // a line recorded again comes from its own file
    if (!b || !vGain || !running() || !owner || skip >= to - from - 0.05) return;
    stopVoice();
    vGain.gain.value = 1; // the navigator voice is always at 100%
    const src = actx.createBufferSource(); src.buffer = b; src.connect(vGain);
    src.start(0, from + skip, to - from - skip);
    src.onended = () => { if (vSrc === src) { vSrc = null; voiceUntil = 0; vClip = -1; } };
    vSrc = src; vClip = k; voiceUntil = performance.now() + (to - from - skip) * 1000;
    window.__voice.last = { file: file || SC().voiceFile, from, to };
  }
  window.__voice = { playing: () => performance.now() < voiceUntil, play: (i) => playVoice(SC().voice[i], i) }; // for checking from the console
  function voiceTick(t, jumped) {
    const clips = SC().voice || [];
    if (!vFired || jumped) { // after a jump: lines before here count as said, the ones from here on are still to come
      if (jumped) stopVoice();
      vPaused = -1;
      vFired = clips.map((c) => c[0] < t - 0.05);
    }
    if (!clock.playing) { if (vSrc) { vPaused = vClip; stopVoice(); } return; } // paused: remember the line
    if (vPaused >= 0) { // Play again: go on with the same line from where the video is now
      const c = clips[vPaused], k = vPaused; vPaused = -1;
      if (c && t >= c[0] && clock.rate <= 1.01) playVoice(c, k, t - c[0]);
    }
    clips.forEach((c, k) => {
      if (vFired[k] || t < c[0] - 1e-6) return;
      vFired[k] = true;
      if (t < c[0] + 1 && clock.rate <= 1.01) playVoice(c, k); // passed at 2x/5x (or long ago): skipped
    });
  }

  fetch('data/timeline.json').then((r) => r.json()).then((t) => {
    tl = t;
    if (!actx) return;
    for (const f of new Set(t.scenarios.flatMap((sc) => [sc.voiceFile, ...(sc.voice || []).map((c) => c[4])]).filter(Boolean))) {
      fetch(f).then((r) => r.arrayBuffer()).then((a) => new Promise((ok, ko) => actx.decodeAudioData(a, ok, ko)))
        .then((b) => { vBufs[f] = b; }).catch(() => {});
    }
  }).catch(() => {});

  // runs on animation frames and on a timer, so dings also work when the page isn't repainting
  let lastS = null, lastT = null;
  function tick() {
    if (!clock || !tl || curS == null || !tl.scenarios[curS]) return;
    const t = videoTime(), s = curS, sc = SC();
    const newScenario = lastS != null && s !== lastS;
    const jumped = newScenario || (lastT != null && Math.abs(t - lastT) > (clock.playing ? 0.25 * clock.rate + 0.3 : 0.05));
    // confirmation ding (scenarios[].dings), only while playing forward; all off while dingsOn is false
    if (!jumped && lastT != null && t > lastT && sc.dings && tl.dingsOn !== false) for (const d of sc.dings) if (lastT < d - 1e-6 && t >= d - 1e-6) playDing();
    // for the voice only a real move counts as a jump (pausing shifts the time by a few hundredths of a second)
    voiceTick(t, newScenario || (lastT != null && (Math.abs(t - lastT) > 1 || t < lastT - 0.3)));
    lastS = s; lastT = t;
    musicTick(t);
  }
  (function raf() { requestAnimationFrame(raf); tick(); })();
  setInterval(tick, 100);

  function unlock() {
    if (actx && actx.state !== 'running') actx.resume().catch(() => {});
    if (actx) { try { const s = actx.createBufferSource(); s.buffer = actx.createBuffer(1, 1, 22050); s.connect(actx.destination); s.start(); } catch { /* ignore */ } } // a silent blip keeps iOS happy
    // iOS: an audio element must be started once inside a tap before it can play later on its own
    if (songs.length && music.paused) music.play().then(() => { if (!started) { music.pause(); music.currentTime = 0; } }).catch(() => {});
    if (!running()) { ding.muted = true; ding.play().then(() => { ding.pause(); ding.currentTime = 0; ding.muted = false; }).catch(() => { ding.muted = false; }); }
  }

  return {
    update(m) { clock = m.clock; offset = m.offset; curS = m.s; },
    setOwner(on) {
      if (on === owner) return;
      owner = on;
      if (!owner) { stopVoice(); if (!music.paused) music.pause(); setVol(0, 0.1); }
      else vFired = null; // lines already passed stay silent
    },
    unlock,
    get running() { return running(); },
  };
};
