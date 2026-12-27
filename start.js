// Startseite und Auswahl der Ansicht.
{
  const app = document.getElementById('app'), p = new URLSearchParams(location.search);
  const code = p.get('r'), m = p.get('m');
  const rein = r => { app.className = ''; let id = merke.lies('kennung'); if (!id) { id = zufall(12); merke.setze('kennung', id); } Handy(app, r, id); };

  const liste = () => {
    app.className = 'liste';
    app.innerHTML = `<button class="zart">Zurück</button><h1>Alle Fragen und Lösungen</h1>${KATEGORIEN.map(k => `<h2 style="--k:${k.farbe}">${k.name}</h2>${k.felder.map((f, i) => {
      const l = f.song ? `${f.song[0]}, ${f.song[1]} (${f.song[2]})` : f.songs ? f.songs.map(s => `${s[0]}, ${s[1]} (${s[2]})`).join(' → ') : f.liste ? f.liste.map(x => x.join(', ')).join(' → ') : f.saetze ? '' : f.dabei ? f.dabei.join(', ') : f.einheit ? `${zahl(f.antwort)} ${f.einheit}` : f.antwort || TYPEN[f.typ][1];
      return `<article><b>${PUNKTE[i]}</b><div><h3>${esc(f.titel || TYPEN[f.typ][0])}</h3>${f.frage ? `<p>${esc(f.frage)} ${f.bild || ''}</p>` : ''}${f.hinweise ? `<ol>${f.hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}${f.saetze ? `<ol>${f.saetze.map(s => `<li>${esc(s[0])} <strong>${s[1] ? 'Wahr' : 'Falsch'}</strong>. ${esc(s[2] || '')}</li>`).join('')}</ol>` : ''}${l ? `<p><strong>${esc(l)}</strong></p>` : ''}</div></article>`;
    }).join('')}`).join('')}<h2 style="--k:var(--licht)">Finale</h2><article><b>★</b><div><h3>Farbfolge</h3><p>Jedes Team setzt geheim Punkte. ${TYPEN.folge[1]} Die Folgen werden jedes Mal neu ausgelost.</p></div></article>`;
    app.querySelector('button').onclick = start; scrollTo(0, 0);
  };

  function start() {
    app.className = 'start';
    app.innerHTML = `<div class="lichter">${KATEGORIEN.map(k => `<b style="--k:${k.farbe}">${k.name}</b>`).join('')}</div><h1>Kategoriewand</h1><p>Sechs Teams, fünf Kategorien, ein Buzzer pro Team.</p>
      <button id="beamer" class="haupt">Spielwand öffnen</button>
      ${VORSCHAU ? '' : '<form><label for="code">Mit dem Handy mitspielen</label><div><input id="code" maxlength="4" placeholder="Code" autocomplete="off" autocapitalize="characters"><button>Los</button></div></form>'}
      <button id="fragen" class="zart">Fragen und Lösungen ansehen</button>`;
    app.querySelector('#beamer').onclick = () => { app.className = ''; Beamer(app); };
    app.querySelector('#fragen').onclick = liste;
    const f = app.querySelector('form');
    if (f) f.onsubmit = e => { e.preventDefault(); const r = f.querySelector('input').value.trim().toUpperCase(); if (/^[A-Z2-9]{4}$/.test(r)) rein(r); };
  }
  if (code && /^[A-Z2-9]{4}$/i.test(code)) rein(code.toUpperCase());
  else if (m && /^[A-Z2-9]{4}-[A-Z2-9]{12}$/.test(m)) Leitung(app, m.slice(0, 4), m.slice(5));
  else start();
}
