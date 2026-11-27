// Go Ahead – real-time link to server.mjs (Server-Sent Events in, POST out).
// GoAheadNet(role, onMessage, onStatus) → { send(cmd), get online() }
// If the page is not served by server.mjs (e.g. python http.server), send() falls back to handling the
// command locally, so a single screen still works on its own.
const PAGE_VERSION = 3; // reported to the server (/status), to see which version each open screen runs
window.GoAheadNet = function GoAheadNet(role, onMessage, onStatus = () => {}) {
  let online = false, rev = null;
  const status = (on, extra) => { online = on; onStatus(on, extra); };

  function connect() {
    let es;
    try { es = new EventSource(`/events?role=${encodeURIComponent(role)}&v=${PAGE_VERSION}`); } catch { status(false); return; }
    es.onopen = () => status(true);
    es.onerror = () => status(false); // EventSource reconnects by itself
    es.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      // a project file changed on the server (code, data, voice lines): reload so this screen isn't running old stuff
      if (m.rev) { if (rev == null) rev = m.rev; else if (m.rev !== rev) { location.reload(); return; } }
      if (m.type === 'presence') onStatus(true, m.counts);
      onMessage(m);
    };
  }

  async function send(cmd) {
    if (online) {
      try {
        const r = await fetch('/cmd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
        if (r.ok) return; // the server broadcasts it back to everyone, this screen included
      } catch { /* fall through */ }
    }
    onMessage({ type: 'cmd', local: true, ...cmd });
  }

  connect();
  return { send, get online() { return online; } };
};
