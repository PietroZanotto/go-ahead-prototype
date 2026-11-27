/* Go Ahead – Control screen. Drives the shared video clock on server.mjs; Central screen and Windshield follow it. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const SCN = window.SCENARIOS;
  let TLD = null, clock = null, offset = 0, mode = 'step', speed = 'auto', dragging = null;

  const videoTime = () => (!clock ? 0 : clock.playing ? clock.t + ((Date.now() + offset - clock.at) / 1000) * clock.rate : clock.t);
  const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const duration = () => (TLD ? TLD.duration || TLD.scenarios[TLD.scenarios.length - 1].end : 1);
  const start = () => (TLD && TLD.start) || 0; // the video starts here (0:50); the timeline shows start → end
  const scenarioAt = (t) => { let s = 0; TLD.scenarios.forEach((sc, k) => { if (t >= sc.steps[0] - 1e-6) s = k; }); return s; };

  const net = window.GoAheadNet('control', (m) => {
    if (m.type !== 'clock') return;
    offset = m.serverNow - Date.now();
    clock = m.clock; mode = m.mode; speed = m.speed || 'auto';
    render();
  }, (online, counts) => {
    $('#conn').classList.toggle('on', online);
    if (!online) { $('#connText').textContent = 'Not connected (start node server.mjs)'; return; }
    if (counts) {
      const c = counts.central || 0, w = counts.windshield || 0;
      $('#connText').textContent = `Connected · ${c} central screen${c === 1 ? '' : 's'} · ${w} windshield${w === 1 ? '' : 's'}`;
    }
  });
  const send = (cmd) => net.send(cmd);

  // ───────── build
  $('#tabs').innerHTML = SCN.map((s, k) => `<button class="tab" data-k="${k}">${s.id}</button>`).join('');
  $$('.tab').forEach((t) => (t.onclick = () => send({ cmd: 'select', s: +t.dataset.k })));
  $$('#modeSeg button').forEach((b) => (b.onclick = () => send({ cmd: 'mode', mode: b.dataset.m })));
  $$('#speedSeg button').forEach((b) => (b.onclick = () => send({ cmd: 'speed', speed: b.dataset.v === 'auto' ? 'auto' : +b.dataset.v })));
  $('#prev').onclick = () => send({ cmd: 'prev' });
  $('#next').onclick = () => send({ cmd: 'next' });
  $('#play').onclick = () => send({ cmd: clock && clock.playing ? 'pause' : 'play' });

  // ───────── timeline: whole video, scenario bands + step ticks, drag or tap to jump
  fetch('data/timeline.json').then((r) => r.json()).then((t) => {
    TLD = t;
    const S0 = start(), D = duration() - S0, pct = (x) => `${((x - S0) / D) * 100}%`, len = (x) => `${(x / D) * 100}%`;
    $('#vdur').textContent = `/ ${mmss(duration())}`;
    $('#tlMarks').innerHTML = t.scenarios.map((sc, k) => {
      const band = `<div class="tl-band" style="left:${pct(sc.steps[0])};width:${len(sc.end - sc.steps[0])}"><span>${sc.id}</span></div>`;
      const ticks = sc.steps.map((st, i) => `<button class="tl-step" style="left:${pct(st)}" data-t="${st}" title="${sc.id} · step ${i + 1} · ${mmss(st)}"></button>`).join('');
      return band + ticks;
    }).join('');
    $$('.tl-step').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); send({ cmd: 'seek', t: +b.dataset.t }); }));
    render();
  });
  const tl = $('#tl');
  const timeFromEvent = (e) => { const r = tl.getBoundingClientRect(); return start() + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (duration() - start()); };
  tl.addEventListener('pointerdown', (e) => { if (e.target.classList.contains('tl-step')) return; dragging = timeFromEvent(e); tl.setPointerCapture(e.pointerId); render(); });
  tl.addEventListener('pointermove', (e) => { if (dragging == null) return; dragging = timeFromEvent(e); render(); });
  const release = () => { if (dragging == null) return; send({ cmd: 'seek', t: Math.round(dragging * 10) / 10 }); dragging = null; };
  tl.addEventListener('pointerup', release);
  tl.addEventListener('pointercancel', () => { dragging = null; render(); });

  function render() {
    if (!TLD) return;
    const t = dragging != null ? dragging : videoTime(), D = duration();
    $('#vtime').textContent = mmss(t);
    const playing = !!(clock && clock.playing);
    $('#speed').textContent = playing ? `x${clock.rate}` : 'paused';
    $('#speed').classList.toggle('fast', playing && clock.rate > 1);
    $('#play').textContent = playing ? '❚❚' : '▶';
    $$('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
    $$('#speedSeg button').forEach((b) => b.classList.toggle('on', String(b.dataset.v) === String(speed)));
    const f = Math.max(0, Math.min(1, (t - start()) / (D - start()))) * 100;
    $('#tlFill').style.width = `${f}%`;
    $('#tlHead').style.left = `${f}%`;
    const s = scenarioAt(t);
    $$('.tab').forEach((el, k) => el.classList.toggle('active', k === s));
  }
  setInterval(render, 200);

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowLeft' || k === ' ') e.preventDefault();
    if (k >= '1' && k <= String(SCN.length)) send({ cmd: 'select', s: +k - 1 });
    else if (k === 'ArrowRight') send({ cmd: 'next' });
    else if (k === 'ArrowLeft') send({ cmd: 'prev' });
    else if (k === ' ') send({ cmd: clock && clock.playing ? 'pause' : 'play' });
    else if (k === 'm' || k === 'M') send({ cmd: 'mode', mode: mode === 'auto' ? 'step' : 'auto' });
  });
})();
