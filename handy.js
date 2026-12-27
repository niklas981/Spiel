// Das Handy eines Teams: Buzzer und Eingaben für die Minispiele.
function Handy(root, raum, kennung) {
  let st = null, sitzung, ich = -1, schluessel = '', online = false, lauf = null, wahl = -1, zuletzt = 0, tickt;
  const ab = {}; // schon abgegeben je Feld
  root.classList.add('handy');
  const netz = Netz(raum, 's', m => {
    if (m.h === sitzung && m.n <= st.n) return;
    sitzung = m.h; st = m; zuletzt = Date.now();
    ich = m.teams.findIndex(t => t[2] === kennung);
    male();
  }, ok => { online = ok; if (ok) gruss(); male(); });
  const an = (k, x = {}, q = 1) => netz.sende('c', { k, cid: kennung, ...x }, q);
  const gruss = () => an('hallo');
  const puls = setInterval(() => { an('puls', {}, 0); if (st && Date.now() - zuletzt > 9000) male(); }, 4000);
  setTimeout(gruss, 50);
  const wach = () => navigator.wakeLock?.request('screen').catch(() => {});
  const sichtbar = () => { if (!document.hidden) { wach(); gruss(); } };
  document.addEventListener('visibilitychange', sichtbar);

  const $ = s => root.querySelector(s);
  const kopf = () => { const t = st.teams[ich]; return `<header><b>${esc(t[0])}</b><span class="pkt">${t[1]}</span></header>`; };
  const huelle = (inhalt) => { root.innerHTML = kopf() + `<main>${inhalt}</main>`; };
  const gross = (a, b = '') => huelle(`<div class="gross"><h2>${a}</h2><p>${b}</p></div>`);

  function male() {
    const weg = st && Date.now() - zuletzt > 9000;
    const abg = st && (ab[st.qid] || st.got?.includes(ich));
    const s = !st || weg ? 'warte' + online : ich < 0 ? 'wahl' + wahl + JSON.stringify(st.teams.map(t => [t[0], !!t[3]]))
      : [st.final && st.ph === 'count' ? 'run' : st.ph, st.qid, st.buzz, st.lock.includes(ich), !!abg, st.schritt, st.teams[ich][0]].join('|');
    if (s === schluessel) { const p = $('.pkt'); if (p && ich >= 0) p.textContent = st.teams[ich][1]; return; }
    schluessel = s;
    clearInterval(tickt);
    const f = ich >= 0 && !weg && st ? FARBEN[ich][1] : '#4b0d2b';
    root.style.background = f; root.style.color = ich >= 0 && !weg ? schrift(ich) : '#fff';
    if (!st || weg) {
      root.innerHTML = `<div class="gross"><h2>${weg ? 'Verbindung zum Beamer verloren' : 'Verbinde mit dem Spiel …'}</h2><p>Spielcode ${esc(raum)}. ${online || hier.size > 1 ? 'Ist die Spielwand am Beamer geöffnet?' : 'Prüfe bitte die Internetverbindung.'}</p></div>`;
      return;
    }
    if (ich < 0) return teamwahl();
    if (st.final && ['count', 'run'].includes(st.ph)) return st.lock.includes(ich) ? gross('Diesmal nicht dabei', 'Feuert die anderen an!') : abg ? gross('Im Ziel!', 'Schaut auf den Beamer.') : rennen();
    if (st.final) ladeDrei(); // schon beim Setzen laden, damit der Start nicht wartet
    const mein = st.rang?.find(r => r.t === ich);
    switch (st.ph) {
      case 'open': return st.lock.includes(ich) ? gross('Gesperrt', 'Diesmal sind die anderen dran.') : buzzer();
      case 'buzzed': if (st.buzz === ich) { navigator.vibrate?.([80, 40, 160]); return gross('Ihr seid dran!', 'Sagt jetzt laut eure Antwort.'); }
        return gross(`${esc(st.teams[st.buzz][0])} antwortet`, st.lock.includes(ich) ? 'Ihr hattet schon einen Versuch.' : 'Bei einer falschen Antwort wird der Buzzer wieder frei.');
      case 'solved': return gross(st.buzz === ich ? `Richtig! +${st.pts}` : 'Aufgelöst', 'Schaut auf den Beamer.');
      case 'ready': return gross(esc(st.titel), 'Gleich geht es los.');
      case 'count': return gross('Achtung …', 'Finger bereit!');
      case 'zeigen': return gross('Gut merken!', 'Schaut auf den Beamer.');
      case 'setzen': return abg ? gross('Einsatz steht', 'Er bleibt geheim bis zum Schluss.') : setzen();
      case 'run': return abg ? gross('Abgegeben', 'Wartet auf die anderen Teams.') : spiel();
      case 'result': if (st.final && mein) return gross(mein.plus > 0 ? `+${mein.plus} Punkte` : mein.plus < 0 ? `−${-mein.plus} Punkte` : 'Keine Änderung', `${esc(mein.text)}. Ihr habt jetzt ${st.teams[ich][1]} Punkte.`); return gross(mein?.plus ? `+${mein.plus} Punkte` : 'Vorbei', mein ? `Platz ${mein.platz}: ${esc(mein.text)}` : 'Von euch kam keine Antwort an.');
      case 'end': return gross('Danke fürs Mitspielen!', 'Schaut auf den Beamer.');
      default: return gross('Verbunden', 'Sobald eine Frage läuft, erscheint hier euer Buzzer.');
    }
  }

  function setzen() {
    const max = Math.max(0, st.teams[ich][1]), halb = Math.floor(max / 2);
    if (!max) { huelle('<h2>Ihr habt noch keine Punkte</h2><p>Setzen könnt ihr deshalb nichts. Beim Rennen fahrt ihr trotzdem mit.</p><button class="haupt">Mitfahren</button>'); $('.haupt').onclick = () => abgeben(0); return; }
    huelle(`<form><h2>Euer geheimer Einsatz</h2><p>Zwischen 0 und ${max} Punkten</p><input id="tipp" inputmode="numeric" autocomplete="off" value="${halb}" aria-label="Einsatz">
      <div class="drei"><button type="button" data-e="0">Nichts</button><button type="button" data-e="${halb}">Hälfte</button><button type="button" data-e="${max}">Alles</button></div><p class="hinweis" role="status"></p><button class="haupt">Einsatz abgeben</button></form>`);
    root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { $('input').value = b.dataset.e; });
    senden($('form'), () => { const t = $('input').value.trim(), v = +t; /^\d+$/.test(t) && v <= max ? abgeben(v) : $('.hinweis').textContent = `Bitte eine ganze Zahl von 0 bis ${max}.`; });
  }

  function rennen() {
    const qid = st.qid;
    if (lauf?.qid !== qid) {
      const start = performance.now() + (st.ph === 'count' ? st.rest : st.rest - st.dauer);
      const F = Fahrt(st.d.kurs, start, st.d.s[ich], ich, w => an('wert', { t: ich, qid, wert: w }, 0),
        zeit => { ab[qid] = 1; const m = () => an('wert', { t: ich, qid, wert: [ZIELWEG, F.x, F.z, F.w, 0], fertig: true, zeit }); m(); setTimeout(m, 700); setTimeout(male, 1200); });
      lauf = { qid, fahrt: F };
    }
    const F = lauf.fahrt, E = F.eingabe, t = ich;
    huelle(`<div class="strecke"><div class="leinwand"></div><div class="info"><b class="platz"></b><span class="runde"></span></div><div class="ansage"></div>
      <div class="pult"><button data-k="links" aria-label="Nach links lenken">◀</button><button data-k="rechts" aria-label="Nach rechts lenken">▶</button><button data-k="rueck" aria-label="Bremsen und rückwärts fahren"><b>R</b><small>zurück</small></button><button data-k="gas" aria-label="Gas geben"><b>GAS</b></button></div></div>`);
    const halter = $('.leinwand'), platz = $('.platz'), runde = $('.runde'), ansage = $('.ansage');
    root.querySelectorAll('[data-k]').forEach(b => {
      const k = b.dataset.k, setze = an => { E[k] = an; b.classList.toggle('an', an); };
      b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} setze(true); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => setze(false); b.oncontextmenu = e => e.preventDefault();
    });
    let bild3d = null; const weg = () => { bild3d?.weg(); bild3d = null; };
    Ansicht(halter, st.d.kurs, 'handy', [{ t, farbe: FARBEN[t][1], name: '' }]).then(b => { bild3d = b; if (!halter.isConnected) weg(); });
    const schreibe = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const bild = () => {
      if (!halter.isConnected || lauf?.fahrt !== F) return weg();
      requestAnimationFrame(bild); F.schritt();
      const jetzt = performance.now();
      bild3d?.male([{ t, x: F.x, z: F.z, w: F.w, v: F.v, lenk: F.lenk, schub: F.schub, stoss: F.stoss, gas: E.gas, bremst: E.rueck && F.v > .5 }]);
      schreibe(platz, jetzt > F.start && st.d?.platz ? `Platz ${st.d.platz[t]}` : ''); schreibe(runde, `Runde ${Math.max(1, Math.min(RENNEN.runden, Math.floor(F.weg / RUNDE) + 1))} von ${RENNEN.runden} · ${Math.round(Math.abs(F.v) * 6)} km/h`);
      schreibe(ansage, jetzt < F.start ? String(Math.ceil((F.start - jetzt) / 1000)) : jetzt < F.start + 900 ? 'Los!' : F.fertig ? 'Ziel!' : F.falsch ? 'Falsche Richtung!' : '');
    };
    bild();
  }

  // Per Klick und Enter statt per Formularversand, denn manche eingebetteten Ansichten sperren den.
  function senden(f, tu) {
    f.onsubmit = e => e.preventDefault();
    f.querySelector('.haupt').onclick = e => { e.preventDefault(); tu(); };
    f.querySelector('input').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); tu(); } };
  }

  function teamwahl() {
    root.innerHTML = wahl < 0
      ? `<div class="wahl"><h2>Welches Team seid ihr?</h2><p>Ein Handy pro Team.</p>${st.teams.map((t, i) => `<button data-t="${i}" style="background:${FARBEN[i][1]};color:${schrift(i)}"><b>${esc(t[0])}</b>${t[3] ? '<small>schon verbunden</small>' : ''}</button>`).join('')}</div>`
      : `<form class="wahl"><h2>Wie heißt euer Team?</h2><input id="teamname" maxlength="18" autocomplete="off" value="${esc(st.teams[wahl][0])}" aria-label="Teamname">
         ${st.teams[wahl][3] ? '<p>Dieses Team hat schon ein Handy. Wenn ihr weitermacht, übernimmt dieses Handy.</p>' : ''}
         <button class="haupt">Mitspielen</button><button type="button" class="zart">Anderes Team</button></form>`;
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { wahl = +b.dataset.t; male(); });
    const f = $('form');
    if (f) { senden(f, () => { wach(); an('dabei', { t: wahl, name: $('input').value }); }); $('.zart').onclick = () => { wahl = -1; male(); }; }
  }

  function buzzer() {
    huelle('<button class="buzzer" aria-label="Buzzer drücken"><span>BUZZ</span></button>');
    const b = $('.buzzer');
    b.onpointerdown = b.onclick = () => {
      if (b.disabled) return;
      b.disabled = true; navigator.vibrate?.(60); an('buzz', { t: ich, qid: st.qid });
      setTimeout(() => { b.disabled = false; }, 1200); // falls die Nachricht verloren ging
    };
  }

  function abgeben(wert) { ab[st.qid] = 1; navigator.vibrate?.(40); an('wert', { t: ich, qid: st.qid, wert, fertig: true }); male(); }

  function spiel() {
    const d = st.d, qid = st.qid;
    if (lauf?.qid !== qid) lauf = { qid, start: performance.now() - (st.dauer - st.rest), taps: 0, wahl: [] };
    const L = lauf;
    if (st.typ === 'schaetzen') {
      huelle(`<form><h2>${esc(d.frage)}</h2><label for="tipp">Euer Tipp in ${esc(d.einheit)}</label><input id="tipp" inputmode="decimal" autocomplete="off" placeholder="0"><p class="hinweis" role="status"></p><button class="haupt">Tipp abgeben</button></form>`);
      senden($('form'), () => {
        const v = parseFloat($('input').value.replace(/[.\s](?=\d{3}(\D|$))/g, '').replace(',', '.'));
        Number.isFinite(v) ? abgeben(v) : $('.hinweis').textContent = 'Bitte eine Zahl eingeben.';
      });
    } else if (st.typ === 'sprint') {
      huelle('<button class="buzzer tipp"><span>TIPPEN!</span><i>0</i></button>');
      let gesendet = 0;
      $('.buzzer').onpointerdown = e => { e.preventDefault(); L.taps++; $('i').textContent = L.taps; };
      tickt = setInterval(() => {
        if (performance.now() - L.start >= st.dauer) { clearInterval(tickt); return abgeben(L.taps); }
        if (L.taps !== gesendet) { gesendet = L.taps; an('wert', { t: ich, qid, wert: L.taps }, 0); }
      }, 200);
    } else if (st.typ === 'stoppuhr') {
      huelle('<button class="buzzer"><span>STOPP</span><i>bei 10 Sekunden</i></button>');
      $('.buzzer').onpointerdown = () => abgeben(Math.round(performance.now() - L.start));
    } else if (st.typ === 'wahrfalsch') {
      const n = L.wahl.length;
      huelle(`<p>${n + 1} von ${d.saetze.length}</p><h2>${esc(d.saetze[n])}</h2><div class="zwei"><button data-w="1">Wahr</button><button data-w="0">Falsch</button></div>`);
      root.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { L.wahl.push(b.dataset.w === '1'); L.wahl.length === d.saetze.length ? abgeben(L.wahl) : spiel(); });
    } else {
      const merken = st.typ === 'merken', n = merken ? d.anzahl : d.liste.length;
      huelle(`<h2>${merken ? `Welche ${n} waren dabei?` : esc(d.frage)}</h2>${merken ? '' : '<p>Tippt sie nacheinander an. Nochmal tippen nimmt zurück.</p>'}
        <div class="${merken ? 'raster' : 'reihe'}">${d.liste.map((x, i) => `<button data-i="${i}">${merken ? '' : '<i></i>'}${esc(x)}</button>`).join('')}</div><button class="haupt" disabled>Abgeben</button>`);
      const zeige = () => {
        root.querySelectorAll('[data-i]').forEach(b => { const p = L.wahl.indexOf(+b.dataset.i); b.classList.toggle('an', p >= 0); b.setAttribute('aria-pressed', p >= 0); if (!merken) b.firstChild.textContent = p < 0 ? '' : p + 1; });
        $('.haupt').disabled = L.wahl.length !== n;
      };
      root.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, p = L.wahl.indexOf(i); p >= 0 ? L.wahl.splice(p, 1) : L.wahl.length < n && L.wahl.push(i); zeige(); });
      $('.haupt').onclick = () => abgeben(L.wahl);
      zeige();
    }
  }
  male();
  return { zu() { clearInterval(puls); clearInterval(tickt); document.removeEventListener('visibilitychange', sichtbar); netz.zu(); } };
}

// Das Handy der Spielleitung: Lösung sehen und die Show fernsteuern.
function Leitung(root, raum, key) {
  let m = null, sitzung, zuletzt = 0, bild = '';
  root.className = 'leitung';
  const netz = Netz(raum, 'm-' + key, x => { if (x.h === sitzung && x.n <= m.n) return; sitzung = x.h; m = x; zuletzt = Date.now(); male(); }, ok => { if (ok) netz.sende('c', { k: 'hallo' }, 1); });
  let liste = false;
  const male = () => {
    if (liste) return;
    const weg = !m || Date.now() - zuletzt > 9000;
    const neu = weg ? `<h2>Verbinde mit dem Spiel …</h2><p>Ist die Spielwand am Beamer geöffnet?</p>`
      : `<p>${esc(m.ort)}</p><h2>${esc(m.titel)}</h2>${m.frage ? `<p>${esc(m.frage)}</p>` : ''}${m.loesung ? `<div class="loesung"><small>Lösung, nur für dich</small>${esc(m.loesung)}</div>` : ''}${m.dran ? `<p class="dran">${esc(m.dran)}</p>` : ''}
        <div class="knoepfe">${m.knoepfe.map(([id, t, a]) => `<button data-a="${esc(id)}" class="${esc(a || '')}" ${SYMBOLE[id] ? `aria-label="${esc(t)}"` : ''}>${SYMBOLE[id] || esc(t)}</button>`).join('')}</div>
        ${m.wand ? `<div class="miniwand">${KATEGORIEN.map(k => `<b>${esc(k.name)}</b>`).join('')}${PUNKTE.map((p, r) => KATEGORIEN.map((k, c) => `<button data-a="feld:${c}-${r}" ${m.wand.includes(c + '-' + r) ? 'disabled' : ''} style="background:${k.farbe}">${p}</button>`).join('')).join('')}</div>` : ''}<button class="zart alle">Alle Fragen und Lösungen</button>`;
    if (neu === bild) return;
    bild = root.innerHTML = neu;
    const alle = root.querySelector('.alle'); if (alle) alle.onclick = () => { liste = true; Fragenliste(root, () => { liste = false; bild = ''; root.className = 'leitung'; male(); }); };
    root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { navigator.vibrate?.(30); netz.sende('c', { k: 'taste', key, a: b.dataset.a, bei: m.stand }, 1); });
  };
  navigator.wakeLock?.request('screen').catch(() => {});
  setInterval(male, 3000); male();
}

// Alle Fragen mit Lösungen, nur für das Handy der Spielleitung.
function Fragenliste(app, zurueck) {
  app.className = 'liste';
  app.innerHTML = `<button class="zart">Zurück</button><h1>Alle Fragen und Lösungen</h1>${KATEGORIEN.map(k => `<h2 style="--k:${k.farbe}">${k.name}</h2>${k.felder.map((f, i) => {
    const l = f.song ? `${f.song[0]}, ${f.song[1]} (${f.song[2]})` : f.songs ? f.songs.map(s => `${s[0]}, ${s[1]} (${s[2]})`).join(' → ') : f.liste ? f.liste.map(x => x.join(', ')).join(' → ') : f.saetze ? '' : f.dabei ? f.dabei.join(', ') : f.einheit ? `${zahl(f.antwort)} ${f.einheit}` : f.antwort || TYPEN[f.typ][1];
    return `<article><b>${PUNKTE[i]}</b><div><h3>${esc(f.titel || TYPEN[f.typ][0])}</h3>${f.frage ? `<p>${esc(f.frage)} ${f.bild || ''}</p>` : ''}${f.hinweise ? `<ol>${f.hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}${f.saetze ? `<ol>${f.saetze.map(s => `<li>${esc(s[0])} <strong>${s[1] ? 'Wahr' : 'Falsch'}</strong>. ${esc(s[2] || '')}</li>`).join('')}</ol>` : ''}${l ? `<p><strong>${esc(l)}</strong></p>` : ''}</div></article>`;
}).join('')}`).join('')}`;
  app.querySelector('button').onclick = zurueck; scrollTo(0, 0);
}
