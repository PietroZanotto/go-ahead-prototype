// Go Ahead – real-time link to server.mjs (WebSocket in, POST out; Server-Sent Events as a fallback).
// GoAheadNet(role, onMessage, onStatus) → { send(cmd), get online() }
// If the page is not served by server.mjs (e.g. python http.server), send() falls back to handling the
// command locally, so a single screen still works on its own.
const PAGE_VERSION = 6; // reported to the server (/status), to see which version each open screen runs
window.GoAheadNet = function GoAheadNet(role, onMessage, onStatus = () => {}) {
  let online = false, rev = null;
  const status = (on, extra) => { online = on; onStatus(on, extra); };

  // WebSocket (doesn't take one of the browser's 6 connections per server, see server.mjs); Server-Sent Events only
  // where WebSocket is missing. Both reconnect by themselves.
  const handle = (data) => {
    let m; try { m = JSON.parse(data); } catch { return; }
    // a project file changed on the server (code, data, voice lines): reload so this screen isn't running old stuff
    if (m.rev) { if (rev == null) rev = m.rev; else if (m.rev !== rev) { location.reload(); return; } }
    if (m.type === 'presence') onStatus(true, m.counts);
    onMessage(m);
  };
  const query = `role=${encodeURIComponent(role)}&v=${PAGE_VERSION}`;
  function connect() {
    if (!window.WebSocket) { connectSSE(); return; }
    let ws;
    try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${query}`); } catch { status(false); setTimeout(connect, 1500); return; }
    ws.onopen = () => status(true);
    ws.onmessage = (e) => handle(e.data);
    ws.onclose = () => { status(false); setTimeout(connect, 1000); };
  }
  function connectSSE() {
    let es;
    try { es = new EventSource(`/events?${query}`); } catch { status(false); return; }
    es.onopen = () => status(true);
    es.onerror = () => status(false); // EventSource reconnects by itself
    es.onmessage = (e) => handle(e.data);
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
