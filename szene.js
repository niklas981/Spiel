// Die 3D-Ansicht des Rennens: live gerendert, mit Sonne, Schatten und Asphalt.
// art 'handy' zeigt nur das eigene Auto von hinten, art 'beamer' die ganze Strecke mit allen Autos.
let dreiD;
const ladeDrei = () => dreiD ??= import('./lib/three.module.min.js').catch(() => null);

function Szene(T, halter, kurs, art, autos) {
  const beamer = art === 'beamer', { breite: B, rand: R } = RENNEN, N = RUNDE;
  let saat = 7; const zuf = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  let dichte = Math.min(devicePixelRatio || 1, beamer ? 1.5 : 1.75);
  r.setPixelRatio(dichte); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  halter.append(r.domElement);
  const s = new T.Scene(), himmel = new T.Color('#a9d3ee');
  s.background = himmel; if (!beamer) s.fog = new T.Fog('#c3dcea', 90, 420);
  const kam = new T.PerspectiveCamera(beamer ? 32 : 62, 1, .3, 900);

  // Licht: tief stehende Sonne mit Schatten, dazu Himmelslicht und Spiegelungen auf dem Lack.
  const richtung = new T.Vector3(-.62, .62, .48).normalize(), sonne = new T.DirectionalLight('#ffe3b8', 3.4);
  sonne.castShadow = true; sonne.shadow.mapSize.set(beamer ? 4096 : 1024, beamer ? 4096 : 1024); sonne.shadow.normalBias = beamer ? .12 : .04; sonne.shadow.bias = -.0004;
  const w = beamer ? 135 : 34; Object.assign(sonne.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 420 });
  s.add(sonne, sonne.target, new T.HemisphereLight('#bfe0ff', '#5b7a3c', 1.15));
  const sonneAuf = (x, z) => { const k = beamer ? 0 : 68 / 1024; if (k) { x = Math.round(x / k) * k; z = Math.round(z / k) * k; } sonne.target.position.set(x, 0, z); sonne.position.set(x, 0, z).addScaledVector(richtung, 200); };
  sonneAuf(0, 0);
  { const u = new T.Scene(), kugel = new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;void main(){vec3 c=p.y>0.?mix(vec3(.85,.92,1.),vec3(.25,.5,.85),pow(p.y,.6)):vec3(.16,.2,.1);c+=vec3(14.,11.,7.)*pow(max(0.,dot(normalize(p),vec3(${richtung.toArray().map(v => v.toFixed(3)).join(',')}))),220.);gl_FragColor=vec4(c,1.);}` }));
    u.add(kugel); const g = new T.PMREMGenerator(r); s.environment = g.fromScene(u, .02).texture; s.environmentIntensity = .55; g.dispose(); }

  // ---------- Texturen ----------
  const bild = (b, h, tu, farbe = true) => { const c = document.createElement('canvas'); c.width = b; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); tu(x, c); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); if (farbe) t.colorSpace = T.SRGBColorSpace; return t; };
  // Körnung als Höhenbild. Daraus entstehen Farbe, Rauheit und die Normalen, die das Licht streuen.
  const AB = 512, AH = 1024, hoehe = new Float32Array(AB * AH);
  { const grob = Array.from({ length: 64 * 128 }, zuf);
    for (let y = 0; y < AH; y++) for (let x = 0; x < AB; x++) { const gx = x / 8, gy = y / 8, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, g = (a, b) => grob[(b % 128) * 64 + a % 64]; hoehe[y * AB + x] = .45 * ((g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy) + .55 * zuf(); }
    for (let i = 0; i < 9; i++) { let x = zuf() * AB, y = zuf() * AH; for (let k = 0; k < 220; k++) { x += (zuf() - .5) * 3.4; y += 1 + zuf(); for (const d of [0, 1]) hoehe[((y | 0) % AH) * AB + ((x + d + AB | 0) % AB)] = -.9; } } } // Risse
  const asphalt = bild(AB, AH, x => {
    const d = x.createImageData(AB, AH);
    for (let i = 0; i < hoehe.length; i++) { const u = (i % AB) / AB, spur = Math.exp(-(((u - .33) / .07) ** 2)) + Math.exp(-(((u - .67) / .07) ** 2)), g = 70 + hoehe[i] * 46 - spur * 15 + (hoehe[i] > .82 ? 26 : 0); d.data.set([g, g, g * 1.04, 255], i * 4); }
    x.putImageData(d, 0, 0);
    x.fillStyle = '#26262a66'; for (const [a, b, c, e] of [[60, 120, 130, 210], [300, 610, 120, 170], [180, 830, 90, 120]]) x.fillRect(a, b, c, e); // Flicken
    x.globalAlpha = .88; x.fillStyle = '#eeeae0'; x.fillRect(14, 0, 11, AH); x.fillRect(AB - 25, 0, 11, AH); for (let y = 0; y < AH; y += 512) x.fillRect(AB / 2 - 5, y + 60, 10, 260);
    x.globalAlpha = .5; x.fillStyle = '#55555a'; for (let i = 0; i < 900; i++) x.fillRect([14, AB - 25, AB / 2 - 5][i % 3] + zuf() * 10, zuf() * AH, 2, 2 + zuf() * 3); // abgefahrene Farbe
  });
  const normalen = bild(AB, AH, x => {
    const d = x.createImageData(AB, AH), h = (a, b) => hoehe[((b + AH) % AH) * AB + (a + AB) % AB];
    for (let y = 0; y < AH; y++) for (let a = 0; a < AB; a++) { const nx = (h(a - 1, y) - h(a + 1, y)) * .9, ny = (h(a, y + 1) - h(a, y - 1)) * .9, l = Math.hypot(nx, ny, 1); d.data.set([(nx / l * .5 + .5) * 255, (ny / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (y * AB + a) * 4); }
    x.putImageData(d, 0, 0);
  }, false);
  const rasen = bild(512, 512, x => { x.fillStyle = '#5f8d3a'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const h = 78 + zuf() * 34, l = 22 + zuf() * 22; x.fillStyle = `hsla(${h - 8},36%,${l}%,.5)`; x.fillRect(zuf() * 512, zuf() * 512, 1 + zuf() * 1.5, 2 + zuf() * 5); } });

  // ---------- Strecke ----------
  // Band entlang der Mittellinie zwischen zwei Querabständen (und Höhen).
  function band(a, b, ha, hb, kachel, mat, schatten) {
    const p = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) { const o = STRECKE[i % N]; for (const [q, h, u] of [[a, ha, 0], [b, hb, 1]]) { p.push(o.x - o.tz * q, h, o.z + o.tx * q); uv.push(u, i / N * Math.round(N / kachel)); } if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    // Der Übergang vom letzten zum ersten Punkt bekommt dieselbe Normale.
    const n = g.attributes.normal; if (ha === hb) for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!schatten; s.add(m); return m;
  }
  const strasse = new T.MeshStandardMaterial({ map: asphalt, normalMap: normalen, normalScale: new T.Vector2(.9, .9), roughness: .82, metalness: 0, side: T.DoubleSide });
  band(-B, B, .03, .03, 24, strasse);
  const curb = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .6, map: bild(8, 64, x => { x.fillStyle = '#f3efe6'; x.fillRect(0, 0, 8, 64); x.fillStyle = '#c9202c'; x.fillRect(0, 0, 8, 32); }) });
  band(-B - .9, -B, .05, .05, 3, curb); band(B, B + .9, .05, .05, 3, curb);
  const blech = new T.MeshStandardMaterial({ color: '#cfd4d8', metalness: .75, roughness: .38, side: T.DoubleSide });
  for (const q of [-R, R]) { band(q, q + .01, .45, .85, 4, blech, true); band(q, q + .01, .95, 1.0, 4, blech, true); }
  const pfosten = new T.InstancedMesh(new T.BoxGeometry(.12, 1, .12), blech, Math.floor(N / 4) * 2), M = new T.Matrix4();
  for (let i = 0; i < pfosten.count; i++) { const o = ort((i >> 1) * 4, i % 2 ? R + .1 : -R - .1); pfosten.setMatrixAt(i, M.makeTranslation(o.x, .5, o.z)); }
  pfosten.castShadow = true; s.add(pfosten);
  rasen.repeat.set(90, 90);
  const boden = new T.Mesh(new T.PlaneGeometry(1100, 1100), new T.MeshStandardMaterial({ map: rasen, color: '#dcdcc4', roughness: 1, normalMap: normalen, normalScale: new T.Vector2(.5, .5) })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; s.add(boden);

  // Start und Ziel
  const karo = bild(128, 16, x => { for (let i = 0; i < 16; i++) for (const k of [0, 1]) { x.fillStyle = (i + k) % 2 ? '#151515' : '#f4f4f0'; x.fillRect(i * 8, k * 8, 8, 8); } });
  const legen = (g, mat, weg, quer, y) => { const o = ort(weg, quer), m = new T.Mesh(g, mat); m.quaternion.setFromEuler(new T.Euler(0, o.w + Math.PI, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0))); m.position.set(o.x, y, o.z); m.receiveShadow = true; s.add(m); return m; };
  legen(new T.PlaneGeometry(B * 2, 1.6), new T.MeshStandardMaterial({ map: karo, roughness: .8 }), 2.6, 0, .045);
  { const g = new T.Group(), o = ort(2.6), rot = new T.MeshStandardMaterial({ color: '#8c1f3c', roughness: .5 });
    for (const q of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.28, .34, 6.4, 12), blech); m.position.set(q * (R + 1), 3.2, 0); m.castShadow = true; g.add(m); }
    const schild = bild(1024, 128, x => { x.fillStyle = '#4b0d2b'; x.fillRect(0, 0, 1024, 128); for (let i = 0; i < 64; i++) for (const k of [0, 1, 6, 7]) { x.fillStyle = (i + k) % 2 ? '#151515' : '#f4f4f0'; x.fillRect(i * 16, k * 16, 16, 16); } x.fillStyle = '#ffe2a6'; x.font = '58px Lilita,"Arial Black",sans-serif'; x.textAlign = 'center'; x.fillText('FINALE', 512, 85); }), sm = new T.MeshStandardMaterial({ map: schild, roughness: .6 });
    const b = new T.Mesh(new T.BoxGeometry(R * 2 + 2.6, 1.9, .4), [rot, rot, rot, rot, sm, sm]); b.position.y = 5.8; b.castShadow = true; g.add(b); g.position.set(o.x, 0, o.z); g.rotation.y = o.w; s.add(g); }

  // Turbofelder und Reifenstapel
  const pfeil = bild(128, 128, x => { x.clearRect(0, 0, 128, 128); x.fillStyle = '#ffc21f'; for (const y of [8, 48, 88]) { x.beginPath(); x.moveTo(10, y + 34); x.lineTo(64, y); x.lineTo(118, y + 34); x.lineTo(118, y + 18 + 34); x.lineTo(64, y + 20); x.lineTo(10, y + 52); x.fill(); } });
  const pm = new T.MeshStandardMaterial({ map: pfeil, emissiveMap: pfeil, emissive: '#ffffff', emissiveIntensity: .9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [weg, q] of kurs.turbo) legen(new T.PlaneGeometry(beamer ? 5 : 3.4, beamer ? 6 : 4.4), pm, weg, q, .06);
  const gummi = new T.MeshStandardMaterial({ color: '#1b1b1d', roughness: .9 }), weiss = new T.MeshStandardMaterial({ color: '#e9e4da', roughness: .8 });
  for (const [weg, q] of kurs.reifen) { const o = ort(weg, q); for (let k = 0; k < 4; k++) { const m = new T.Mesh(new T.TorusGeometry(.62, .24, 10, 20), k % 2 ? weiss : gummi); m.rotation.x = Math.PI / 2; m.position.set(o.x, .24 + k * .44, o.z); m.castShadow = m.receiveShadow = true; if (beamer) { m.scale.setScalar(1.35); m.position.y *= 1.35; } s.add(m); } }

  baueHaus(T, s, { bild, rasen, normalen, zuf, beamer });

  // Bäume, nur mit Abstand zur Strecke, und Berge am Horizont
  { const frei = (x, z, d) => STRECKE.every((p, i) => i % 5 || Math.hypot(p.x - x, p.z - z) > d), orte = [];
    for (let v = 0; v < 2600 && orte.length < (beamer ? 210 : 260); v++) { const x = (zuf() - .5) * 330, z = zuf() < .45 ? -62 - zuf() * 60 : (zuf() - .5) * 230, [hx, hz] = imHaus(x, z), nachbar = Math.abs(Math.abs(x) - 88) < 13 && Math.abs(z) < 21; if (!nachbar && !(hx > -24 && hx < 46 && hz > -27 && hz < 32) && frei(x, z, R + 3.5) && !(beamer && z > 62 && Math.abs(x) < 125)) orte.push([x, z, .75 + zuf() * .7]); }
    const stamm = new T.InstancedMesh(new T.CylinderGeometry(.22, .32, 2, 6), new T.MeshStandardMaterial({ color: '#5b4028', roughness: 1 }), orte.length);
    // Tannen: fünf Lagen Zweige, der Rand ist aus der Textur ausgeschnitten
    const zweig = bild(512, 128, x => { x.clearRect(0, 0, 512, 128); for (let i = 0; i < 1500; i++) { const a = zuf() * 512, y = zuf() * 118, l = 30 + zuf() * 50 + y * .15; x.strokeStyle = `hsl(0,0%,${l}%)`; x.lineWidth = 2; const L = 8 + zuf() * (20 - (a % 32 - 16) ** 2 * .06); for (const q of [-12, 0, 12]) { const X = (a + q + 512) % 512; if (y + L < 128 - Math.abs(X % 32 - 16) * 1.9) { x.beginPath(); x.moveTo(X, y); x.lineTo(X + (zuf() - .5) * 9, y + L); x.stroke(); } } } x.fillStyle = '#4a4a4a'; x.globalCompositeOperation = 'destination-over'; x.fillRect(0, 0, 512, 62); });
    const nadel = new T.MeshStandardMaterial({ map: zweig, alphaTest: .4, side: T.DoubleSide, roughness: 1, envMapIntensity: .3 }), kronen = [[2.3, 2.6, 2.5], [2, 2.5, 3.7], [1.6, 2.3, 4.9], [1.2, 2.1, 6], [.8, 1.9, 7.1]].map(([a, h, y]) => [new T.InstancedMesh(new T.ConeGeometry(a, h, 12, 1, true), nadel, orte.length), y]);
    const Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), F = new T.Color();
    orte.forEach(([x, z, g], i) => { Q.setFromAxisAngle(new T.Vector3(0, 1, 0), zuf() * 6); S.setScalar(g); stamm.setMatrixAt(i, M.compose(P.set(x, g, z), Q, S)); F.setHSL(.27 + zuf() * .07, .38, .24 + zuf() * .1); for (const [k, y] of kronen) { k.setMatrixAt(i, M.compose(P.set(x, y * g, z), Q, S)); k.setColorAt(i, F); } });
    for (const m of [stamm, ...kronen.map(k => k[0])]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; s.add(m); }
    if (!beamer) { const fels = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, fog: false });
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, alpen = Math.sin(a) > -.25, d = 440 + zuf() * 90, h = alpen ? 55 + zuf() * 75 : 28 + zuf() * 22, g = new T.ConeGeometry(105 + zuf() * 70, h, 18, 14), p = g.attributes.position, f = []; for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y < h / 2 - 1) p.setXYZ(k, p.getX(k) * (.85 + zuf() * .3), y + (zuf() - .5) * 7, p.getZ(k) * (.85 + zuf() * .3)); const c = new T.Color(!alpen ? '#3f5e3c' : y > h * (.12 + zuf() * .12) ? '#ffffff' : y > -h * .22 ? '#7f8b98' : '#4f6f57').lerp(new T.Color('#a9c9de'), alpen ? .38 : .18); f.push(c.r, c.g, c.b); } g.setAttribute('color', new T.Float32BufferAttribute(f, 3)); const m = new T.Mesh(g, fels); m.position.set(Math.cos(a) * d, h / 2 - 8, Math.sin(a) * d); s.add(m); }
      // Forggensee vor den Bergen und Himmel mit Wolken
      const see = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshStandardMaterial({ color: '#4f86a8', roughness: .15, metalness: .3, fog: false })); see.scale.set(330, 75, 1); see.rotation.x = -Math.PI / 2; see.position.set(40, .3, 265); s.add(see);
      const wolken = bild(2048, 512, x => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#3f86cf'); g.addColorStop(.75, '#9fcdee'); g.addColorStop(1, '#dcebf3'); x.fillStyle = g; x.fillRect(0, 0, 2048, 512); for (let i = 0; i < 16; i++) { const X = zuf() * 2048, Y = 250 + zuf() * 180, b = 60 + zuf() * 130; for (let k = 0; k < 34; k++) { const r = 12 + zuf() * 30, a = X + (zuf() + zuf() - 1) * b, c = Y - zuf() * 26 * (1 - Math.abs(a - X) / b); for (const o of [-2048, 0, 2048]) { const q = x.createRadialGradient(a + o, c, 0, a + o, c, r); q.addColorStop(0, '#ffffff58'); q.addColorStop(1, '#ffffff00'); x.fillStyle = q; x.fillRect(a + o - r, c - r, r * 2, r * 2); } } } });
      const dom = new T.Mesh(new T.SphereGeometry(780, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ map: wolken, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false })); dom.position.y = -12; dom.renderOrder = -1; s.add(dom); }
  }

  // ---------- Autos ----------
  function baueAuto(farbe, name) {
    const g = new T.Group(), k = new T.Group(); g.add(k);
    const lack = new T.MeshPhysicalMaterial({ color: farbe, metalness: .25, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 }), dunkel = new T.MeshStandardMaterial({ color: '#15161a', roughness: .5, metalness: .4 }), glas = new T.MeshPhysicalMaterial({ color: '#0d1622', roughness: .05, metalness: .3, clearcoat: 1 }), creme = new T.MeshStandardMaterial({ color: '#fff4e3', roughness: .4 });
    const teil = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; k.add(m); return m; };
    // Seitenansicht als Umriss, zur Breite ausgezogen. Vorn ist +z.
    const profil = (pts, br, mat, rund) => { const f = new T.Shape(); f.moveTo(...pts[0]); pts.slice(1).forEach(p => f.lineTo(...p)); const geo = new T.ExtrudeGeometry(f, { depth: br - rund * 2, bevelEnabled: true, bevelSize: rund, bevelThickness: rund, bevelSegments: 4, steps: 1 }); geo.translate(0, 0, -(br - rund * 2) / 2); geo.rotateY(-Math.PI / 2); return teil(geo, mat, 0, 0, 0); };
    profil([[-1.95, .42], [-1.98, .78], [-1.7, .9], [-.6, .93], [.75, .86], [1.75, .66], [2.02, .5], [1.98, .34], [-1.85, .34]], 1.78, lack, .1);
    profil([[-1.35, .92], [-.85, 1.3], [.1, 1.32], [.85, .9]], 1.36, glas, .07);
    teil(new T.BoxGeometry(1.2, .05, .9), lack, 0, 1.39, -.38);
    for (const x of [-.3, .3]) { teil(new T.BoxGeometry(.2, .012, .9), creme, x, 1.42, -.38); const h = teil(new T.BoxGeometry(.2, .02, 1.15), creme, x, .955, 1.1); h.rotation.x = .165; h.position.y = .9; }
    teil(new T.BoxGeometry(1.75, .07, .4), dunkel, 0, 1.26, -1.8); for (const x of [-.6, .6]) teil(new T.BoxGeometry(.07, .35, .2), dunkel, x, 1.08, -1.78);
    teil(new T.BoxGeometry(1.7, .12, .3), dunkel, 0, .3, 1.95); teil(new T.BoxGeometry(1.5, .2, .12), dunkel, 0, .4, -2.02);
    const vorn = new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff3cf', emissiveIntensity: 1.6 }), hinten = new T.MeshStandardMaterial({ color: '#7a0c12', emissive: '#ff1a1a', emissiveIntensity: .5 });
    for (const x of [-.62, .62]) { teil(new T.BoxGeometry(.38, .13, .1), vorn, x, .62, 2.02); teil(new T.BoxGeometry(.42, .13, .06), hinten, x, .72, -2.07); }
    const reif = new T.CylinderGeometry(.37, .37, .3, 20).rotateZ(Math.PI / 2), felge = new T.CylinderGeometry(.22, .22, .32, 6).rotateZ(Math.PI / 2), raeder = [];
    for (const z of [1.25, -1.25]) for (const x of [-.86, .86]) { const a = new T.Group(), d = new T.Group(); for (const [ge, ma] of [[reif, gummi], [felge, blech]]) { const m = new T.Mesh(ge, ma); m.castShadow = true; d.add(m); } a.add(d); a.position.set(x, .37, z); g.add(a); raeder.push([a, d, z > 0]); }
    const feuer = new T.Group(); for (const x of [-.4, .4]) { const f = new T.Mesh(new T.ConeGeometry(.13, .9, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: .85 })); f.position.set(x, .42, -2.5); feuer.add(f); } feuer.visible = false; k.add(feuer);
    if (beamer) { g.scale.setScalar(2.7);
      const t = bild(512, 96, x => { x.font = '800 54px Figtree,sans-serif'; const b = Math.min(500, x.measureText(name).width + 50); x.fillStyle = '#fff4e3'; x.beginPath(); x.roundRect(256 - b / 2, 4, b, 84, 30); x.fill(); x.lineWidth = 8; x.strokeStyle = farbe; x.stroke(); x.fillStyle = '#2a0718'; x.textAlign = 'center'; x.fillText(name, 256, 65, 450); }), sp = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(13.5, 2.53, 1); sp.position.y = 3.6; sp.renderOrder = 9; g.add(sp); }
    s.add(g); return { g, k, raeder, hinten, feuer, roll: 0 };
  }
  const wagen = new Map(autos.map(a => [a.t, baueAuto(a.farbe, a.name)]));

  // ---------- Kamera ----------
  let vorher = performance.now(), kw = null, langsam = 0, br = 0, ho = 0;
  function passeAn() {
    const b = halter.clientWidth, h = halter.clientHeight; if (!b || !h) return false;
    if (b !== br || h !== ho) { br = b; ho = h; r.setSize(b, h, false); kam.aspect = b / h; if (!beamer) kam.fov = b < h ? 68 : 52; kam.updateProjectionMatrix();
      if (beamer) for (let d = 150; d < 700; d += 4) { // so nah heran, dass die ganze Strecke im Bild bleibt
        kam.position.set(0, d * .86, d * .51 + 2); kam.lookAt(0, 0, 2); kam.position.z -= 3; kam.updateMatrixWorld();
        const v = new T.Vector3(); if (STRECKE.every((p, i) => i % 6 || (v.set(p.x - p.tz * Math.sign(p.x * -p.tz) * 9, p.z < 0 ? 8 : 0, p.z + p.tx * Math.sign(p.z * p.tx) * 9).project(kam), Math.abs(v.x) < .99 && Math.abs(v.y) < .98))) break; } }
    return true;
  }

  return {
    el: r.domElement,
    male(liste) {
      const jetzt = performance.now(), dt = Math.min(.1, (jetzt - vorher) / 1000); const roh = jetzt - vorher; vorher = jetzt;
      if (!passeAn()) return;
      for (const a of liste) {
        const c = wagen.get(a.t); if (!c) continue;
        c.g.position.set(a.x, .03, a.z); c.g.rotation.y = a.w; c.roll += (a.v || 0) * dt / (beamer ? .78 : .37);
        for (const [achse, rad, vo] of c.raeder) { rad.rotation.x = c.roll; if (vo) achse.rotation.y = -(a.lenk || 0) * .45; }
        c.k.rotation.z = (a.lenk || 0) * Math.min(1, Math.abs(a.v) / 15) * .045; c.k.rotation.x = a.bremst ? .02 : a.gas ? -.015 : 0; c.k.position.y = a.stoss ? Math.sin(jetzt / 18) * .05 : 0;
        c.hinten.emissiveIntensity = a.bremst ? 4 : .5; c.feuer.visible = a.schub > 0; c.feuer.scale.z = .8 + Math.sin(jetzt / 22) * .25;
      }
      if (!beamer) {
        const a = liste[0]; if (kw === null) kw = a.w;
        kw += Math.atan2(Math.sin(a.w - kw), Math.cos(a.w - kw)) * Math.min(1, dt * 5);
        const weit = 7.2 + Math.max(0, a.v) * .05 + (a.schub > 0 ? .8 : 0);
        kam.position.set(a.x - Math.sin(kw) * weit, 3.3, a.z - Math.cos(kw) * weit); kam.lookAt(a.x + Math.sin(kw) * 5, .9, a.z + Math.cos(kw) * 5);
        sonneAuf(a.x + Math.sin(kw) * 18, a.z + Math.cos(kw) * 18);
      }
      r.render(s, kam);
      // Schwächere Geräte: erst Auflösung senken, dann kleinere Schatten.
      if (roh < 400) langsam = langsam * .96 + (roh > 34 ? 1 : 0) * .04;
      if (langsam > .6) { langsam = 0; if (dichte > .8) { dichte = Math.max(.75, dichte * .75); r.setPixelRatio(dichte); br = 0; } else if (r.shadowMap.type !== T.PCFShadowMap) { r.shadowMap.type = T.PCFShadowMap; s.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } }
    },
    weg() { s.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { for (const k of ['map', 'normalMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); }); }); s.environment?.dispose(); r.dispose(); r.forceContextLoss(); r.domElement.remove(); },
  };
}

// Ersatz für Geräte ohne 3D: dieselbe Strecke von oben.
function Flach(halter, kurs, art, autos) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); halter.append(c);
  const farbe = Object.fromEntries(autos.map(a => [a.t, a.farbe]));
  return { el: c, weg() { c.remove(); }, male(liste) {
    const b = halter.clientWidth, h = halter.clientHeight, eigen = art === 'handy' && liste[0]; if (!b || !h) return;
    c.width = b; c.height = h; x.fillStyle = '#5f8d3a'; x.fillRect(0, 0, b, h); x.translate(b / 2, eigen ? h * .7 : h / 2);
    if (eigen) { const m = b / 32; x.scale(m, m); x.rotate(Math.PI + eigen.w); x.translate(-eigen.x, -eigen.z); } else { const m = Math.min(b / 235, h / 140); x.scale(m, m); }
    x.fillStyle = '#b5552f'; x.beginPath(); HAUSRISS.forEach(p => x.lineTo(...p)); x.fill(); x.lineJoin = 'round'; for (const [f, w] of [['#f3efe6', 14], ['#55555a', 12]]) { x.strokeStyle = f; x.lineWidth = w; x.beginPath(); STRECKE.forEach((p, i) => i ? x.lineTo(p.x, p.z) : x.moveTo(p.x, p.z)); x.closePath(); x.stroke(); }
    const punkt = (p, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(p.x, p.z, r, 0, 7); x.fill(); };
    kurs.turbo.forEach(([s, q]) => punkt(ort(s, q), 1.8, '#ffc21f')); kurs.reifen.forEach(([s, q]) => punkt(ort(s, q), 1, '#1b1b1d'));
    { const o = ort(2.6); x.save(); x.translate(o.x, o.z); x.rotate(-o.w); x.fillStyle = '#fff'; x.fillRect(-6, -.8, 12, 1.6); x.restore(); }
    for (const a of liste) { const g = eigen ? 1 : 2.1; x.save(); x.translate(a.x, a.z); x.rotate(-a.w); x.fillStyle = farbe[a.t]; x.strokeStyle = '#fff4e3'; x.lineWidth = .2 * g; x.beginPath(); x.roundRect(-.9 * g, -2 * g, 1.8 * g, 4 * g, .5 * g); x.fill(); x.stroke(); x.fillStyle = '#0d1622'; x.fillRect(-.65 * g, -.2 * g, 1.3 * g, .9 * g); x.restore(); }
  } };
}
async function Ansicht(halter, kurs, art, autos) {
  const T = await ladeDrei();
  if (T) try { return Szene(T, halter, kurs, art, autos); } catch (e) { console.warn('3D nicht verfügbar', e); halter.replaceChildren(); }
  return Flach(halter, kurs, art, autos);
}
