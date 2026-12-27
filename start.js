// Startseite und Auswahl der Ansicht.
{
  const app = document.getElementById('app'), p = new URLSearchParams(location.search);
  const code = p.get('r'), m = p.get('m');
  const rein = r => { app.className = ''; let id = merke.lies('kennung'); if (!id) { id = zufall(12); merke.setze('kennung', id); } Handy(app, r, id); };

  // Vorschau in Claude: kein Netz, deshalb eine Startseite zum Auswählen.
  function start() {
    app.className = 'start';
    app.innerHTML = `<div class="lichter">${KATEGORIEN.map(k => `<b style="--k:${k.farbe}">${k.name}</b>`).join('')}</div><h1>Kategoriewand</h1><p>Sechs Teams, fünf Kategorien, ein Buzzer pro Team.</p>
      <button id="beamer" class="haupt">Spielwand öffnen</button><button id="fragen" class="zart">Fragen und Lösungen ansehen</button>`;
    app.querySelector('#beamer').onclick = () => { app.className = ''; Beamer(app); };
    app.querySelector('#fragen').onclick = () => Fragenliste(app, start);
  }

  // Wer den Link zuerst öffnet, wird Host. Läuft schon ein Spiel, wird das Gerät zum Handy eines Teams.
  function suche() {
    app.className = 'start';
    app.innerHTML = '<h1>Kategoriewand</h1><p role="status">Einen Moment, ich schaue, ob schon ein Spiel läuft …</p>';
    const ich = zufall(10); let frist = 0, fertig = false, frage;
    const ende = tu => { if (fertig) return; fertig = true; clearInterval(frage); clearTimeout(ohneNetz); netz.zu(); tu(); };
    const netz = Netz(LOBBY, 'l', m => {
      if (m.k === 'da' && /^[A-Z2-9]{4}$/.test(m.raum)) ende(() => rein(m.raum));
      // Öffnen zwei Geräte gleichzeitig, hat die kleinere Kennung Vorrang und das andere wartet länger.
      if (m.k === 'wer' && m.ich !== ich && String(m.ich) < ich && frist) frist = Math.max(frist, Date.now() + 5000);
    }, ok => { if (ok && !frist) { frist = Date.now() + 2800; netz.sende('l', { k: 'wer', ich }, 1); } });
    frage = setInterval(() => { if (!frist) return; if (Date.now() > frist) return ende(alsHost); netz.sende('l', { k: 'wer', ich }, 1); }, 600);
    const ohneNetz = setTimeout(() => {
      if (frist) return;
      if (!KLEIN) return ende(alsHost); // Der Laptop kann auch ohne Netz spielen, dann ohne Handys.
      ende(() => { app.innerHTML = '<h1>Kategoriewand</h1><p>Keine Verbindung. Prüfe bitte das Internet auf diesem Handy.</p><button class="haupt">Neu versuchen</button>'; app.querySelector('button').onclick = suche; });
    }, 9000);
  }
  function alsHost() { app.className = ''; Beamer(app); }

  if (code && /^[A-Z2-9]{4}$/i.test(code)) rein(code.toUpperCase());
  else if (m && /^[A-Z2-9]{4}-[A-Z2-9]{12}$/.test(m)) Leitung(app, m.slice(0, 4), m.slice(5));
  else if (VORSCHAU) start();
  else if (p.has('host')) alsHost();
  else suche();
}
