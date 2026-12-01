/* Go Ahead – Control screen. Drives the shared clock on server.mjs; Central screen and Windshield follow it.
   One scenario at a time (each has its own clip): choose the scenario, play/pause, jump between its steps, speed.
   Start (route choice) has no timeline: it is explored on the Central screen, and here there is only a Reset button.
   Theme (Dark / Light) applies to the Central screen and to this page. Windshield: Normal / Smart glasses (state.smart),
   switchable in the middle of a scenario. Sound (music, voice, dings) plays here, on the Control where Sound is on. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const SCN = window.SCENARIOS;
  let TLD = null, clock = null, offset = 0, cur = 0, speed = 1, dragging = null, built = -1, theme = 'dark', smart = false, myId = null, soundId = null;
  const sound = window.GoAheadSound();

  const videoTime = () => (!clock ? 0 : clock.playing ? clock.t + ((Date.now() + offset - clock.at) / 1000) * clock.rate : clock.t);
  const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const sc = () => TLD && TLD.scenarios[cur];
  const duration = () => (sc() ? sc().duration : 1);
  const stepAt = (t) => { let i = 0; sc().steps.forEach((x, k) => { if (t >= x - 1e-6) i = k; }); return i; };

  const net = window.GoAheadNet('control', (m) => {
    if (m.type === 'hello') { myId = m.id; return; }
    if (m.type !== 'clock') return;
    offset = m.serverNow - Date.now();
    clock = m.clock; cur = m.s || 0; speed = m.speed || 1;
    theme = m.theme || 'dark'; smart = !!m.smart; soundId = m.soundId ?? null;
    sound.update({ clock, offset, s: cur });
    sound.setOwner(myId != null && soundId === myId);
    document.documentElement.dataset.theme = theme;
    render();
  }, (online, counts) => {
    $('#conn').classList.toggle('on', online);
    if (!online) { $('#connText').textContent = 'Not connected (start node server.mjs)'; return; }
    if (counts) {
      const c = counts.central || 0, w = counts.windshield || 0;
      const old = counts.stale ? ` · ⚠ ${counts.stale} screen${counts.stale === 1 ? '' : 's'} on an old version: reload ${counts.stale === 1 ? 'it' : 'them'}` : '';
      $('#connText').textContent = `Connected · ${c} central screen${c === 1 ? '' : 's'} · ${w} windshield${w === 1 ? '' : 's'}${old}`;
    }
  });
  const send = (cmd) => net.send(cmd);

  // ───────── build
  $('#tabs').innerHTML = SCN.map((s, k) => `<button class="tab" data-k="${k}">${s.id}</button>`).join('');
  $$('.tab').forEach((t) => (t.onclick = () => send({ cmd: 'select', s: +t.dataset.k })));
  $$('#speedSeg button').forEach((b) => (b.onclick = () => send({ cmd: 'speed', speed: +b.dataset.v })));
  $('#prev').onclick = () => send({ cmd: 'prev' });
  $('#next').onclick = () => send({ cmd: 'next' });
  $('#play').onclick = () => send({ cmd: clock && clock.playing ? 'pause' : 'play' });
  $('#reset').onclick = () => send({ cmd: 'reset' });
  $$('#themeSeg button').forEach((b) => (b.onclick = () => send({ cmd: 'theme', theme: b.dataset.t })));
  $$('#smartSeg button').forEach((b) => (b.onclick = () => send({ cmd: 'smart', on: b.dataset.v === '1' })));
  // Sound: on here (this Control becomes the one that plays it, any other goes quiet) or off
  $('#sound').onclick = () => { const mine = soundId === myId; if (!mine) sound.unlock(); send({ cmd: 'sound', id: mine ? null : myId }); };
  addEventListener('pointerdown', () => { if (soundId === myId) sound.unlock(); }, { passive: true }); // keeps the browser's sound allowed
  const interactive = () => !!(sc() && sc().interactive);

  // ───────── timeline of the selected scenario: step ticks, drag or tap to jump
  function buildMarks() {
    const D = duration();
    $('#vdur').textContent = `/ ${mmss(D)}`;
    $('#scName').textContent = SCN[cur] ? SCN[cur].name : '';
    // a dot wherever the navigator voice says something (scenarios[].voice); tap one to jump there
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    $('#tlMarks').innerHTML = (sc().voice || []).map((c) => `<button class="tl-dot" style="left:${(c[0] / D) * 100}%" data-t="${c[0]}" title="${mmss(c[0])} · ${esc(c[3] || '')}"></button>`).join('');
    $$('.tl-dot').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); send({ cmd: 'seek', t: +b.dataset.t }); }));
    built = cur;
  }
  fetch('data/timeline.json').then((r) => r.json()).then((t) => { TLD = t; render(); });
  const tl = $('#tl');
  const timeFromEvent = (e) => { const r = tl.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration(); };
  tl.addEventListener('pointerdown', (e) => { if (e.target.closest('.tl-dot')) return; dragging = timeFromEvent(e); tl.setPointerCapture(e.pointerId); render(); });
  tl.addEventListener('pointermove', (e) => { if (dragging == null) return; dragging = timeFromEvent(e); render(); });
  const release = () => { if (dragging == null) return; send({ cmd: 'seek', t: Math.round(dragging * 10) / 10 }); dragging = null; };
  tl.addEventListener('pointerup', release);
  tl.addEventListener('pointercancel', () => { dragging = null; render(); });

  function render() {
    if (!TLD) return;
    if (built !== cur) buildMarks();
    const free = interactive(); // Start: no timeline, only Reset
    $('#startBlock').hidden = !free;
    for (const id of ['#stepBlock', '#tlBlock', '#speedBlock']) $(id).hidden = free;
    $$('#themeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.t === theme));
    $$('#smartSeg button').forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === smart));
    $('#smartNote').textContent = sc() && !sc().smartVideo ? '· this scenario has no smart-glasses video' : '· switch at any moment, the video goes on';
    const mine = myId != null && soundId === myId, other = soundId != null && !mine;
    const sb = $('#sound');
    sb.classList.toggle('on', mine); sb.classList.toggle('other', other);
    sb.querySelector('.ms').textContent = mine ? 'volume_up' : 'volume_off';
    sb.querySelector('span').textContent = mine ? (sound.running ? 'Sound on' : 'Sound on · tap to allow') : other ? 'Sound on another Control' : 'Sound off';
    $$('.tab').forEach((el, k) => el.classList.toggle('active', k === cur));
    if (free) return;
    const D = duration(), t = Math.min(D, dragging != null ? dragging : videoTime());
    $('#vtime').textContent = mmss(t);
    const playing = !!(clock && clock.playing);
    $('#speed').textContent = playing ? `x${clock.rate}` : 'paused';
    $('#speed').classList.toggle('fast', playing && clock.rate > 1);
    $('#play').textContent = playing ? '❚❚' : '▶';
    $$('#speedSeg button').forEach((b) => b.classList.toggle('on', +b.dataset.v === speed));
    const f = Math.max(0, Math.min(1, t / D)) * 100;
    $('#tlFill').style.width = `${f}%`;
    $('#tlHead').style.left = `${f}%`;
    const i = stepAt(t);
    $('#stepNow').textContent = `Step ${i + 1} / ${sc().steps.length}`;
    $$('.tl-dot').forEach((b) => b.classList.toggle('past', +b.dataset.t <= t));
    $$('.tab').forEach((el, k) => el.classList.toggle('active', k === cur));
  }
  setInterval(render, 200);

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft' || k === ' ') e.preventDefault();
    // 0 = Navigation start, 1–4 = S1–S4 (the key is the number in the scenario's name)
    const byKey = /^[0-9]$/.test(k) ? SCN.findIndex((s) => (k === '0' ? s.interactive : s.id === `S${k}`)) : -1;
    if (byKey >= 0) send({ cmd: 'select', s: byKey });
    else if (k === 'ArrowRight') send({ cmd: 'next' });
    else if (k === 'ArrowLeft') send({ cmd: 'prev' });
    else if (k === ' ') send({ cmd: clock && clock.playing ? 'pause' : 'play' });
    else if (k === 'r' || k === 'R') send({ cmd: 'reset' });
    else if (k === 'g' || k === 'G') send({ cmd: 'smart', on: !smart });
    else if (k === 't' || k === 'T') send({ cmd: 'theme', theme: theme === 'dark' ? 'light' : 'dark' });
  });
})();
