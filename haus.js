// Der Forggenhof als 3D-Modell, nach Luftbild und Fotos: Südflügel mit Holzgiebel und Balkonen,
// Ostflügel mit Schriftzug, Hof in der Ecke dazwischen. Maße in Metern, y = 0 ist die Wiese im Süden,
// der Hof liegt ein Geschoss höher (y = 3). Alle Texturen entstehen im Browser.
const HAUS = { x: -11, z: 2, dreh: .2, mass: 1.25, hof: 3 };
// Vom Modell in die Welt und zurück
const hausOrt = (x, z) => { const c = Math.cos(HAUS.dreh), s = Math.sin(HAUS.dreh), m = HAUS.mass; return [HAUS.x + (x * c + z * s) * m, HAUS.z + (z * c - x * s) * m]; };
const imHaus = (x, z) => { const c = Math.cos(HAUS.dreh), s = Math.sin(HAUS.dreh), a = (x - HAUS.x) / HAUS.mass, b = (z - HAUS.z) / HAUS.mass; return [a * c - b * s, b * c + a * s]; };
// Umriss für die Ansicht von oben
const HAUSRISS = [[-7.5, -17], [7.5, -17], [7.5, -16], [30, -16], [30, -1], [7.5, -1], [7.5, 17], [-7.5, 17]].map(p => hausOrt(...p));
// Geländehöhe im Modell: Hof oben, nach Süden fällt die Wiese ab, zur Strecke hin läuft alles auf null aus.
function hausHoehe(x, z) {
  const weich = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const sued = 3 + 6 * weich((x - 8) / 4), dx = Math.max(-17 - x, 0, x - 37), dz = Math.max(-20 - z, 0, z - sued), [a, b] = hausOrt(x, z);
  let nah = 1e9; for (let i = 0; i < STRECKE.length; i += 4) nah = Math.min(nah, (STRECKE[i].x - a) ** 2 + (STRECKE[i].z - b) ** 2);
  return HAUS.hof * weich(1 - Math.hypot(dx, dz) / 9) * weich((Math.sqrt(nah) - 11.5) / 7);
}

function baueHaus(T, s, { bild, rasen, normalen, zuf, beamer }) {
  const haus = new T.Group(), toepfe = new Map(); haus.position.set(HAUS.x, 0, HAUS.z); haus.rotation.y = HAUS.dreh; haus.scale.setScalar(HAUS.mass); s.add(haus);
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });

  // ---------- Texturen ----------
  // Aus einem Graubild wird die Struktur, damit Bretter und Ziegel im Sonnenlicht plastisch wirken.
  const textur = (b, h, m, tu) => { const t = bild(b, h, tu); t.repeat.set(1 / m[0], 1 / m[1]); return t; };
  const korn = (x, n, f, a) => { for (let i = 0; i < n; i++) { x.fillStyle = f[i % f.length]; x.globalAlpha = a * zuf(); x.fillRect(zuf() * 512, zuf() * 512, 1 + zuf() * 3, 1 + zuf() * 3); } x.globalAlpha = 1; };
  const bretter = (ton, satt, hell) => x => {
    for (let i = 0; i < 16; i++) { const l = hell + (zuf() - .5) * 11; x.fillStyle = `hsl(${ton + (zuf() - .5) * 7},${satt}%,${l}%)`; x.fillRect(0, i * 32, 512, 32);
      for (let k = 0; k < 26; k++) { x.fillStyle = `hsla(${ton - 6},${satt}%,${l - 16}%,${.12 + zuf() * .2})`; x.fillRect(zuf() * 512 - 60, i * 32 + zuf() * 30, 60 + zuf() * 260, 1); }
      const st = zuf() * 512; x.fillStyle = '#0006'; x.fillRect(st, i * 32, 2, 32); x.fillStyle = '#0009'; x.fillRect(0, i * 32, 512, 3); x.fillStyle = '#fff2'; x.fillRect(0, i * 32 + 3, 512, 2); if (zuf() < .6) { x.fillStyle = `hsla(${ton - 8},50%,22%,.6)`; x.beginPath(); x.ellipse(zuf() * 512, i * 32 + 16, 5, 3, 0, 0, 7); x.fill(); } } };
  const ziegel = x => { x.fillStyle = '#6e2c1b'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 12; r++) for (let c = -1; c < 16; c++) { const b = 512 / 16, h = 512 / 12, X = c * b + (r % 2) * b / 2, l = 40 + (zuf() - .5) * 11, g = x.createLinearGradient(X, 0, X + b, 0), f = (d, a = 1) => `hsla(${13 + zuf() * 5},56%,${l + d}%,${a})`; g.addColorStop(0, f(-15)); g.addColorStop(.35, f(8)); g.addColorStop(.7, f(0)); g.addColorStop(1, f(-17)); x.fillStyle = g; x.beginPath(); x.roundRect(X + 1, r * h - 8, b - 2, h + 5, [0, 0, 11, 11]); x.fill(); x.fillStyle = '#2a0c0666'; x.fillRect(X, r * h + h - 5, b, 4); } };
  const pflaster = x => { x.fillStyle = '#7c756c'; x.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { const l = 60 + zuf() * 12; x.fillStyle = `hsl(32,9%,${l}%)`; x.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } korn(x, 6000, ['#000', '#fff'], .15); };
  const platten = x => { x.fillStyle = '#8d877c'; x.fillRect(0, 0, 512, 512); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = `hsl(36,12%,${74 + zuf() * 8}%)`; x.fillRect(c * 128 + 2, r * 128 + 2, 124, 124); } korn(x, 5000, ['#000', '#fff'], .12); };
  const putz = x => { x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, 512, 512); korn(x, 9000, ['#b9b2a4', '#fff'], .28); };

  const m = {
    putz: mat('#ffffff', { map: textur(512, 512, [3, 3], putz), roughness: .95 }),
    sockel: mat('#a9b0b6', { roughness: .9 }),
    neu: mat('#ffffff', { map: textur(512, 512, [2.6, 2.4], bretter(31, 60, 60)) }),
    alt: mat('#ffffff', { map: textur(512, 512, [2.6, 2.4], bretter(24, 58, 43)) }),
    balken: mat('#e0b679'), dunkel: mat('#3a241b'), ziegel: mat('#ffffff', { map: textur(512, 512, [4, 4.2], ziegel), roughness: .72, side: T.DoubleSide }),
    rahmen: mat('#6a351d', { roughness: .55 }), laden: mat('#571d22', { roughness: .6 }), leiste: mat('#43151a', { roughness: .6 }),
    glas: new T.MeshPhysicalMaterial({ color: '#3f5a70', roughness: .06, metalness: .55, clearcoat: 1, envMapIntensity: 2.2 }), vorhang: mat('#cbd6de', { roughness: .35, metalness: .1 }),
    stahl: mat('#aeb8c0', { metalness: .7, roughness: .4 }), blende: mat('#9fb0be', { metalness: .45, roughness: .5 }), kupfer: mat('#9c5a3e', { metalness: .55, roughness: .45 }), gaube: mat('#5b3a30', { metalness: .4, roughness: .55 }),
    stein: mat('#a3a5a6', { map: textur(512, 512, [1.6, 1.6], x => { x.fillStyle = '#a8a9a8'; x.fillRect(0, 0, 512, 512); korn(x, 16000, ['#33373a', '#fff', '#6d7276'], .5); }), roughness: .95 }), pflaster: mat('#ffffff', { map: textur(512, 512, [1.9, 1.9], pflaster), roughness: .95 }), platten: mat('#ffffff', { map: textur(512, 512, [2.4, 2.4], platten), roughness: .9 }),
    moebel: mat('#22252a', { roughness: .6 }), schirm: mat('#efe6d2', { side: T.DoubleSide }), gruen: mat('#3f6b2a', { flatShading: true, roughness: 1 }), bluete: mat('#b0217a'), bluete2: mat('#f6eef4'), laub: mat('#4d7a2b', { flatShading: true, roughness: 1 }), rot: mat('#7c2430', { flatShading: true, roughness: 1 }), rinde: mat('#5b4634', { roughness: 1 }),
  };

  const blatt = bild(256, 256, x => { x.clearRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { const a = zuf() * 6.3, d = Math.sqrt(zuf()) * 104, l = 52 + zuf() * 40; x.fillStyle = `hsl(0,0%,${l}%)`; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(zuf() * 6.3); x.beginPath(); x.ellipse(0, 0, 13, 6.5, 0, 0, 7); x.fill(); x.restore(); } });
  const laubwerk = c => mat(c, { map: blatt, alphaTest: .45, side: T.DoubleSide, roughness: 1, envMapIntensity: .5 }); m.laub = laubwerk('#7fa845'); m.busch = laubwerk('#5f8f38'); m.rot = laubwerk('#a83a38');

  // ---------- Bausteine ----------
  // Teile werden je Material gesammelt und am Ende zu einem Netz verschmolzen, das hält die Handys schnell.
  let lage = new T.Matrix4();
  const mit = (M, tu) => { const alt = lage; lage = alt.clone().multiply(M); tu(); lage = alt; };
  const an = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  function teil(ma, geo, eigeneUV) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal;
    if (!eigeneUV) { const uv = []; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); uv.push(...(b > a && b > c ? [p.getX(i), p.getZ(i)] : a > c ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)])); } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); }
    g.applyMatrix4(lage); if (!toepfe.has(ma)) toepfe.set(ma, []); toepfe.get(ma).push(g);
  }
  const kiste = (ma, w, h, d, x, y, z, rx = 0, rz = 0) => { const g = new T.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); teil(ma, g.translate(x, y, z)); };
  const rohr = (ma, r, h, x, y, z, r2 = r, n = 8) => teil(ma, new T.CylinderGeometry(r2, r, h, n).translate(x, y, z));
  const knolle = (ma, r, x, y, z, fl = 1, d = 1) => { const g = new T.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .22 * Math.sin(p.getX(i) * 9.1 / r + x) * Math.cos(p.getZ(i) * 7.3 / r + z + p.getY(i) * 5 / r); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * fl, p.getZ(i) * k); } g.computeVertexNormals(); teil(ma, g.translate(x, y, z)); };

  // Laubballen aus gekreuzten Blattkarten. Die Normalen zeigen nach außen, so wirkt er rund und hat eine Schattenseite.
  const laub = (ma, r, x, y, z, n) => { for (let i = 0; i < n; i++) { const o = new T.Vector3(zuf() - .5, zuf() - .5, zuf() - .5).normalize(), w = r * (.75 + zuf() * .5), g = new T.PlaneGeometry(w, w).rotateX(zuf() * 6.3).rotateY(zuf() * 6.3).translate(o.x * r * .72, o.y * r * .6, o.z * r * .72), N = g.attributes.normal; for (let k = 0; k < 4; k++) N.setXYZ(k, o.x, o.y * .8 + .35, o.z); teil(ma, g.translate(x, y, z), true); } };

  // Fenster oder Glastür auf einer Wand. Im Wandsystem zeigt x nach rechts, y nach oben, z nach außen.
  function fenster(x, y, w, h, { laden = 0, fluegel = 2, gitter = false, vorhang = true } = {}) {
    kiste(m.rahmen, w, h, .1, x, y + h / 2, .04); const b = (w - .1 * (fluegel + 1)) / fluegel;
    for (let i = 0; i < fluegel; i++) { const X = x - w / 2 + .1 + b / 2 + i * (b + .1); kiste(m.glas, b, h - .2, .04, X, y + h / 2, .085); if (vorhang && zuf() < .6) kiste(m.vorhang, b * .32, h - .22, .01, X + (i ? 1 : -1) * b * .32, y + h / 2, .108); }
    kiste(m.rahmen, w + .16, .07, .22, x, y - .03, .1);
    for (const k of laden === 1 ? [-1] : laden === 2 ? [-1, 1] : laden === 3 ? [1] : []) { const X = x + k * (w / 2 + .3); kiste(m.laden, .54, h + .1, .06, X, y + h / 2, .06); for (const q of [.2, .5, .8]) kiste(m.leiste, .54, .06, .03, X, y + h * q, .1); }
    if (gitter) { for (let q = 0; q <= w + .01; q += .13) kiste(m.stahl, .02, .95, .02, x - w / 2 + q, y + .5, .16); kiste(m.stahl, w + .1, .05, .05, x, y + 1, .16); }
  }
  const lampe = (x, y) => { kiste(m.dunkel, .34, .4, .12, x, y, .06); kiste(m.vorhang, .26, .32, .04, x, y, .12); };
  function gelaender(x0, z0, x1, z1, y, holz) {
    const l = Math.hypot(x1 - x0, z1 - z0), w = Math.atan2(-(z1 - z0), x1 - x0);
    mit(an(x0, y, z0, w), () => { kiste(m.stahl, l, .06, .06, l / 2, 1.05, 0); kiste(m.stahl, l, .03, .03, l / 2, .12, 0);
      for (let q = 0; q <= l; q += .14) kiste(m.stahl, .02, .93, .02, q, .58, 0); for (let q = 0; q <= l + .01; q += l / Math.max(1, Math.round(l / 2.1))) kiste(m.stahl, .06, 1.35, .06, q, .4, 0);
      for (const q of holz) { kiste(m.neu, 1.05, .9, .05, q, .55, .05); kiste(m.rahmen, 1, .2, .24, q, 1, .16);
        for (let k = 0; k < 11; k++) knolle(k % 3 === 2 ? m.gruen : k % 2 ? m.bluete2 : m.bluete, .13 + zuf() * .1, q + (zuf() - .5) * 1, 1.12 - zuf() * .5, .2 + zuf() * .16, 1, 0); } });
  }
  function balkon(x0, x1, y, tief, blumen, seiten = 3) {
    const w = x1 - x0, x = (x0 + x1) / 2; kiste(m.putz, w, .2, tief, x, y - .12, tief / 2); kiste(m.blende, w + .06, .36, .05, x, y - .06, tief); for (const [k, X] of [[1, x0], [2, x1]]) if (seiten & k) { kiste(m.blende, .05, .36, tief, X, y - .06, tief / 2); mit(new T.Matrix4(), () => gelaender(X, k === 1 ? 0 : tief, X, k === 1 ? tief : 0, y, [])); }
    gelaender(x0, tief, x1, tief, y, blumen.map(b => b - x0));
  }
  const stuhl = (x, y, z, w) => mit(an(x, y, z, w), () => { kiste(m.moebel, .5, .05, .5, 0, .45, 0); kiste(m.moebel, .5, .5, .05, 0, .72, -.24); for (const a of [-.22, .22]) for (const b of [-.22, .22]) kiste(m.moebel, .05, .45, .05, a, .22, b); });
  const tisch = (x, y, z, offen) => { kiste(m.moebel, 1.3, .06, .85, x, y + .74, z); rohr(m.moebel, .06, .74, x, y + .37, z); for (const k of [-1, 1]) { stuhl(x + k * 1, y, z, -k * Math.PI / 2); stuhl(x, y, z + k * .85, k > 0 ? Math.PI : 0); }
    if (offen) { rohr(m.stahl, .035, 2.6, x, y + 1.3, z); teil(m.schirm, new T.ConeGeometry(1.7, .55, 8, 1, true).translate(x, y + 2.5, z)); } };

  // Ein Flügel mit Satteldach. First entlang z, Breite 2a, Länge 2l, Traufe bei y = tr.
  function fluegel({ a, l, unten, holzAb, tr, neig, ueber, giebel, holz, balkenM }) {
    const first = tr + a * neig, w = Math.atan(neig), ue = 1.25, lang = (a + ue) / Math.cos(w);
    kiste(m.putz, 2 * a, holzAb - unten, 2 * l, 0, (holzAb + unten) / 2, 0);
    { const f = new T.Shape([[-a, holzAb], [a, holzAb], [a, tr], [0, first], [-a, tr]].map(p => new T.Vector2(p[0] * 1.006, p[1]))), g = new T.ExtrudeGeometry(f, { depth: 2 * l + .1, bevelEnabled: false }); teil(holz, g.translate(0, 0, -l - .05)); }
    for (const k of [-1, 1]) { // Dachflächen: außen Ziegel, darunter Schalung
      const z0 = -l - giebel[0], z1 = l + giebel[1], x1 = k * (a + ue), y0 = first + .3, y1 = tr - ue * neig + .3, g = new T.BufferGeometry(), P = [[0, y0, z0], [0, y0, z1], [x1, y1, z1], [x1, y1, z0]], U = [[z0, 0], [z1, 0], [z1, -lang], [z0, -lang]], ix = k > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      g.setAttribute('position', new T.Float32BufferAttribute(ix.flatMap(i => P[i]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(ix.flatMap(i => U[i]), 2)); g.computeVertexNormals(); teil(m.ziegel, g, true);
      const mx = k * (a + ue) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, L = z1 - z0;
      kiste(balkenM, lang, .12, L - .06, mx, my - .14, mz, 0, -k * w);
      for (const z of [z0, z1]) { kiste(balkenM, lang, .3, .09, mx, my - .16, z, 0, -k * w); kiste(m.ziegel, lang, .07, .24, mx, my + .02, z, 0, -k * w); } // Ortgang
      for (let z = -l + .4; z < l; z += .95) kiste(balkenM, ue + .5, .16, .12, k * (a + ue / 2 - .2), tr - ue / 2 * neig + .02, z, 0, -k * w); // Sparrenköpfe
      teil(m.kupfer, new T.CylinderGeometry(.09, .09, L, 8).rotateX(Math.PI / 2).translate(x1 + k * .08, y1 - .1, mz));
      for (const q of [.5, .97]) for (const [z, r] of [[l, giebel[1]], [-l, giebel[0]]]) if (r > .5) kiste(balkenM, .24, .34, r - .1, k * a * q, first - a * q * neig - .02, z + Math.sign(z) * (r - .1) / 2); // Pfetten
      rohr(m.kupfer, .055, tr - unten - 1, k * (a + .1), (tr + unten) / 2 - .7, l - .25);
    }
    for (const [z, r] of [[l, giebel[1]], [-l, giebel[0]]]) if (r > .5) kiste(balkenM, .26, .38, r - .1, 0, first - .08, z + Math.sign(z) * (r - .1) / 2);
    teil(m.ziegel, new T.CylinderGeometry(.16, .16, 2 * l + giebel[0] + giebel[1], 8).rotateX(Math.PI / 2).translate(0, first + .3, (giebel[1] - giebel[0]) / 2));
    const seite = k => an(k * a, 0, 0, k * Math.PI / 2), hoeheBei = q => first - q * neig + .3;
    return { sued: tu => mit(an(0, 0, l), tu), nord: tu => mit(an(0, 0, -l, Math.PI), tu), seite: (k, tu) => mit(seite(k), tu), first,
      // Gaube: u entlang der Wand, Front bei Abstand q vom First
      gaube: (k, u, b, q = a * .82, h = 1.55) => mit(an(0, 0, 0, k * Math.PI / 2), () => { const y = hoeheBei(q), t = Math.min(q - .2, (h + .1) / (neig - .1)); kiste(m.kupfer, b, h + .5, t, u, y + h / 2 - .25, q - t / 2); mit(an(u, y, q), () => { fenster(0, .3, b - .5, h - .55, {}); });
        kiste(m.gaube, b + .7, .13, t + .8, u, y + h + .1 + t * .05, q - t / 2 + .35, .1); for (const X of [-b / 2, 0, b / 2]) kiste(balkenM, .12, .16, .8, u + X, y + h - .04, q + .3, .1); }),
      dachfenster: (k, u, q) => mit(an(0, hoeheBei(q), 0, k * Math.PI / 2), () => { kiste(m.gaube, .95, .12, 1.3, u, .06, q, w); kiste(m.glas, .75, .14, 1.05, u, .08, q, w); }) };
  }

  // ---------- Südflügel ----------
  const haupt = fluegel({ a: 7.5, l: 17, unten: -.2, holzAb: 8.7, tr: 9.5, neig: .565, giebel: [1, 1.9], holz: m.neu, balkenM: m.balken });
  haupt.sued(() => {
    // Untergeschoss mit der großen Glasfront zur Wiese, darauf die Terrasse
    kiste(m.putz, 17, 2.8, 3, 0, 1.4, 1.5); mit(an(-1.8, 0, 3), () => { for (let i = 0; i < 6; i++) fenster(-5 + i * 2, .12, 1.96, 2.35, { fluegel: i % 3 === 1 ? 1 : 2, vorhang: false }); lampe(6.6, 1.8); });
    balkon(-8.7, 8.7, 3, 4.3, [-7.2, -4.6, -1.8, 1.2, 4.2]); balkon(-7.6, 5.2, 5.9, 3, [-5.4, -2.2, 1.1, 4]); balkon(-3.6, 3.9, 8.8, 1.8, [.1]);
    for (const x of [-5, -.2, 4.6]) fenster(x, 3.05, 2.4, 2.2); for (const x of [-2.2, 2.6]) { fenster(x, 5.95, 2.5, 2.2); fenster(x * .8, 8.85, 1.9, 2.1); } fenster(-4.7, 9.4, .7, 1.1, { fluegel: 1 }); fenster(4.7, 9.4, .7, 1.1, { fluegel: 1 });
    for (const [x, y] of [[-2.7, 4.7], [2.2, 4.7], [-4.2, 7.4], [5, 7.4], [-3.2, 10.6], [3.2, 10.6]]) lampe(x, y);
    for (const [x, y, z] of [[-6, 3, 2.4], [-2, 3, 2.5], [2.6, 3, 2.4], [6.6, 3, 2.5]]) tisch(x, y, z, true); for (const x of [-6, -3.6, 1, 3.4]) stuhl(x, 5.9, 1.6, 0); for (const x of [-2.6, 2.8]) stuhl(x, 8.8, 1, 0);
  });
  haupt.seite(1, () => { // Hofseite nach Osten: u = -z
    for (const [u, w, l] of [[-14.6, .9, 1], [-12.4, .9, 3], [-9.4, 1.7, 2], [-4.6, 2.1, 2]]) fenster(u, 6.1, w, 2.05, { laden: l, gitter: true, fluegel: w > 1 ? 2 : 1 });
    for (const u of [-13, -9.6]) fenster(u, 4, 1.7, 1.2); kiste(m.rahmen, 3.5, 2.55, .12, -4.6, 4.3, .05); for (const x of [-5.9, -3.3]) kiste(m.glas, .75, 2.25, .06, x, 4.3, .1); kiste(m.laden, 1.5, 2.35, .1, -4.6, 4.25, .1); kiste(m.stahl, .05, .9, .08, -4, 4.2, .2); // Eingang
    kiste(m.platten, 4.4, .3, 1.6, -4.6, 3.1, .8); kiste(m.platten, 4.8, .15, 2.2, -4.6, 3.05, 1.1); lampe(-7, 5); lampe(-2.6, 5);
    // Terrasse läuft um die Ecke, darunter die Natursteinmauer
    kiste(m.putz, 5, .25, 1.8, -14.5, 2.88, .9); gelaender(-17, 1.8, -12, 1.8, 3, [2, 3.6]);
  });
  haupt.gaube(1, -3.8, 3.4); haupt.dachfenster(1, -10, 4); haupt.dachfenster(1, -13, 3.2);
  haupt.seite(-1, () => { for (const u of [-12, -8, -4, 0, 4]) { fenster(u, 6.1, 1.2, 1.9, { gitter: true }); fenster(u + .5, 3.9, 1.5, 1.3); } fenster(9, 6.1, .9, 2, { gitter: true, fluegel: 1 }); fenster(12, 6.1, .9, 2, { gitter: true, fluegel: 1 }); fenster(14.6, 6.1, .9, 2, { gitter: true, fluegel: 1 });
    kiste(m.gaube, 18, .14, 2.6, -4, 5.75, 1.4, .06); for (const u of [-12.6, -7, -1, 4.6]) kiste(m.balken, .16, 2.7, .16, u, 4.35, 2.5); }); // Vordach
  for (const u of [-10.6, -7.6, -3.6, -.6]) haupt.gaube(-1, u, 2.4); haupt.dachfenster(-1, 6, 3.4); haupt.dachfenster(-1, 8.6, 4.6);
  haupt.nord(() => { for (const x of [-4.8, -1.6, 1.6, 4.8]) { fenster(x, 4, 1.2, 1.25, { laden: 2 }); fenster(x, 6.7, 1.2, 1.25, { laden: 2 }); } for (const x of [-1.7, 1.7]) fenster(x, 9.9, 1.1, 1.2, { laden: 2 }); });

  // ---------- Ostflügel ----------
  mit(an(15, 0, -8.5, Math.PI / 2), () => {
    const ost = fluegel({ a: 7.5, l: 15, unten: 2, holzAb: 8.65, tr: 9.2, neig: .52, giebel: [-1.2, 1.3], holz: m.alt, balkenM: m.dunkel });
    kiste(m.sockel, 15.06, 1.7, 15, 0, 2.95, 7.53);
    ost.sued(() => { // Giebel mit dem Schriftzug
      for (const x of [-5.3, -2.65, 0, 2.65, 5.3]) { fenster(x, 4.05, 1.2, 1.25, { laden: 2 }); fenster(x, 6.85, 1.2, 1.25, { laden: 2 }); } for (const x of [-1.9, 1.9]) fenster(x, 9.9, 1.15, 1.2, { laden: 2 });
      const schrift = bild(1024, 160, x => x.clearRect(0, 0, 1024, 160)), male = () => { const c = schrift.image, x = c.getContext('2d'); x.clearRect(0, 0, 1024, 160); x.strokeStyle = '#8d9196'; x.lineWidth = 7; x.beginPath(); x.arc(90, 80, 56, 0, 7); x.moveTo(90, 38); x.lineTo(90, 128); x.moveTo(58, 66); x.lineTo(122, 66); x.stroke(); x.fillStyle = '#3b4046'; x.font = '500 150px Caveat,cursive'; x.fillText('Forggenhof', 200, 120, 800); schrift.needsUpdate = true; };
      male(); document.fonts?.load('500 150px Caveat').then(male, () => {});
      const f = new T.Mesh(new T.PlaneGeometry(8.2, 1.28), new T.MeshStandardMaterial({ map: schrift, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); f.receiveShadow = true; f.applyMatrix4(lage.clone().multiply(an(-1.6, 6.03, .035))); haus.add(f);
    });
    ost.seite(-1, () => { // Südseite: u nach Osten
      kiste(m.putz, 14.5, 3.9, 3, -.2, 3.95, 1.5); mit(an(0, 0, 3), () => { for (const u of [-5.6, -2, 1.6, 5.2]) fenster(u, 3.15, 2.7, 2.2, { fluegel: 3 }); lampe(-3.8, 5); lampe(3.4, 5); });
      balkon(-7.4, 7.1, 5.95, 3.1, [-5, -1.4, 2.4, 5.6], 2); for (const u of [-5.4, -1.8, 1.8, 5.2]) fenster(u, 6, 2, 2.2); for (const u of [-4, 0, 3.6]) stuhl(u, 5.95, 1.6, 0);
      kiste(m.alt, 7.6, 2.7, .1, 11.25, 7.35, .03); for (const u of [9.6, 12.9]) { fenster(u, 6.75, 1.2, 1.25, { laden: 2 }); fenster(u, 4.05, 1.2, 1.25, { laden: 2 }); }
    });
    ost.gaube(-1, -2.4, 3.1); ost.gaube(-1, 3.2, 3.1); ost.dachfenster(-1, 9.4, 4.6); ost.dachfenster(-1, 12.8, 4.6); ost.dachfenster(-1, 9.4, 1.6);
    ost.seite(1, () => { for (const u of [-12.5, -9, -5.5, -2, 1.5, 5]) { fenster(u, 6.75, 1.2, 1.25, { laden: 2 }); fenster(u, 4.05, 1.2, 1.25, { laden: 2 }); } }); for (const u of [-11, -7, -3, 1]) ost.dachfenster(1, u, 4.4);
    kiste(m.kupfer, .9, 2.4, .9, -.9, ost.first + .5, 6.6); kiste(m.gaube, 1.1, .1, 1.1, -.9, ost.first + 1.75, 6.6);
  });

  // ---------- Gelände ----------
  { const g = new T.PlaneGeometry(100, 80, beamer ? 66 : 100, beamer ? 53 : 80).rotateX(-Math.PI / 2).translate(8, 0, 0), p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) { const h = hausHoehe(p.getX(i), p.getZ(i)); p.setY(i, h < .02 ? -.25 : h); uv.push(p.getX(i) / 1100, -p.getZ(i) / 1100); } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const b = new T.Mesh(g, new T.MeshStandardMaterial({ map: rasen, color: '#dcdcc4', normalMap: normalen, normalScale: new T.Vector2(.5, .5), roughness: 1 })); b.receiveShadow = b.castShadow = true; haus.add(b); }
  const Y = HAUS.hof, belag = (ma, x0, x1, z0, z1, y) => kiste(ma, x1 - x0, .3, z1 - z0, (x0 + x1) / 2, y - .12, (z0 + z1) / 2);
  belag(m.platten, 7.5, 27, -1, 8.6, Y); belag(m.pflaster, 27, 37, -16, 6, Y); belag(m.pflaster, -17, -7.5, -19, 2, Y); belag(m.pflaster, -17, 37, -20, -16, Y - .01); belag(m.platten, -8.5, 8.5, 20, 23, .02);
  for (let i = 0; i < 5; i++) kiste(m.bluete2, .12, .02, 3.6, 33 , Y + .04, 0, 0, 0), kiste(m.bluete2, 4, .02, .12, 35, Y + .04, -14 + i * 3.4);
  for (const [x, z] of [[11, 5.6], [15, 6.6], [19, 4.8], [22.5, 6.6]]) tisch(x, Y, z, x > 14); for (const [x, z] of [[27.2, 1], [27.3, 4.2], [27, 7.4]]) knolle(m.stein, .85, x, Y + .35, z, .65);
  for (let i = 0; i < 46; i++) { const u = i / 46, x = 8.7 + u * 9 + zuf() * .8, z = 17.4 - u * 7.6 + zuf() * .7, h = hausHoehe(x, z); knolle(m.stein, .6 + zuf() * .4, x, h + .2 + (i % 3) * .55, z, .8); } // Natursteinmauer
  for (let i = 0; i < 26; i++) { const x = 9.5 + zuf() * 8, z = 20 + zuf() * 3.5; laub(m.busch, 1.2 + zuf() * .6, x, .8, z, 14); }
  // Laubbäume im Hof
  const baum = (ma, x, z, h, n) => { const y = hausHoehe(x, z); rohr(m.rinde, .2, h * .62, x, y + h * .31, z, .1); for (let i = 0; i < n; i++) { const a = i * 2.4, t = (i + .5) / n, d = h * .27 * Math.sin(Math.PI * (.2 + t * .75)), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, H = y + h * (.38 + t * .55); laub(ma, h * .16, X, H, Z, 12);
    if (i % 3 === 0) { const l = Math.hypot(d, h * .2), g = new T.CylinderGeometry(.04, .08, l, 5).translate(0, l / 2, 0).rotateZ(-Math.atan2(d, h * .2)).rotateY(-a); teil(m.rinde, g.translate(x, H - h * .2, z)); } } };
  baum(m.rot, 12.5, 11.2, 5.8, 14); baum(m.laub, 29, 7.8, 8, 16); baum(m.laub, -13, 9, 7, 14); baum(m.laub, 25, 15, 6.5, 14);
  // Geparkte Autos
  const parker = (f, x, z, w) => mit(an(x, Y + .03, z, w), () => { const l = mat(f, { metalness: .4, roughness: .3 }); kiste(l, 1.8, .6, 4.3, 0, .65, 0); kiste(l, 1.6, .1, 2, 0, 1.47, -.3); kiste(m.glas, 1.58, .5, 2.4, 0, 1.18, -.3); for (const a of [-.8, .8]) for (const b of [-1.35, 1.35]) teil(m.moebel, new T.CylinderGeometry(.33, .33, .25, 14).rotateZ(Math.PI / 2).translate(a, .33, b)); });
  parker('#20242b', -14, -6, 1.45); parker('#15171b', -14, -2.6, 1.5); parker('#8b98a8', 35, -12.3, 1.57); parker('#7b1620', 35, -5.5, 1.57);

  // Alles verschmelzen
  for (const [ma, liste] of toepfe) {
    const n = liste.reduce((a, g) => a + g.attributes.position.count, 0), g = new T.BufferGeometry();
    for (const [k, b] of [['position', 3], ['normal', 3], ['uv', 2]]) { const f = new Float32Array(n * b); let o = 0; for (const q of liste) { f.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(f, b)); }
    const netz = new T.Mesh(g, ma); netz.castShadow = netz.receiveShadow = true; haus.add(netz); liste.forEach(q => q.dispose());
  }
  // Nachbarhäuser, einfach gehalten
  for (const [x, z, w, b, l] of [[-88, 8, .25, 5, 7], [88, -10, -.35, 5, 7]]) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = w; const netz = (geo, ma) => { const n = new T.Mesh(geo, ma); n.castShadow = n.receiveShadow = true; g.add(n); };
    netz(new T.BoxGeometry(b * 2, 5, l * 2).translate(0, 2.5, 0), mat('#f0ebdf')); const f = new T.Shape([[-b, 5], [b, 5], [0, 5 + b * .55]].map(p => new T.Vector2(...p))); netz(new T.ExtrudeGeometry(f, { depth: l * 2, bevelEnabled: false }).translate(0, 0, -l), mat('#8a5630'));
    for (const k of [-1, 1]) { const q = Math.atan(.55), L = (b + 1) / Math.cos(q); netz(new T.BoxGeometry(L, .25, l * 2 + 2).rotateZ(-k * q).translate(k * (b + 1) / 2, 5 + b * .55 - (b + 1) / 2 * .55 + .15, 0), mat('#a4502f')); }
    for (const k of [-1, 1]) for (const y of [1, 3.3]) for (const u of [-3, 0, 3]) netz(new T.BoxGeometry(1.1, 1.2, .08).translate(u, y + .6, k * (l + .02)), m.glas); s.add(g);
  }
  return haus;
}
