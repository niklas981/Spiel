# Kategoriewand

Spielshow für sechs Teams: eine Kategoriewand am Beamer, die Handys der Teams sind Buzzer.

- `fragen.js` enthält alle Fragen, Lösungen und Songs.
- Die Seite ist rein statisch. `index.html` öffnen genügt, für die Handys braucht sie eine öffentliche Adresse.
- Beamer und Handys reden über die öffentlichen MQTT-Server von EMQX und HiveMQ. Dort laufen nur Teamnamen, Antworten und Spielstand durch.

Enthalten sind three.js (MIT), MQTT.js (MIT), qrcode-generator (MIT) und die Schriften Lilita One, Figtree und Caveat (OFL).
