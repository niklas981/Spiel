// Das Autorennen im Finale. Alle Teams fahren dieselbe Strecke mit drei Spuren.
// Jedes Handy berechnet sein eigenes Auto und meldet dem Beamer nur Strecke, Spur und Zielzeit.
const RENNEN = { laenge: 1000, tempo: 25, reihen: 24, bremse: .35, bremszeit: 1.3, turbo: 1.6, turbozeit: 1.6, dauer: 75 };

function neueStrecke() {
  // Je Reihe drei Spuren: 0 frei, 1 Hindernis, 2 Turbo. Eine Spur ist immer befahrbar.
  const muster = [[1, 0, 0], [1, 1, 0], [1, 1, 2], [1, 2, 0], [1, 1, 0]];
  return Array.from({ length: RENNEN.reihen }, (_, i) => [70 + i * 37 + (Math.random() * 8 | 0), ...mischen(muster[Math.random() * muster.length | 0])]);
}

function auto(x, cx, cy, lang, farbe, winkel = 0) {
  const b = lang * .52;
  x.save(); x.translate(cx, cy); x.rotate(winkel);
  x.fillStyle = '#0006'; x.beginPath(); x.roundRect(-b / 2 + lang * .05, -lang / 2 + lang * .07, b, lang, b * .3); x.fill();
  x.fillStyle = '#17060e'; for (const [rx, ry] of [[-1, -.3], [1, -.3], [-1, .3], [1, .3]]) x.fillRect(rx * b * .5 - b * .09, ry * lang - lang * .1, b * .18, lang * .2);
  x.fillStyle = farbe; x.beginPath(); x.roundRect(-b / 2, -lang / 2, b, lang, [b * .42, b * .42, b * .2, b * .2]); x.fill();
  x.lineWidth = Math.max(1.5, lang * .035); x.strokeStyle = '#fff4e3'; x.stroke();
  x.fillStyle = '#fff4e3'; x.fillRect(-b * .09, -lang * .47, b * .18, lang * .94);
  x.fillStyle = '#1d2f45'; x.beginPath(); x.roundRect(-b * .34, -lang * .2, b * .68, lang * .4, b * .14); x.fill();
  x.fillStyle = farbe; x.beginPath(); x.roundRect(-b * .28, -lang * .07, b * .56, lang * .2, b * .08); x.fill();
  x.fillStyle = '#fff4e3'; x.fillRect(-b * .5, lang * .4, b, lang * .08);
  x.restore();
}
function reifen(x, cx, cy, r) {
  for (const [f, k] of [['#17060e', 1], ['#d92f3a', .74], ['#fff4e3', .5], ['#17060e', .3]]) { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r * k, 0, 7); x.fill(); }
}
function turbo(x, cx, cy, r, winkel = 0) {
  x.save(); x.translate(cx, cy); x.rotate(winkel); x.fillStyle = '#ffc83d';
  for (const y of [-.75, 0, .75]) { x.beginPath(); x.moveTo(-r, y * r + r * .5); x.lineTo(0, y * r - r * .4); x.lineTo(r, y * r + r * .5); x.lineTo(r, y * r + r * .95); x.lineTo(0, y * r + r * .05); x.lineTo(-r, y * r + r * .95); x.fill(); }
  x.restore();
}
function leinwand(c) {
  const d = Math.min(2, devicePixelRatio || 1), b = c.clientWidth, h = c.clientHeight, x = c.getContext('2d');
  if (c.width !== Math.round(b * d) || c.height !== Math.round(h * d)) { c.width = Math.round(b * d); c.height = Math.round(h * d); }
  x.setTransform(d, 0, 0, d, 0, 0); return [x, b, h];
}

// ---------- Handy: nur das eigene Auto ----------
function Fahrt(kurs, start, ab, farbe, melde, ziel) {
  const F = { s: ab, spur: 1, sicht: 1, zeit: 0, brems: 0, schub: 0, fertig: false, lenke(r) { if (!F.fertig) F.spur = Math.max(0, Math.min(2, F.spur + r)); } };
  let naechste = kurs.findIndex(k => k[0] > ab), letzte = performance.now(), gesendet = 0;
  if (naechste < 0) naechste = kurs.length;
  F.schritt = () => {
    const jetzt = performance.now(); let dt = Math.min(1, (jetzt - letzte) / 1000); letzte = jetzt;
    if (jetzt < start) return;
    dt = Math.min(dt, (jetzt - start) / 1000);
    while (dt > 0 && !F.fertig) {
      const t = Math.min(dt, 1 / 60); dt -= t;
      F.brems = Math.max(0, F.brems - t); F.schub = Math.max(0, F.schub - t);
      F.v = RENNEN.tempo * (F.brems > 0 ? RENNEN.bremse : F.schub > 0 ? RENNEN.turbo : 1);
      F.s += F.v * t; F.sicht += (F.spur - F.sicht) * Math.min(1, t * 14);
      while (naechste < kurs.length && F.s >= kurs[naechste][0]) {
        const was = kurs[naechste++][1 + F.spur];
        if (was === 1) { F.brems = RENNEN.bremszeit; F.schub = 0; navigator.vibrate?.(120); }
        if (was === 2) { F.schub = RENNEN.turbozeit; F.brems = 0; navigator.vibrate?.(25); }
      }
      if (F.s >= RENNEN.laenge) { F.fertig = true; F.s = RENNEN.laenge; ziel(Math.round(jetzt - start - dt * 1000)); }
    }
    if (!F.fertig && jetzt - gesendet > 200) { gesendet = jetzt; melde([Math.round(F.s * 10) / 10, F.spur]); }
  };
  F.male = (c, platz) => {
    const [x, b, h] = leinwand(c); if (b < 90 || h < 90) return;
    const jetzt = performance.now(), mass = h / 95, unten = h * .76, rand = Math.max(22, b * .1), w = (b - 2 * rand) / 3;
    const y = p => unten - (p - F.s) * mass, mitte = i => rand + w * (i + .5);
    x.fillStyle = '#2f7d46'; x.fillRect(0, 0, b, h);
    x.fillStyle = '#28703e'; for (let p = Math.floor((F.s - 30) / 16) * 16; p < F.s + 90; p += 16) if (p / 16 % 2) x.fillRect(0, y(p + 16), b, 16 * mass);
    x.fillStyle = '#4b4350'; x.fillRect(rand, 0, b - 2 * rand, h);
    for (let p = Math.floor((F.s - 30) / 5) * 5; p < F.s + 90; p += 5) { x.fillStyle = Math.abs(p / 5) % 2 ? '#d92f3a' : '#fff4e3'; x.fillRect(rand - 9, y(p + 5), 9, 5 * mass + 1); x.fillRect(b - rand, y(p + 5), 9, 5 * mass + 1); }
    x.fillStyle = '#fff4e3aa'; for (let p = Math.floor((F.s - 30) / 10) * 10; p < F.s + 90; p += 10) for (const i of [1, 2]) x.fillRect(rand + w * i - 2, y(p + 5), 4, 5 * mass);
    for (const p of [0, RENNEN.laenge]) if (y(p) > -40 && y(p) < h + 40) for (let i = 0; i < 12; i++) for (const r of [0, 1]) { x.fillStyle = (i + r) % 2 ? '#17060e' : '#fff'; x.fillRect(rand + (b - 2 * rand) / 12 * i, y(p) - 14 * r, (b - 2 * rand) / 12 + 1, 14); }
    for (const [p, ...sp] of kurs) if (y(p) > -60 && y(p) < h + 60) sp.forEach((was, i) => { const r = Math.min(w * .3, 34); if (was === 1) reifen(x, mitte(i), y(p), r); if (was === 2) turbo(x, mitte(i), y(p), r); });
    const lang = Math.min(w * 1.15, h * .2), ax = rand + w * (F.sicht + .5) + (F.brems > 0 ? Math.sin(jetzt / 25) * 4 : 0);
    if (F.schub > 0) { x.fillStyle = '#ffc83d'; x.beginPath(); x.moveTo(ax - lang * .15, unten + lang * .5); x.lineTo(ax, unten + lang * (.85 + .15 * Math.sin(jetzt / 30))); x.lineTo(ax + lang * .15, unten + lang * .5); x.fill(); }
    auto(x, ax, unten, lang, farbe, (F.spur - F.sicht) * .35);
    x.fillStyle = '#0008'; x.fillRect(rand, 10, b - 2 * rand, 12); x.fillStyle = '#ffe2a6'; x.fillRect(rand, 10, (b - 2 * rand) * F.s / RENNEN.laenge, 12);
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#17060e'; x.lineJoin = 'round';
    const text = (t, ty, g) => { x.font = `${g}px Lilita,"Arial Black",sans-serif`; x.lineWidth = g / 6; x.strokeText(t, b / 2, ty); x.fillText(t, b / 2, ty); };
    if (jetzt < start) text(Math.ceil((start - jetzt) / 1000), h * .42, 120);
    else if (jetzt < start + 800) text('Los!', h * .42, 90);
    else if (platz) text(`Platz ${platz}`, 58, 30);
  };
  return F;
}

// ---------- Beamer: die ganze Strecke ----------
const RUNDKURS = (() => {
  const p = [[.1, .8], [.3, .87], [.47, .64], [.64, .87], [.87, .82], [.94, .5], [.84, .15], [.66, .3], [.49, .13], [.28, .13], [.3, .42], [.1, .45]], n = p.length, punkte = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => p[(i + k + n) % n]); for (let u = 0; u < 1; u += 1 / 60) punkte.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))); }
  return punkte;
})();
function rennbahn(c, kurs, autos) {
  const [x, b, h] = leinwand(c); if (!b || !h) return;
  const pkt = RUNDKURS.map(([px, py]) => [px * b, py * h]), len = [0];
  for (let i = 1; i <= pkt.length; i++) { const [a, e] = [pkt[i - 1], pkt[i % pkt.length]]; len.push(len[i - 1] + Math.hypot(e[0] - a[0], e[1] - a[1])); }
  const breit = Math.min(h * .17, b * .1), spur = breit / 3.3;
  const ort = (s, quer) => {
    const z = Math.max(0, Math.min(.9999, s / RENNEN.laenge)) * len[pkt.length]; let l = 0, r = pkt.length;
    while (r - l > 1) { const m = l + r >> 1; len[m] <= z ? l = m : r = m; }
    const a = pkt[l], e = pkt[(l + 1) % pkt.length], u = (z - len[l]) / (len[l + 1] - len[l] || 1), w = Math.atan2(e[1] - a[1], e[0] - a[0]);
    return [a[0] + (e[0] - a[0]) * u - Math.sin(w) * quer, a[1] + (e[1] - a[1]) * u + Math.cos(w) * quer, w + Math.PI / 2];
  };
  const bahn = new Path2D(); pkt.forEach((p, i) => i ? bahn.lineTo(...p) : bahn.moveTo(...p)); bahn.closePath();
  x.fillStyle = '#2f7d46'; x.fillRect(0, 0, b, h); x.lineJoin = 'round';
  for (const [f, w, d] of [['#fff4e3', breit * 1.16, []], ['#d92f3a', breit * 1.16, [breit * .22, breit * .22]], ['#4b4350', breit, []]]) { x.strokeStyle = f; x.lineWidth = w; x.setLineDash(d); x.stroke(bahn); }
  x.setLineDash([]);
  const [zx, zy, zw] = ort(0, 0); x.save(); x.translate(zx, zy); x.rotate(zw); for (let i = 0; i < 10; i++) for (const r of [0, 1]) { x.fillStyle = (i + r) % 2 ? '#17060e' : '#fff'; x.fillRect(-breit / 2 + breit / 10 * i, r * breit * .1, breit / 10 + .5, breit * .1); } x.restore();
  for (const [p, ...sp] of kurs) sp.forEach((was, i) => { if (!was) return; const [px, py, w] = ort(p, (i - 1) * spur); was === 1 ? reifen(x, px, py, spur * .3) : turbo(x, px, py, spur * .3, w); });
  for (const a of autos) { const k = Math.min(1, a.s / 40); const [px, py, w] = ort(a.s, k * ((a.spur - 1) * spur + (a.t - 2.5) * spur * .16) + (1 - k) * (a.t - 2.5) * breit * .16); auto(x, px, py, breit * .56, a.farbe, w); }
}
