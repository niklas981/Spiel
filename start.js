// Startseite und Auswahl der Ansicht.
{
  const app = document.getElementById('app'), p = new URLSearchParams(location.search);
  const code = p.get('r'), m = p.get('m');
  const rein = r => { app.className = ''; let id = merke.lies('kennung'); if (!id) { id = zufall(12); merke.setze('kennung', id); } Handy(app, r, id); };

  function start() {
    app.className = 'start';
    app.innerHTML = `<div class="lichter">${KATEGORIEN.map(k => `<b style="--k:${k.farbe}">${k.name}</b>`).join('')}</div><h1>Kategoriewand</h1><p>Sechs Teams, fünf Kategorien, ein Buzzer pro Team.</p>
      ${KLEIN && !VORSCHAU ? '' : '<button id="beamer" class="haupt">Spielwand öffnen</button>'}
      ${VORSCHAU ? '' : '<form><label for="code">Mit dem Handy mitspielen</label><div><input id="code" maxlength="4" placeholder="Code" autocomplete="off" autocapitalize="characters"><button>Los</button></div></form>'}
      ${VORSCHAU ? '<button id="fragen" class="zart">Fragen und Lösungen ansehen</button>' : ''}`;
    const b = app.querySelector('#beamer'), l = app.querySelector('#fragen');
    if (b) b.onclick = () => { app.className = ''; Beamer(app); };
    if (l) l.onclick = () => Fragenliste(app, start);
    const f = app.querySelector('form');
    if (f) f.onsubmit = e => { e.preventDefault(); const r = f.querySelector('input').value.trim().toUpperCase(); if (/^[A-Z2-9]{4}$/.test(r)) rein(r); };
  }
  if (code && /^[A-Z2-9]{4}$/i.test(code)) rein(code.toUpperCase());
  else if (m && /^[A-Z2-9]{4}-[A-Z2-9]{12}$/.test(m)) Leitung(app, m.slice(0, 4), m.slice(5));
  else start();
}
