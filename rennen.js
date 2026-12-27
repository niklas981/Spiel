// Das Autorennen im Finale: Strecke und Fahrphysik. Die 3D-Ansicht steht in szene.js.
// Jedes Handy berechnet sein eigenes Auto und meldet dem Beamer nur Position, Richtung und Zielzeit.
const RENNEN = { runden: 2, dauer: 150, breite: 6, rand: 10.5, vmax: 27, gas: 11, rueck: 7 };

// Mittellinie in Metern (x nach rechts, z nach vorn), ein Punkt pro Meter.
const STRECKE = (() => {
  const P = [[-34, 50], [0, 49], [34, 50], [70, 56], [98, 46], [98, 20], [72, 6], [64, -16], [88, -34], [84, -56], [50, -58], [10, -52], [-30, -52], [-64, -60], [-98, -52], [-104, -26], [-76, -12], [-62, 8], [-82, 26], [-97, 42], [-84, 58], [-60, 54]]; // rund um den Forggenhof
  const n = P.length, q = [], len = [0], s = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + n) % n]); for (let u = 0; u < 1; u += 1 / 80) q.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))); }
  for (let i = 1; i <= q.length; i++) { const a = q[i - 1], b = q[i % q.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const N = Math.round(len.at(-1)); let j = 0;
  for (let i = 0; i < N; i++) { const z = i * len.at(-1) / N; while (len[j + 1] < z) j++; const a = q[j], b = q[(j + 1) % q.length], u = (z - len[j]) / (len[j + 1] - len[j]); s.push({ x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u }); }
  s.forEach((p, i) => { const a = s[(i - 2 + N) % N], b = s[(i + 2) % N], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
  return s;
})();
const RUNDE = STRECKE.length, ZIELWEG = RUNDE * RENNEN.runden;
// Ort auf der Strecke: Weg ab Start in Metern und Abstand quer zur Fahrtrichtung (rechts positiv).
function ort(weg, quer = 0) { const p = STRECKE[((Math.round(weg) % RUNDE) + RUNDE) % RUNDE]; return { x: p.x - p.tz * quer, z: p.z + p.tx * quer, w: Math.atan2(p.tx, p.tz) }; }

function neueStrecke() {
  const zuf = (a, b) => a + Math.random() * (b - a), turbo = [], reifen = [];
  for (let i = 0; i < 5; i++) turbo.push([Math.round(60 + (i + zuf(.1, .5)) * (RUNDE - 90) / 5), +zuf(-3.6, 3.6).toFixed(1)]);
  for (let i = 0; i < 6; i++) reifen.push([Math.round(60 + (i + zuf(.6, .95)) * (RUNDE - 90) / 6), +((i % 2 ? 1 : -1) * zuf(1.2, 4.4)).toFixed(1)]);
  return { turbo, reifen };
}

function Fahrt(kurs, start, ab, platz, melde, ziel) {
  const p0 = ort(ab, (platz - 2.5) * 1.9);
  const F = { x: p0.x, z: p0.z, w: p0.w, vx: 0, vz: 0, v: 0, weg: ab, lenk: 0, schub: 0, stoss: 0, gras: false, falsch: false, fertig: false, start, eingabe: { links: false, rechts: false, gas: false, rueck: false } };
  let idx = ((ab % RUNDE) + RUNDE) % RUNDE | 0, letzte = performance.now(), gesendet = 0;
  const reifen = kurs.reifen.map(([s, q]) => ort(s, q)), turbo = kurs.turbo.map(([s, q]) => ort(s, q));
  const { breite: B, rand: R } = RENNEN;

  function schritt(t) {
    const e = F.eingabe, soll = (e.rechts ? 1 : 0) - (e.links ? 1 : 0);
    F.lenk += (soll - F.lenk) * Math.min(1, t * 9);
    F.schub = Math.max(0, F.schub - t); F.stoss = Math.max(0, F.stoss - t);
    // Geschwindigkeit in Fahrtrichtung und seitlich. Seitlich greift der Reifen, dadurch driftet das Auto leicht.
    let sx = Math.sin(F.w), sz = Math.cos(F.w), v = F.vx * sx + F.vz * sz, q = F.vx * -sz + F.vz * sx;
    const max = F.gras ? 11 : F.schub > 0 ? 36 : RENNEN.vmax;
    if (e.rueck) v -= (v > 0 ? 24 : v > -RENNEN.rueck ? 8 : 0) * t;
    else if (e.gas || F.schub > 0) v += (v < 0 ? 20 : RENNEN.gas * (F.schub > 0 ? 2.2 : 1) * Math.max(0, 1 - v / (max * 1.12))) * t;
    v -= v * (e.gas || e.rueck ? .02 : .35) * t;
    if (v > max) v -= (v - max) * Math.min(1, t * 2.5);
    q *= Math.exp(-(F.gras ? 3 : 7) * t);
    // Rechts lenken heißt im Uhrzeigersinn, rückwärts dreht sich das Heck andersherum.
    F.w -= F.lenk * Math.min(1, Math.abs(v) / 6) * Math.max(.75, 1.95 - Math.abs(v) * .038) * Math.sign(v) * t;
    F.vx = v * sx - q * sz; F.vz = v * sz + q * sx;
    F.x += F.vx * t; F.z += F.vz * t; F.v = v;
    // Nächster Punkt der Mittellinie, nur in der Nähe gesucht: Abkürzen zählt nicht.
    let best = 1e9, k = 0;
    for (let d = -10; d <= 10; d++) { const p = STRECKE[(idx + d + RUNDE) % RUNDE], a = (p.x - F.x) ** 2 + (p.z - F.z) ** 2; if (a < best) { best = a; k = d; } }
    idx = (idx + k + RUNDE) % RUNDE; F.weg += k;
    const p = STRECKE[idx], quer = -(F.x - p.x) * p.tz + (F.z - p.z) * p.tx;
    F.gras = Math.abs(quer) > B + .9;
    if (Math.abs(quer) > R - 1) { // Leitplanke
      const s = Math.sign(quer), zu = Math.abs(quer) - (R - 1), nx = -p.tz * s, nz = p.tx * s, raus = F.vx * nx + F.vz * nz;
      F.x -= nx * zu; F.z -= nz * zu;
      if (raus > 0) { F.vx -= nx * raus * 1.35; F.vz -= nz * raus * 1.35; if (raus > 3 && !F.stoss) { F.stoss = .4; navigator.vibrate?.(100); } F.vx *= 1 - t * 1.5; F.vz *= 1 - t * 1.5; }
    }
    for (const r of reifen) {
      const dx = F.x - r.x, dz = F.z - r.z, d = Math.hypot(dx, dz) || 1;
      if (d < 2) { const nx = dx / d, nz = dz / d, rein = F.vx * nx + F.vz * nz; F.x += nx * (2 - d); F.z += nz * (2 - d); if (rein < 0) { F.vx -= nx * rein * 1.5; F.vz -= nz * rein * 1.5; F.vx *= .75; F.vz *= .75; if (!F.stoss) { F.stoss = .4; navigator.vibrate?.(120); } } }
    }
    for (const r of turbo) if ((F.x - r.x) ** 2 + (F.z - r.z) ** 2 < 4.8 && F.schub < 1) { F.schub = 1.4; navigator.vibrate?.(30); }
    sx = Math.sin(F.w); sz = Math.cos(F.w); F.v = F.vx * sx + F.vz * sz;
    F.falsch = sx * p.tx + sz * p.tz < -.3 && F.v > 2;
  }

  F.schritt = () => {
    const jetzt = performance.now(); let dt = Math.min(.5, (jetzt - letzte) / 1000); letzte = jetzt;
    if (jetzt < start) return;
    dt = Math.min(dt, (jetzt - start) / 1000);
    while (dt > 0 && !F.fertig) {
      const t = Math.min(dt, 1 / 60); dt -= t; schritt(t);
      if (F.weg >= ZIELWEG) { F.fertig = true; ziel(Math.round(jetzt - start - dt * 1000)); }
    }
    if (!F.fertig && jetzt - gesendet > 160) { gesendet = jetzt; melde([F.weg, +F.x.toFixed(2), +F.z.toFixed(2), +F.w.toFixed(3), +F.v.toFixed(1)]); }
  };
  return F;
}
