// Die Spielwand am Beamer. Sie hält den ganzen Spielstand, wertet aus und schickt ihn an die Handys.
const TYPEN = {
  quiz: ['Quizfrage', 'Wer zuerst buzzert, darf antworten.'],
  hinweise: ['Wer oder was bin ich?', 'Die Hinweise werden immer leichter. Wer es weiß, buzzert.'],
  pixel: ['Pixelbild', 'Das Bild wird langsam scharf. Wer es erkennt, buzzert.'],
  song: ['Hit-Raten', 'Der Song läuft. Wer ihn erkennt, buzzert.'],
  melodie: ['Melodie-Raten', 'Eine Melodie ohne Text. Wer sie erkennt, buzzert.'],
  schaetzen: ['Schätzfrage', 'Alle Teams tippen eine Zahl ins Handy. Der beste Tipp gewinnt.'],
  wahrfalsch: ['Wahr oder falsch?', 'Alle Teams antworten am Handy. Bei Gleichstand gewinnt das schnellere Team.'],
  sortieren: ['Sortieren', 'Alle Teams sortieren am Handy. Bei Gleichstand gewinnt das schnellere Team.'],
  merken: ['Merkspiel', 'Prägt euch die Bestellung ein und tippt danach am Handy an, was dabei war.'],
  sprint: ['Sprint', 'Tippt zehn Sekunden lang so schnell ihr könnt auf euer Handy.'],
  folge: ['Farbfolge', 'Der Beamer zeigt eine Farbfolge, ihr tippt sie am Handy nach. Wer einen Fehler macht, ist raus. Jede Runde wird die Folge länger und schneller.'],
  stoppuhr: ['Stoppuhr', 'Drückt nach genau 10 Sekunden auf Stopp. Die Uhr verschwindet nach drei Sekunden.'],
};
const DAUER = { schaetzen: 60, wahrfalsch: 60, sortieren: 75, merken: 45, sprint: 10, stoppuhr: 20 };
const MERKZEIT = 12, KOERNER = [4, 6, 8, 11, 15, 21, 32, 56, 160], ZIEL = 10000;

function Beamer(root) {
  const alt = merke.lies('spiel');
  const S = alt?.v === 1 ? alt : { v: 1, raum: zufall(4), key: zufall(12), teams: FARBEN.map(f => ({ name: 'Team ' + f[0], punkte: 0, cid: null })), fertig: {}, zurueck: [], ansicht: 'aufbau', cur: null };
  const sitzung = zufall(8), gesehen = {};
  let n = 0, korrigieren = false, testhandy = null, bots = false, online = false, leitungsQR = false, frageNeu = false;
  let ton = null, tonIndex = -1, melodieEnde = 0;
  const audios = {};
  // Nach einem Neuladen läuft ein begonnenes Minispiel nicht weiter, sondern beginnt mit der Erklärung.
  if (S.cur?.final) { if (['folge', 'run'].includes(S.cur.ph)) S.cur.ph = 'runde', S.cur.meldung = 'Die Runde wird wiederholt.'; }
  else if (S.cur && ['count', 'zeigen', 'run', 'open', 'buzzed'].includes(S.cur.ph)) S.cur = neu(S.cur.c, S.cur.r);

  root.className = 'beamer';
  const feld = (q = S.cur) => q.final ? FINALE : KATEGORIEN[q.c].felder[q.r];
  const verbunden = i => !!S.teams[i].cid && Date.now() - (gesehen[i] || 0) < 13000;
  const adresse = location.origin + location.pathname;
  const link = x => adresse + '?' + x + (LOKAL ? '&b=' + encodeURIComponent(LOKAL) : '');

  // ---------- Ton ----------
  let ac;
  const klang = () => { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; } catch { return null; } };
  function piep(hz, ab = 0, lang = .2, form = 'triangle', laut = .25) {
    const a = klang(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + ab;
    o.type = form; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + lang);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + lang + .05); return o;
  }
  const effekt = {
    buzz: () => { piep(330, 0, .35, 'square', .16); piep(247, .1, .4, 'square', .16); },
    richtig: () => [523, 659, 784, 1047].forEach((h, i) => piep(h, i * .09, .35)),
    falsch: () => { piep(165, 0, .5, 'sawtooth', .16); piep(117, .15, .6, 'sawtooth', .16); },
    tick: () => piep(880, 0, .09), los: () => piep(1320, 0, .5),
    sieg: () => [523, 523, 523, 698, 880, 1047].forEach((h, i) => piep(h, [0, .15, .3, .45, .75, 1.05][i], i > 4 ? 1.2 : .4)),
  };
  let toene = [];
  function stille() { if (ton) ton.pause(); ton = null; tonIndex = -1; toene.forEach(o => { try { o.stop(); } catch {} }); toene = []; melodieEnde = 0; }
  function spieleSong(i, s) {
    if (tonIndex === i) { stille(); return; }
    stille();
    const a = audios[s[0]]; if (!a) return;
    ton = a; tonIndex = i; a.onended = () => { tonIndex = -1; ton = null; male(); };
    a.play().catch(() => { stille(); male(); });
  }
  function spieleMelodie(f) {
    if (melodieEnde > Date.now()) return stille();
    stille(); klang();
    let t = .1; const schlag = 60 / f.tempo;
    for (const x of f.noten.split(' ')) {
      const [note, l] = x.split(':'), lang = (l ? +l : 1) * schlag;
      const hz = 440 * 2 ** (('C D EF G A B'.indexOf(note[0]) + 12 * (+note[1] + 1) - 69) / 12);
      toene.push(piep(hz, t, lang * .95, 'triangle', .35), piep(hz * 2, t, lang * .6, 'sine', .08)); t += lang;
    }
    toene = toene.filter(Boolean); melodieEnde = Date.now() + t * 1000; setTimeout(male, t * 1000 + 80);
  }

  // Hörproben kommen kurz vor der Show von iTunes und werden im Browser vorgeladen.
  const alleSongs = KATEGORIEN.flatMap(k => k.felder.flatMap(f => f.song ? [f.song] : f.songs || []));
  const einfach = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  function sucheSong(s) {
    return new Promise(ok => {
      const cb = 'kw' + zufall(9), el = document.createElement('script');
      const ende = r => { clearTimeout(z); delete window[cb]; el.remove(); ok(r); };
      const z = setTimeout(() => ende(null), 12000);
      window[cb] = d => ende(d.results?.find(x => x.previewUrl && einfach(x.artistName).includes(einfach(s[1])) && einfach(x.trackName).startsWith(einfach(s[0])) && !/live|karaoke|remix|instrumental/i.test(x.trackName + x.collectionName))?.previewUrl || null);
      el.onerror = () => ende(null);
      el.src = `https://itunes.apple.com/search?country=DE&media=music&entity=song&limit=25&term=${encodeURIComponent(s[1] + ' ' + s[0])}&callback=${cb}`;
      document.head.append(el);
    });
  }
  let songStatus = VORSCHAU ? 'In dieser Vorschau kann keine echte Musik laufen. Auf der fertigen Webseite geht es.' : '';
  const ladeTon = (s, url) => new Promise(r => { const a = new Audio(); a.preload = 'auto'; a.oncanplaythrough = () => { audios[s[0]] = a; r(true); }; a.onerror = () => r(false); setTimeout(() => r(false), 12000); a.src = url; a.load(); });
  async function ladeSongs() {
    if (VORSCHAU) return;
    const fehlt = [];
    for (const [i, s] of alleSongs.entries()) {
      if (audios[s[0]]) continue;
      songStatus = `Musik wird geladen, ${i + 1} von ${alleSongs.length} …`; aufbauStatus();
      let ok = s[3] && await ladeTon(s, s[3]);
      // Die iTunes-Suche antwortet manchmal leer, deshalb mehrere Versuche.
      for (let v = 0; !ok && v < 3; v++) { const url = await sucheSong(s); ok = url && await ladeTon(s, url); if (!ok) await new Promise(r => setTimeout(r, 1500)); }
      if (!ok) fehlt.push(s[0]);
    }
    songStatus = fehlt.length ? `${alleSongs.length - fehlt.length} von ${alleSongs.length} Songs sind bereit. Die fehlenden stehen auf dem Handy der Spielleitung und können von dort abgespielt werden.` : `Alle ${alleSongs.length} Songs sind bereit.`;
    aufbauStatus(); male();
  }

  // ---------- Ablauf ----------
  function neu(c, r) { return { c, r, ph: 'ready', qid: zufall(6), lock: [], buzz: -1, sub: {}, schritt: 0, start: 0, ende: 0, folge: [], rang: null }; }
  const merkeStand = () => { S.zurueck.push(JSON.stringify([S.teams.map(t => t.punkte), S.fertig, !!S.finaleFertig])); if (S.zurueck.length > 30) S.zurueck.shift(); };
  const punkte = () => S.cur.final ? 0 : PUNKTE[S.cur.r];
  const istBuzzer = f => ['quiz', 'hinweise', 'pixel', 'song', 'melodie'].includes(f.typ);

  function starten() {
    const q = S.cur, f = feld();
    if (q.final) { q.ph = 'setzen'; q.start = Date.now(); if (bots) starteBots(q, f); return; }
    if (istBuzzer(f)) {
      q.ph = 'open'; q.start = Date.now(); frageNeu = true;
      if (f.typ === 'song') spieleSong(0, f.song);
      if (f.typ === 'melodie') spieleMelodie(f);
    } else {
      const m = f.liste?.length || f.songs?.length;
      q.folge = f.typ === 'sortieren' ? mischen([...Array(m).keys()]) : f.typ === 'merken' ? mischen([...f.dabei.map((_, i) => i), ...f.falsch.map((_, i) => i + f.dabei.length)]) : [];
      if (f.typ === 'merken') { q.ph = 'zeigen'; q.ende = Date.now() + MERKZEIT * 1000; }
      else if (['sprint', 'stoppuhr'].includes(f.typ)) { q.ph = 'count'; q.ende = Date.now() + 3000; effekt.tick(); }
      else lauf();
    }
  }
  function lauf() {
    const q = S.cur, f = feld();
    q.ph = 'run'; q.dauer = (f.songs ? 180 : DAUER[f.typ]) * 1000; q.start = Date.now(); q.ende = q.start + q.dauer;
    if (['sprint', 'stoppuhr'].includes(f.typ)) effekt.los();
    if (bots) starteBots(q, f);
  }
  // ---------- Finalrunde ----------
  const hoechstens = t => Math.max(MINDEST, S.teams[t].punkte);
  const dabei = q => S.teams.map((_, i) => i).filter(i => i in q.einsatz && !q.lock.includes(i));
  const finaleVorbei = q => q.runde >= FINALE.runden.length || dabei(q).length < 2 && q.runde > 0;
  function folgeZeigen() {
    const q = S.cur;
    if (q.ph === 'setzen') { q.einsatz = Object.fromEntries(Object.entries(q.sub).map(([t, s]) => [t, s.wert])); q.lock = S.teams.map((_, i) => i).filter(i => !(i in q.einsatz)); q.stufe = {}; }
    const [n, takt] = FINALE.runden[q.runde];
    q.reihe = []; while (q.reihe.length < n) { const x = Math.random() * 4 | 0; if (q.reihe.at(-1) !== x || q.reihe.at(-2) !== x) q.reihe.push(x); }
    q.ph = 'folge'; q.qid = zufall(6); q.sub = {}; q.takt = takt; q.start = Date.now() + 1800; q.ende = q.start + n * takt + 300; padAn = -1;
  }
  function rundeAuswerten() {
    const q = S.cur, da = dabei(q), gut = da.filter(t => q.sub[t]?.fertig && q.sub[t].wert.every((x, i) => x === q.reihe[i])), raus = da.filter(t => !gut.includes(t));
    const namen = l => l.map(t => S.teams[t].name).join(', ').replace(/, ([^,]*)$/, ' und $1');
    q.ph = 'runde';
    if (!gut.length) { q.meldung = da.length > 1 ? 'Niemand hat es geschafft. Alle bleiben dabei, die Runde wird wiederholt.' : 'Das war nicht richtig.'; effekt.falsch(); return; }
    gut.forEach(t => { q.stufe[t] = q.runde + 1; }); q.lock.push(...raus); q.runde++;
    q.meldung = raus.length ? `Ausgeschieden: ${namen(raus)}` : 'Alle sind noch dabei!';
    raus.length ? effekt.falsch() : effekt.richtig();
  }
  function finaleAufloesen() {
    const q = S.cur, alle = Object.keys(q.einsatz).map(Number), st = t => q.stufe[t] || 0, halb = Math.ceil(alle.length / 2);
    merkeStand();
    q.rang = alle.map(t => ({ t, platz: 1 + alle.filter(x => st(x) > st(t)).length })).sort((a, b) => a.platz - b.platz || q.einsatz[b.t] - q.einsatz[a.t]).map(({ t, platz }) => {
      const vorher = S.teams[t].punkte, e = q.einsatz[t];
      S.teams[t].punkte = platz <= halb ? vorher + e : Math.min(vorher, Math.max(0, vorher - e));
      return { t, platz, plus: S.teams[t].punkte - vorher, text: `${e} gesetzt, ${st(t)} ${st(t) === 1 ? 'Runde' : 'Runden'} geschafft` };
    });
    S.finaleFertig = true; q.ph = 'result'; q.lock = []; effekt.sieg();
  }
  let padAn = -1;
  function pads() {
    const q = S.cur, e = root.querySelectorAll('.pads.zeigt i'); if (!e.length) return;
    const t = Date.now() - q.start, i = t < 0 ? -1 : t / q.takt | 0, an = i >= 0 && i < q.reihe.length && t % q.takt < q.takt * .7;
    e.forEach((x, k) => x.classList.toggle('an', an && q.reihe[i] === k));
    if (an && i !== padAn) { padAn = i; piep([330, 440, 554, 659][q.reihe[i]], 0, .3); }
  }

  function auswerten() {
    if (S.cur.final) return rundeAuswerten();
    const q = S.cur, f = feld(), liste = f.liste || f.songs;
    stille();
    const zeilen = Object.entries(q.sub).map(([t, s]) => {
      const w = s.wert; let g, text;
      const treffer = (k, von) => { g = k; text = `${k} von ${von} richtig, ${zahl(+(s.nach / 1000).toFixed(1))} s`; };
      if (f.typ === 'schaetzen') { g = -Math.abs(w - f.antwort); text = `${zahl(w)} ${f.einheit}`; }
      else if (f.typ === 'sprint') { g = w; text = `${w} Schritte`; }
      else if (f.typ === 'stoppuhr') { g = -Math.abs(w - ZIEL); text = `${(w / 1000).toFixed(2).replace('.', ',')} Sekunden`; }
      else if (f.typ === 'wahrfalsch') treffer(f.saetze.filter((x, i) => w[i] === x[1]).length, f.saetze.length);
      else if (f.typ === 'sortieren') treffer(w.filter((x, i) => q.folge[x] === i).length, liste.length);
      else treffer(w.filter(x => q.folge[x] < f.dabei.length).length, f.dabei.length);
      const zeit = ['wahrfalsch', 'sortieren', 'merken'].includes(f.typ) ? s.nach : 0;
      return { t: +t, g, zeit, text, null: ['wahrfalsch', 'sortieren', 'merken', 'sprint'].includes(f.typ) && g <= 0 };
    }).sort((a, b) => b.g - a.g || a.zeit - b.zeit);
    merkeStand();
    zeilen.forEach((z, i) => {
      const v = zeilen[i - 1];
      z.platz = v && v.g === z.g && v.zeit === z.zeit ? v.platz : i + 1;
      z.plus = z.null ? 0 : z.platz === 1 ? punkte() : z.platz === 2 ? punkte() / 2 : 0;
      S.teams[z.t].punkte += z.plus;
    });
    q.rang = zeilen.map(({ t, platz, plus, text }) => ({ t, platz, plus, text }));
    S.fertig[q.c + '-' + q.r] = zeilen.find(z => z.plus && z.platz === 1)?.t ?? -1;
    q.ph = 'result'; zeilen.length ? effekt.richtig() : effekt.falsch();
  }
  function aufloesen(sieger) {
    const q = S.cur; merkeStand(); stille();
    q.ph = 'solved'; q.buzz = sieger; S.fertig[q.c + '-' + q.r] = sieger;
    if (sieger >= 0) { S.teams[sieger].punkte += punkte(); effekt.richtig(); }
  }
  function buzzern(t) {
    const q = S.cur;
    if (!q || q.ph !== 'open' || q.lock.includes(t)) return false;
    q.ph = 'buzzed'; q.buzz = t; q.buzzZeit = Date.now(); stille(); effekt.buzz(); male(); return true;
  }

  const TASTEN = {
    start: () => { S.ansicht = 'wand'; klang(); },
    aufbau: () => { S.ansicht = 'aufbau'; },
    zurueck: () => { const z = S.zurueck.pop(); if (z) { const [p, f, e] = JSON.parse(z); S.finaleFertig = e; p.forEach((x, i) => { S.teams[i].punkte = x; }); S.fertig = f; } },
    korrigieren: () => { korrigieren = !korrigieren; },
    ende: () => { S.ansicht = 'ende'; korrigieren = false; effekt.sieg(); },
    wand: () => { S.ansicht = 'wand'; },
    los: starten,
    finale: () => { S.cur = { ...neu(0, 0), final: true, runde: 0, einsatz: {}, stufe: {} }; korrigieren = false; effekt.sieg(); },
    folge: folgeZeigen,
    finaleaus: finaleAufloesen,
    abbrechen: () => { stille(); S.cur = null; },
    hinweis: () => { S.cur.schritt++; effekt.tick(); },
    musik: () => { const f = feld(); f.typ === 'melodie' ? spieleMelodie(f) : spieleSong(0, f.song); },
    aufloesen: () => aufloesen(-1),
    richtig: () => aufloesen(S.cur.buzz),
    falsch: () => {
      const q = S.cur; q.lock.push(q.buzz); effekt.falsch();
      if (q.lock.length === 6) return aufloesen(-1);
      q.start += Date.now() - q.buzzZeit; q.buzz = -1; q.ph = 'open';
    },
    auswerten,
    zu: () => { stille(); const war = S.cur.final; S.cur = null; if (war) TASTEN.ende(); },
  };
  function knoepfe() {
    const q = S.cur;
    if (S.ansicht === 'aufbau') return [['start', Object.keys(S.fertig).length ? 'Weiterspielen' : 'Show starten', 'haupt']];
    const voll = Object.keys(S.fertig).length === 25;
    if (S.ansicht === 'ende') return [['wand', 'Zurück zur Wand', 'zart']];
    if (!q) return [...(S.finaleFertig ? [] : [['finale', 'Finalrunde', voll ? 'haupt' : 'zart']]), ...(S.zurueck.length ? [['zurueck', 'Letzte Wertung zurücknehmen', 'zart']] : []), ['korrigieren', korrigieren ? 'Korrektur fertig' : 'Punkte korrigieren', 'zart'], ['ende', 'Siegerehrung', S.finaleFertig ? 'haupt' : 'zart'], ['aufbau', 'Einstellungen', 'zart']];
    const f = feld(), musik = f.typ === 'song' || f.typ === 'melodie';
    const spielt = f.typ === 'melodie' ? melodieEnde > Date.now() : tonIndex === 0;
    const mk = musik && (f.typ === 'melodie' || audios[f.song[0]]) ? [['musik', spielt ? 'Musik anhalten' : 'Musik abspielen', '']] : [];
    switch (q.ph) {
      case 'setzen': return [...(Object.keys(q.sub).length ? [['folge', 'Einsätze schließen und starten', 'haupt']] : []), ['abbrechen', 'Zurück zur Wand', 'zart']];
      case 'runde': return finaleVorbei(q) ? [['finaleaus', 'Einsätze auflösen', 'haupt']] : [['folge', q.runde ? 'Nächste Runde' : 'Runde wiederholen', 'haupt'], ['finaleaus', 'Finale beenden und auflösen', 'zart']];
      case 'ready': return [['los', 'Los geht’s', 'haupt'], ['abbrechen', 'Zurück zur Wand', 'zart']];
      case 'open': return [...(f.typ === 'hinweise' && q.schritt < f.hinweise.length - 1 ? [['hinweis', 'Nächster Hinweis', 'haupt']] : []), ...mk, ['aufloesen', 'Niemand weiß es', 'zart']];
      case 'buzzed': return [['richtig', 'Richtig', 'ja'], ['falsch', 'Falsch', 'nein']];
      case 'run': return [...(f.songs || []).flatMap((s, i) => { const k = q.folge[i]; return audios[f.songs[k][0]] ? [['song:' + i, (tonIndex === i ? 'Stopp ' : 'Song ') + 'ABCD'[i], tonIndex === i ? 'haupt' : '']] : []; }), ['auswerten', 'Jetzt auswerten', 'zart']];
      case 'solved': return [['zu', 'Zurück zur Wand', 'haupt'], ...mk];
      case 'result': return [['zu', q.final ? 'Zur Siegerehrung' : 'Zurück zur Wand', 'haupt']];
      default: return [];
    }
  }
  function taste(a) {
    if (a.startsWith('feld:')) {
      const [c, r] = a.slice(5).split('-').map(Number);
      if (S.ansicht !== 'wand' || S.cur || !KATEGORIEN[c]?.felder[r] || (c + '-' + r) in S.fertig) return;
      S.cur = neu(c, r); korrigieren = false; effekt.tick(); return male();
    }
    if (!knoepfe().some(k => k[0] === a)) return;
    if (a.startsWith('song:')) { const i = +a.slice(5); spieleSong(i, feld().songs[S.cur.folge[i]]); }
    else TASTEN[a]();
    male();
  }

  // ---------- Nachrichten ----------
  const nimmWert = (t, m) => {
    if (S.cur?.final) {
      const q = S.cur, w = m.wert;
      if (m.qid !== q.qid || q.sub[t]) return;
      if (q.ph === 'setzen') { if (!Number.isInteger(w) || w < 0 || w > hoechstens(t)) return; }
      else if (q.ph !== 'run' || !dabei(q).includes(t) || !Array.isArray(w) || w.length !== q.reihe.length) return;
      q.sub[t] = { wert: w, fertig: true }; male();
      if (q.ph === 'run' && dabei(q).every(i => q.sub[i])) { const id = q.qid; setTimeout(() => { if (S.cur === q && q.qid === id && q.ph === 'run') { rundeAuswerten(); male(); } }, 700); }
      return;
    }
    const q = S.cur; if (!q || q.ph !== 'run' || m.qid !== q.qid || q.sub[t]?.fertig) return;
    const f = feld(), g = (f.liste || f.songs || f.saetze || f.dabei)?.length, w = m.wert;
    const zahlOk = typeof w === 'number' && Number.isFinite(w);
    const ok = g ? Array.isArray(w) && w.length === g && (f.saetze ? w.every(x => typeof x === 'boolean') : new Set(w).size === g && w.every(x => Number.isInteger(x) && x >= 0 && x < q.folge.length))
      : zahlOk && Math.abs(w) < 1e12 && (f.typ === 'schaetzen' || w >= 0);
    if (!ok) return;
    q.sub[t] = { wert: w, nach: Date.now() - q.start, fertig: !!m.fertig };
    if (f.typ === 'sprint' && !m.fertig) return balken();
    const alle = S.teams.map((_, i) => i).filter(i => verbunden(i) || (bots && i !== testTeam()));
    male();
    if (m.fertig && alle.length && alle.every(i => q.sub[i]?.fertig)) setTimeout(() => { if (S.cur === q && q.ph === 'run') { auswerten(); male(); } }, 700);
  };
  const testTeam = () => S.teams.findIndex(t => t.cid === 'testhandy');
  const netz = Netz(S.raum, 'c', m => {
    if (m.k === 'taste') { if (m.key === S.key && typeof m.a === 'string' && (m.bei === stand())) taste(m.a); return; }
    const t = S.teams.findIndex(x => x.cid && x.cid === m.cid);
    if (t >= 0) { const war = verbunden(t); gesehen[t] = Date.now(); if (!war) male(); }
    if (m.k === 'hallo') return senden();
    if (m.k === 'dabei' && Number.isInteger(m.t) && S.teams[m.t] && typeof m.cid === 'string' && m.cid.length < 40) {
      S.teams.forEach(x => { if (x.cid === m.cid) x.cid = null; });
      const x = S.teams[m.t]; x.cid = m.cid; gesehen[m.t] = Date.now();
      const name = String(m.name || '').trim().slice(0, 18); if (name) x.name = name;
      effekt.tick(); return male();
    }
    if (t < 0 || m.t !== t) return;
    if (m.k === 'buzz' && m.qid === S.cur?.qid && !buzzern(t)) senden();
    if (m.k === 'wert') nimmWert(t, m);
  }, ok => { online = ok; senden(); aufbauStatus(); });

  const stand = () => [S.ansicht, S.cur?.qid, S.cur?.ph, S.cur?.buzz, S.cur?.schritt, S.cur?.lock.length, S.cur?.runde, S.cur?.ph === 'setzen' ? '' : S.finaleFertig].join('|');
  function handyDaten(q, f) {
    if (q.ph !== 'run') return null;
    if (q.final) return { anzahl: q.reihe.length };
    if (f.typ === 'schaetzen') return { frage: f.frage, einheit: f.einheit };
    if (f.typ === 'wahrfalsch') return { saetze: f.saetze.map(s => s[0]) };
    if (f.typ === 'sortieren') return { frage: f.frage, liste: q.folge.map((k, i) => f.songs ? 'Song ' + 'ABCD'[i] : f.liste[k][0]) };
    if (f.typ === 'merken') return { anzahl: f.dabei.length, liste: q.folge.map(k => [...f.dabei, ...f.falsch][k]) };
    return {};
  }
  const loesung = f => f.song ? `${f.song[0]}, ${f.song[1]} (${f.song[2]})` : f.songs ? f.songs.map(s => `${s[0]}, ${s[1]} (${s[2]})`).join(' · ') : f.liste ? f.liste.map(x => x[0]).join(' · ') : f.saetze ? f.saetze.map((s, i) => `${i + 1}. ${s[1] ? 'wahr' : 'falsch'}`).join(' · ') : f.dabei ? f.dabei.join(' ') : f.einheit ? `${zahl(f.antwort)} ${f.einheit}` : f.antwort || '';
  function senden() {
    const q = S.cur, f = q && feld();
    n++;
    netz.sende('s', { h: sitzung, n, teams: S.teams.map((t, i) => [t.name, t.punkte, t.cid && verbunden(i) ? t.cid : t.cid === null ? '' : t.cid, verbunden(i) ? 1 : 0]),
      ph: S.ansicht === 'ende' ? 'end' : S.ansicht === 'wand' && q ? q.ph : 'idle', qid: q?.qid, typ: f?.typ, titel: f && (f.titel || TYPEN[f.typ][0]), pts: q ? punkte() : 0,
      lock: q?.lock || [], got: q ? Object.keys(q.sub).filter(t => q.sub[t].fertig).map(Number) : [], runde: q?.runde, final: !!q?.final, buzz: q?.buzz ?? -1, schritt: 0, d: q ? handyDaten(q, f) : null, dauer: q?.dauer, rest: q ? Math.max(0, q.ende - Date.now()) : 0, rang: q?.rang });
    const spielend = S.ansicht === 'wand' && q;
    let ls = f ? loesung(f) : '';
    if (q?.final) ls = ['folge', 'run'].includes(q.ph) ? q.reihe.map(x => PADS[x][0]).join(', ') : '';
    if (f?.songs && q.folge.length) ls = q.folge.map((k, i) => `${'ABCD'[i]}: ${f.songs[k].slice(0, 3).join(', ')}`).join(' · ');
    netz.sende('m-' + S.key, { h: sitzung, n, stand: stand(), ort: spielend ? q.final ? 'Finalrunde' : `${KATEGORIEN[q.c].name}, ${punkte()} Punkte` : 'Spielleitung',
      titel: spielend ? f.titel || TYPEN[f.typ][0] : { aufbau: 'Vor der Show', wand: 'Feld auswählen', ende: 'Siegerehrung' }[S.ansicht],
      frage: spielend ? q.ph === 'setzen' ? `${Object.keys(q.sub).length} Teams haben gesetzt.` : q.ph === 'runde' ? q.meldung : f.typ === 'hinweise' && q.ph !== 'ready' ? f.hinweise[q.schritt] : f.frage || TYPEN[f.typ][1] : '', loesung: spielend ? ls : '',
      dran: q?.ph === 'buzzed' ? `${S.teams[q.buzz].name} antwortet` : '', knoepfe: knoepfe(), wand: S.ansicht === 'wand' && !q ? Object.keys(S.fertig) : null });
  }

  // ---------- Testspieler ----------
  function starteBots(q, f) {
    const ich = testTeam();
    S.teams.forEach((_, t) => {
      if (t === ich || verbunden(t) || q.final && q.ph === 'run' && !dabei(q).includes(t)) return;
      const id = q.qid, rnd = Math.random, spaeter = (ms, wert, fertig = true) => setTimeout(() => { if (S.cur === q) nimmWert(t, { qid: id, wert, fertig }); }, ms);
      if (q.ph === 'setzen') spaeter(1000 + rnd() * 5000, Math.round(hoechstens(t) * rnd() / 10) * 10);
      else if (q.final) spaeter(3000 + rnd() * 5000, q.reihe.map((x, i) => i === 1 && rnd() < .12 + q.runde * .06 ? (x + 1) % 4 : x));
      else if (f.typ === 'schaetzen') spaeter(2000 + rnd() * 7000, Math.round(f.antwort * (.6 + rnd() * .8)));
      else if (f.typ === 'stoppuhr') { const w = Math.round(8800 + rnd() * 2400); spaeter(w, w); }
      else if (f.typ === 'sprint') { const v = 5 + rnd() * 2.5; for (let i = 1; i < 25; i++) spaeter(i * 400, Math.round(v * i * .4), false); spaeter(10000, Math.round(v * 10)); }
      else if (f.typ === 'wahrfalsch') spaeter(5000 + rnd() * 9000, f.saetze.map(s => rnd() < .7 ? s[1] : !s[1]));
      else if (f.typ === 'sortieren') { const r = q.folge.map((k, i) => [k, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); if (rnd() < .8) { const i = rnd() * (r.length - 1) | 0; [r[i], r[i + 1]] = [r[i + 1], r[i]]; } spaeter(6000 + rnd() * 9000, r); }
      else spaeter(5000 + rnd() * 8000, mischen(q.folge.map((k, i) => [k, i]).sort((a, b) => a[0] - b[0] + (rnd() - .5) * 6).slice(0, f.dabei.length).map(x => x[1])));
    });
  }

  // ---------- Anzeige ----------
  root.innerHTML = `<header class="oben"><h1>Kategoriewand</h1><span class="code"></span></header><main class="buehne"></main><nav class="knoepfe"></nav><footer class="teams"></footer><div class="sim" hidden></div>`;
  const $ = s => root.querySelector(s);
  $('.knoepfe').onclick = e => { const b = e.target.closest('[data-a]'); if (b) taste(b.dataset.a); };
  $('.buehne').onclick = e => { const b = e.target.closest('[data-a]'); if (b) taste(b.dataset.a); };
  $('.teams').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return; const t = +b.dataset.t;
    if (b.dataset.d) { merkeStand(); S.teams[t].punkte += +b.dataset.d; male(); } else buzzern(t);
  };
  addEventListener('keydown', e => {
    if (/INPUT/.test(e.target.tagName) || e.repeat) return;
    if (/^[1-6]$/.test(e.key)) buzzern(+e.key - 1);
  });

  function male() {
    merke.setze('spiel', S);
    root.dataset.ansicht = S.ansicht;
    $('.code').textContent = S.ansicht === 'aufbau' ? '' : `Spielcode ${S.raum}`;
    const q = S.cur;
    $('.knoepfe').innerHTML = knoepfe().map(([id, t, a]) => `<button data-a="${id}" class="${a}">${t}</button>`).join('');
    $('.teams').hidden = S.ansicht !== 'wand';
    const max = Math.max(...S.teams.map(t => t.punkte));
    $('.teams').innerHTML = S.teams.map((t, i) => {
      const k = q?.buzz === i && ['buzzed', 'solved'].includes(q.ph) ? 'dran' : q?.lock.includes(i) ? 'gesperrt' : q?.sub[i]?.fertig ? 'fertig' : '';
      const innen = `<span>${esc(t.name)}</span><b>${t.punkte}</b>${q?.sub[i]?.fertig && ['run', 'setzen'].includes(q.ph) ? '<small>abgegeben</small>' : ''}`;
      const stil = `style="--t:${FARBEN[i][1]};--s:${schrift(i)}"`;
      return korrigieren ? `<div class="team" ${stil}>${innen}<div class="pm"><button data-t="${i}" data-d="-10" aria-label="10 Punkte abziehen">−10</button><button data-t="${i}" data-d="10" aria-label="10 Punkte dazu">+10</button></div></div>`
        : `<button class="team ${k} ${max > 0 && t.punkte === max ? 'fuehrt' : ''}" data-t="${i}" ${stil} aria-label="${esc(t.name)}, ${t.punkte} Punkte${q?.ph === 'open' ? ', Buzzer auslösen' : ''}">${innen}<i class="${verbunden(i) ? 'an' : ''}" title="${verbunden(i) ? 'Handy verbunden' : 'Kein Handy'}"></i></button>`;
    }).join('');
    if (S.ansicht === 'aufbau') aufbau(); else { $('.buehne').className = 'buehne ' + (S.ansicht === 'ende' ? 'finale' : q ? 'frage' : 'wand'); $('.buehne').innerHTML = S.ansicht === 'ende' ? finale() : q ? frage(q, feld()) : wand(); }
    frageNeu = false; pixel(); balken(); tick(); senden();
  }

  const wand = () => `<div class="rahmen"><div class="tafel">${KATEGORIEN.map(k => `<h2 style="--k:${k.farbe}">${k.name}</h2>`).join('')}${PUNKTE.map((p, r) => KATEGORIEN.map((k, c) => {
    const s = S.fertig[c + '-' + r];
    return s === undefined ? `<button data-a="feld:${c}-${r}" style="--k:${k.farbe}" aria-label="${k.name} für ${p} Punkte">${p}</button>` : `<div class="leer">${s >= 0 ? `<i style="background:${FARBEN[s][1]}"></i><span>${esc(S.teams[s].name)}</span>` : ''}</div>`;
  }).join('')).join('')}</div></div>`;

  function finale() {
    const l = S.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.punkte - a.punkte);
    l.forEach((t, i) => { t.platz = i && l[i - 1].punkte === t.punkte ? l[i - 1].platz : i + 1; });
    const sieger = l.filter(t => t.platz === 1);
    return `<h2>${sieger.length > 1 ? 'Gleichstand an der Spitze!' : esc(sieger[0].name) + ' gewinnt!'}</h2><div class="podest">${[1, 0, 2].map(p => { const t = l[p]; return `<div class="p${p}" style="--t:${FARBEN[t.i][1]};--s:${schrift(t.i)}"><b>${esc(t.name)}</b><div><strong>${t.platz}.</strong><span>${t.punkte} Punkte</span></div></div>`; }).join('')}</div>
      <ol start="4">${l.slice(3).map(t => `<li value="${t.platz}"><b>${esc(t.name)}</b> ${t.punkte} Punkte</li>`).join('')}</ol>`;
  }

  function finalrunde(q) {
    const felder = z => `<div class="pads ${z}">${PADS.map(p => `<i style="--p:${p[1]}">${p[2]}</i>`).join('')}</div>`;
    const kopf = `<div class="etikett" style="--k:var(--licht)">Finale${['folge', 'run'].includes(q.ph) ? ` <b>Runde ${q.runde + 1}</b>` : ''}</div>`;
    const chips = l => `<div class="chips">${l.map(t => `<span style="--t:${FARBEN[t][1]};--s:${schrift(t)}">${esc(S.teams[t].name)}</span>`).join('')}</div>`;
    const da = dabei(q);
    const innen = {
      ready: () => `<h2 class="titel">Farbfolge</h2><p>${TYPEN.folge[1]}</p><p><b>Vorher setzt jedes Team geheim seine Punkte.</b> Die bessere Hälfte gewinnt ihren Einsatz dazu, die anderen verlieren ihn.</p>`,
      setzen: () => `<h2>Wie viel setzt ihr?</h2><p>Gebt euren Einsatz geheim am Handy ein. Ihr könnt höchstens so viel setzen, wie ihr Punkte habt. Bis ${MINDEST} darf jedes Team setzen.</p><div class="antwort">${Object.keys(q.sub).length} von 6 Teams haben gesetzt</div>`,
      folge: () => `<h2>Merkt euch die ${q.reihe.length} Farben</h2>${felder('zeigt')}`,
      run: () => `<h2>Tippt die ${q.reihe.length} Farben nach!</h2><div class="uhr" role="timer"></div>${chips(da)}`,
      runde: () => `<h2>${esc(q.meldung)}</h2>${da.length ? `<p>${finaleVorbei(q) ? da.length === 1 ? 'Übrig geblieben ist' : 'Bis zum Schluss dabei' : 'Noch im Finale'}</p>${chips(da)}` : ''}`,
      result: () => `<h2>So hat sich der Einsatz gelohnt</h2><ol class="rang">${q.rang.map(z => `<li style="--t:${FARBEN[z.t][1]};--s:${schrift(z.t)}"><b>${z.platz}.</b><span>${esc(S.teams[z.t].name)}</span><em>${esc(z.text)}</em><strong>${z.plus > 0 ? '+' + z.plus : z.plus < 0 ? '−' + -z.plus : '0'}</strong></li>`).join('')}</ol>`,
    }[q.ph]();
    return `<div class="rahmen"><div class="karte">${kopf}${innen}</div></div>`;
  }

  function frage(q, f) {
    if (q.final) return finalrunde(q);
    const k = KATEGORIEN[q.c], [art, regel] = TYPEN[f.typ];
    const kopf = `<div class="etikett" style="--k:${k.farbe}">${k.name} <b>${punkte()}</b></div>`;
    const uhr = '<div class="uhr" role="timer"></div>';
    const auf = q.ph === 'solved';
    let innen = '';
    if (q.ph === 'ready') innen = `<h2 class="titel">${esc(f.titel || art)}</h2><p>${regel}</p>${istBuzzer(f) ? '' : `<p class="klein">Platz 1 bekommt ${punkte()} Punkte, Platz 2 bekommt ${punkte() / 2}.</p>`}`;
    else if (q.ph === 'count') innen = '<div class="riesig uhr"></div>';
    else if (istBuzzer(f)) {
      innen = `<h2 class="${f.typ === 'quiz' && !f.bild ? 'lang' : ''}">${esc(f.frage)}</h2>`;
      if (f.typ === 'quiz' && f.bild) innen += `<div class="emoji">${f.bild}</div>`;
      if (f.typ === 'hinweise') innen += `<ol class="hinweise">${f.hinweise.slice(0, auf ? 9 : q.schritt + 1).map(h => `<li>${esc(h)}</li>`).join('')}</ol>`;
      if (f.typ === 'pixel') innen += '<canvas class="pixel" width="480" height="480"></canvas>';
      if (f.typ === 'song' || f.typ === 'melodie') {
        const an = f.typ === 'melodie' ? melodieEnde > Date.now() : tonIndex === 0;
        if (!auf) innen += `<div class="platte ${an ? 'dreht' : ''}"><i></i></div>`;
        if (f.song && !auf) innen += `<p class="klein">${audios[f.song[0]] ? 'Hörprobe bereitgestellt von iTunes' : VORSCHAU ? 'Hier läuft auf der fertigen Webseite der Song.' : 'Die Spielleitung spielt den Song vom Handy ab.'}</p>`;
      }
      if (q.ph === 'buzzed') innen += `<div class="antwortet" style="--t:${FARBEN[q.buzz][1]};--s:${schrift(q.buzz)}">${esc(S.teams[q.buzz].name)} antwortet</div>`;
      if (auf) innen += `<div class="antwort">${esc(loesung(f))}</div><p>${q.buzz >= 0 ? `${punkte()} Punkte für ${esc(S.teams[q.buzz].name)}` : 'Diesmal gibt es keine Punkte.'}</p>`;
    } else if (q.ph === 'zeigen') innen = `<h2>Merkt euch diese ${f.dabei.length} Dinge</h2>${uhr}<div class="dinge">${f.dabei.map(ding).join('')}</div>`;
    else if (q.ph === 'run') {
      innen = `<h2>${esc(f.frage || f.titel)}</h2>`;
      if (f.typ === 'sprint') innen += `${uhr}<div class="bahnen">${S.teams.map((t, i) => `<div style="--t:${FARBEN[i][1]};--s:${schrift(i)}"><span>${esc(t.name)}</span><i data-bahn="${i}"><b>🏃</b></i></div>`).join('')}</div>`;
      else if (f.typ === 'stoppuhr') innen += '<div class="riesig stopp"></div><p>Drückt bei genau 10 Sekunden!</p>';
      else innen += uhr + (f.songs ? `<div class="songs">${f.songs.map((_, i) => `<span class="${tonIndex === i ? 'an' : ''}">Song ${'ABCD'[i]}</span>`).join('')}</div><p class="klein">${audios[f.songs[0][0]] ? 'Hörproben bereitgestellt von iTunes' : VORSCHAU ? 'Hier laufen auf der fertigen Webseite die Songs.' : ''}</p>`
        : f.liste ? `<div class="songs">${q.folge.map(x => `<span>${esc(f.liste[x][0])}</span>`).join('')}</div>` : '<p>Antwortet jetzt auf eurem Handy.</p>');
    } else if (q.ph === 'result') {
      const l = f.liste || f.songs?.map(s => [s[0], `${s[1]}, ${s[2]}`]);
      innen = `<h2>${esc(f.titel || f.frage)}</h2>` + (f.typ === 'schaetzen' ? `<div class="antwort">${esc(loesung(f))}</div>`
        : l ? `<ol class="folge">${l.map(x => `<li><b>${esc(x[0])}</b>${x[1] ? `<small>${esc(x[1])}</small>` : ''}</li>`).join('')}</ol>`
        : f.saetze ? `<ul class="saetze">${f.saetze.map(s => `<li><b class="${s[1] ? 'w' : 'f'}">${s[1] ? 'Wahr' : 'Falsch'}</b><span>${esc(s[0])}${s[2] ? ` <small>${esc(s[2])}</small>` : ''}</span></li>`).join('')}</ul>`
        : f.dabei ? `<div class="dinge klein">${f.dabei.map(ding).join('')}</div>` : '')
        + (q.rang.length ? `<ol class="rang">${q.rang.map(z => `<li style="--t:${FARBEN[z.t][1]};--s:${schrift(z.t)}"><b>${z.platz}.</b><span>${esc(S.teams[z.t].name)}</span><em>${esc(z.text)}</em><strong>${z.plus ? '+' + z.plus : ''}</strong></li>`).join('')}</ol>` : '<p>Kein Team hat etwas abgegeben. Es gibt keine Punkte.</p>');
    }
    return `<div class="rahmen"><div class="karte ${frageNeu ? 'neu' : ''}">${kopf}${innen}</div></div>`;
  }
  const ding = x => { const [e, ...w] = x.split(' '); return `<span><i>${e}</i>${esc(w.join(' '))}</span>`; };

  function balken() {
    const q = S.cur; if (!q || q.ph !== 'run' || feld().typ !== 'sprint') return;
    root.querySelectorAll('[data-bahn]').forEach(b => { b.style.width = Math.min(100, 8 + (q.sub[b.dataset.bahn]?.wert || 0) * .92) + '%'; });
  }
  let pixelBild = {};
  function pixel() {
    const c = $('canvas.pixel'), q = S.cur; if (!c) return;
    const e = feld().bild;
    if (pixelBild.e !== e) {
      const o = document.createElement('canvas'); o.width = o.height = 480; const x = o.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff4e3'; x.fillRect(0, 0, 480, 480); x.font = '340px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = DUNKEL; x.fillText(e, 240, 262);
      pixelBild = { e, o };
    }
    const k = q.ph === 'solved' ? 480 : KOERNER[q.schritt] || 480, x = c.getContext('2d');
    const s = document.createElement('canvas'); s.width = s.height = k; const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(pixelBild.o, 0, 0, k, k);
    x.imageSmoothingEnabled = k > 100; x.drawImage(s, 0, 0, 480, 480);
  }

  let letzteSek = -1;
  function tick() {
    const q = S.cur; if (!q || S.ansicht !== 'wand') return;
    const f = feld(), jetzt = Date.now();
    if (q.ph === 'folge') { pads(); if (jetzt > q.ende) { q.ph = 'run'; q.dauer = (12 + q.reihe.length * 1.5) * 1000; q.start = jetzt; q.ende = jetzt + q.dauer; effekt.los(); if (bots) starteBots(q, f); male(); } return; }
    if (['count', 'zeigen', 'run'].includes(q.ph)) {
      const rest = Math.ceil((q.ende - jetzt) / 1000), u = $('.uhr');
      if (u) u.textContent = Math.max(0, rest);
      if (rest !== letzteSek) { letzteSek = rest; if (q.ph === 'count' && rest > 0 && rest < 3 || q.ph === 'run' && f.typ !== 'stoppuhr' && rest > 0 && rest <= 5) effekt.tick(); u?.classList.toggle('knapp', q.ph === 'run' && rest <= 5); }
      if (f.typ === 'stoppuhr' && q.ph === 'run') { const s = (jetzt - q.start) / 1000, e = $('.stopp'); if (e) e.textContent = s < 3 ? s.toFixed(1).replace('.', ',') : '?'; }
      // Eine Sekunde Nachlauf, damit späte Handy-Nachrichten noch zählen.
      if (jetzt > q.ende + (q.ph === 'run' ? 1000 : 0)) { q.ph === 'run' ? auswerten() : lauf(); male(); }
    }
    if (f.typ === 'pixel' && q.ph === 'open') { const s = Math.min(KOERNER.length - 1, (jetzt - q.start) / 3500 | 0); if (s !== q.schritt) { q.schritt = s; pixel(); } }
  }
  setInterval(tick, 100);
  let war = '';
  setInterval(() => { const v = S.teams.map((_, i) => verbunden(i)).join(); if (v !== war) { war = v; male(); } else senden(); aufbauStatus(); }, 2000);

  // ---------- Aufbau vor der Show ----------
  const qr = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); };
  function aufbau() {
    const b = $('.buehne');
    if (!b.classList.contains('aufbau')) {
      b.className = 'buehne aufbau';
      b.innerHTML = `<section class="qr">${VORSCHAU ? '<h2>So testest du die Show</h2><p>Das hier ist eine Vorschau. Öffne das Testhandy, wähle ein Team und starte die Show. Die übrigen fünf Teams spielt der Computer in den Minispielen.</p><p>Bei Buzzerfragen kannst du auch unten auf eine Teamkarte tippen, als hätte dieses Team gebuzzert.</p><button id="test" class="haupt">Testhandy öffnen</button>'
        : `<h2>Handys verbinden</h2><div class="qrbild">${qr(link('r=' + S.raum))}</div><p>Ein Handy pro Team scannt den Code. Oder ihr öffnet ${esc(adresse.replace(/^https?:\/\//, ''))} und gebt <b>${S.raum}</b> ein.</p>`}</section>
        <section><h2>Teams</h2><div class="namen">${S.teams.map((t, i) => `<label style="--t:${FARBEN[i][1]}"><i></i><input id="team${i}" maxlength="18" value="${esc(t.name)}" aria-label="Name von Team ${FARBEN[i][0]}"><span></span></label>`).join('')}</div>
        <p class="netz" role="status"></p><p class="musik" role="status"></p>
        <div class="mehr">${VORSCHAU ? '' : '<button id="leitung" class="zart">Handy der Spielleitung verbinden</button><button id="test" class="zart">Testhandy öffnen</button>'}<button id="neu" class="zart">Neues Spiel</button></div><div class="leitungsqr"></div></section>`;
      S.teams.forEach((t, i) => { $('#team' + i).oninput = e => { t.name = e.target.value.trim() || 'Team ' + FARBEN[i][0]; merke.setze('spiel', S); senden(); }; });
      $('#test').onclick = oeffneTest;
      if ($('#leitung')) $('#leitung').onclick = () => { leitungsQR = !leitungsQR; $('.leitungsqr').innerHTML = leitungsQR ? `<div class="qrbild klein">${qr(link('m=' + S.raum + '-' + S.key))}</div><p>Nur für dich: Dieses Handy zeigt alle Lösungen und steuert die Show.</p>` : ''; };
      const neuB = $('#neu'); neuB.onclick = () => {
        if (!neuB.dataset.sicher) { neuB.dataset.sicher = 1; neuB.textContent = 'Wirklich alle Punkte löschen?'; setTimeout(() => { delete neuB.dataset.sicher; neuB.textContent = 'Neues Spiel'; }, 4000); return; }
        S.teams.forEach(t => { t.punkte = 0; }); S.fertig = {}; S.finaleFertig = false; S.zurueck = []; S.cur = null; stille(); neuB.textContent = 'Alles auf null'; male();
      };
    }
    aufbauStatus();
  }
  function aufbauStatus() {
    if (S.ansicht !== 'aufbau' || !$('.namen')) return;
    S.teams.forEach((t, i) => { const e = $('#team' + i); if (document.activeElement !== e && e.value !== t.name) e.value = t.name; e.nextElementSibling.textContent = verbunden(i) ? 'Handy verbunden' : ''; });
    $('.netz').textContent = VORSCHAU ? '' : online ? 'Das Buzzer-Netz ist verbunden.' : 'Das Buzzer-Netz ist noch nicht verbunden. Prüfe die Internetverbindung des Laptops.';
    $('.musik').textContent = songStatus;
  }

  function oeffneTest() {
    const box = $('.sim');
    if (testhandy) { testhandy.zu(); testhandy = null; bots = false; root.classList.remove('testet'); S.teams.forEach(t => { if (t.cid === 'testhandy') t.cid = null; }); box.hidden = true; box.innerHTML = ''; return male(); }
    bots = true; box.hidden = false; root.classList.add('testet');
    box.innerHTML = '<div class="simkopf"><b>Testhandy</b><button class="klapp">Verkleinern</button><button class="weg">Schließen</button></div><div class="schirm"></div>';
    $('.sim .weg').onclick = oeffneTest;
    $('.sim .klapp').onclick = e => { e.target.textContent = box.classList.toggle('zuge') ? 'Öffnen' : 'Verkleinern'; };
    testhandy = Handy($('.sim .schirm'), S.raum, 'testhandy');
  }

  male(); ladeSongs();
}
