// Gemeinsame Helfer und die Verbindung zwischen Beamer und Handys.
// Jede Nachricht läuft über zwei öffentliche MQTT-Server gleichzeitig. Fällt einer aus, reicht der andere.
const VORSCHAU = window.self !== window.top || !!window.claude || /claude/.test(location.hostname);
const LOKAL = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('b');
const SERVER = LOKAL ? LOKAL.split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const FARBEN = [['Rot', '#d92f3a'], ['Blau', '#1f6fd0'], ['Gelb', '#f0b400'], ['Grün', '#1f9a4c'], ['Orange', '#f07a1a'], ['Lila', '#8a4fd0']];
const DUNKEL = '#2a0718';
const schrift = i => i === 2 || i === 4 ? DUNKEL : '#fff';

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
