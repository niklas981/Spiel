// Gemeinsame Helfer und die Verbindung zwischen Beamer und Handys.
// Jede Nachricht läuft über zwei öffentliche MQTT-Server gleichzeitig. Fällt einer aus, reicht der andere.
const VORSCHAU = window.self !== window.top || !!window.claude || /claude/.test(location.hostname);
const LOKAL = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('b');
const SERVER = LOKAL ? LOKAL.split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const FARBEN = [['Rot', '#d92f3a'], ['Blau', '#1f6fd0'], ['Gelb', '#f0b400'], ['Grün', '#1f9a4c'], ['Orange', '#f07a1a'], ['Lila', '#8a4fd0']];
const DUNKEL = '#2a0718';
const schrift = i => i === 2 || i === 4 ? DUNKEL : '#fff';

const SYMBOLE = {
  korrigieren: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/><path d="M14.500 6l3.500 3.500"/></svg>',
  aufbau: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-width="3.4" stroke-linecap="butt" stroke-dasharray="3.6 3.4686"/><circle cx="12" cy="12" r="6.6"/><circle cx="12" cy="12" r="2.4"/></svg>',
};
// Gemeinsamer Treffpunkt aller Geräte, die denselben Link öffnen.
const LOBBY = 'lobby-' + (location.host + location.pathname.replace(/index\.html$/, '')).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const KLEIN = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const zufall = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
const merke = {
  lies(k) { try { return JSON.parse(localStorage.getItem('kw-' + k)); } catch { return null; } },
  setze(k, v) { try { localStorage.setItem('kw-' + k, JSON.stringify(v)); } catch {} },
};
function mischen(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const zahl = n => Number(n).toLocaleString('de-DE');

const hier = new Set(); // Empfänger auf derselben Seite (Testhandy)

function Netz(raum, thema, empfange, status = () => {}) {
  const basis = `kategoriewand-show/${raum}/`, gesehen = new Set(), clients = [];
  const annehmen = m => {
    if (!m || typeof m !== 'object' || gesehen.has(m.mid)) return;
    gesehen.add(m.mid);
    if (gesehen.size > 600) gesehen.delete(gesehen.values().next().value);
    empfange(m);
  };
  const lokal = { ziel: basis + thema, annehmen };
  hier.add(lokal);
  const melde = () => status(clients.some(c => c.connected));
  if (!VORSCHAU && window.mqtt) for (const url of SERVER) {
    const c = mqtt.connect(url, { reconnectPeriod: 2500, connectTimeout: 8000, keepalive: 20, clean: true, queueQoSZero: false, clientId: 'kw' + zufall(14) });
    c.on('connect', () => { c.subscribe(basis + thema, { qos: 1 }); melde(); });
    c.on('close', melde); c.on('error', () => {});
    c.on('message', (_, b) => { let m; try { m = JSON.parse(b.toString()); } catch { return; } annehmen(m); });
    clients.push(c);
  }
  return {
    sende(an, m, qos = 0) {
      const t = JSON.stringify({ ...m, mid: zufall(10) });
      for (const c of clients) if (c.connected) c.publish(basis + an, t, { qos });
      for (const l of hier) if (l.ziel === basis + an) setTimeout(() => hier.has(l) && l.annehmen(JSON.parse(t)));
    },
    zu() { hier.delete(lokal); clients.forEach(c => c.end(true)); },
  };
}
