// Alle 25 Felder der Kategoriewand. Reihenfolge je Kategorie: 20, 40, 60, 80, 100 Punkte.
// Typen mit Buzzer:      quiz, hinweise, pixel, song, melodie
// Songs: Titel, Interpret, Jahr, Hörprobe (iTunes). Fehlt die Hörprobe, sucht der Beamer sie selbst.
// Typen für alle Teams:  schaetzen, wahrfalsch, sortieren, merken, sprint, stoppuhr
// Finalrunde: Länge der Farbfolge und Tempo (Millisekunden pro Farbe) je Runde.
const FINALE = { typ: 'folge', titel: 'Farbfolge', runden: [[4, 800], [5, 750], [6, 700], [7, 650], [8, 600], [9, 550], [10, 500], [12, 450]] };
const PADS = [['Rot', '#e5383b', '▲'], ['Blau', '#2f86e6', '●'], ['Gelb', '#ffc83d', '■'], ['Grün', '#3cb86a', '★']];
const MINDEST = 50; // So viel darf im Finale jedes Team setzen, auch mit weniger Punkten.
const PUNKTE = [20, 40, 60, 80, 100];
const KATEGORIEN = [
  { name: 'Sport', farbe: '#ff6b45', felder: [
    { typ: 'quiz', frage: 'In welcher Sportart gibt es Aufschlag, Block und Schmetterball, mit sechs Spielern pro Team auf dem Feld?', antwort: 'Volleyball' },
    { typ: 'sprint', titel: '100-Meter-Sprint' },
    { typ: 'schaetzen', frage: 'Mike Powell sprang 1991 Weltrekord im Weitsprung. Wie weit flog er?', antwort: 895, einheit: 'cm' },
    { typ: 'stoppuhr', titel: 'Die innere Uhr' },
    { typ: 'hinweise', frage: 'Wer bin ich?', hinweise: [
      'Ich wurde 1978 in Würzburg geboren.',
      'Ich blieb 21 Spielzeiten lang beim selben Verein.',
      'Mein Markenzeichen war ein Wurf auf einem Bein, im Rückwärtsfallen.',
      'Ich bin 2,13 Meter groß.',
      '2011 wurde ich mit Dallas NBA-Meister.'], antwort: 'Dirk Nowitzki' },
  ] },
  { name: 'Bibel', farbe: '#4fc0ee', felder: [
    { typ: 'quiz', frage: 'Welche biblische Geschichte ist das?', bild: '🌧️🛶🐘🦒🕊️🌈', antwort: 'Die Arche Noah' },
    { typ: 'wahrfalsch', titel: 'Bibel-Blitz', saetze: [
      ['Das erste Buch der Bibel heißt Genesis oder 1. Mose.', true],
      ['Jesus wurde in Nazareth geboren.', false, 'In Bethlehem, aufgewachsen ist er in Nazareth.'],
      ['David besiegte Goliat mit Schleuder und Stein.', true],
      ['Mose zog mit dem Volk Israel ins verheißene Land ein.', false, 'Er sah es nur von Weitem. Josua führte das Volk hinein.'],
      ['In der Bibel steht, dass genau drei Weise zu Jesus kamen.', false, 'Eine Zahl nennt die Bibel nicht, nur drei Geschenke.'],
      ['Paulus hatte auch den Namen Saulus.', true]] },
    { typ: 'hinweise', frage: 'Welche Person der Bibel bin ich?', hinweise: [
      'Jesus heilte meine Schwiegermutter vom Fieber.',
      'Mein Bruder heißt Andreas.',
      'Von Beruf war ich Fischer.',
      'Ich ging auf dem Wasser und bekam dann Angst.',
      'Bevor der Hahn krähte, habe ich dreimal gelogen.'], antwort: 'Petrus (Simon Petrus)' },
    { typ: 'sortieren', titel: 'Was geschah zuerst?', frage: 'Bringt die Ereignisse in die Reihenfolge der Bibel, das früheste zuerst.', liste: [
      ['Turmbau zu Babel'], ['Abraham bricht auf'], ['Auszug aus Ägypten'], ['David wird König'], ['Verschleppung nach Babylon'], ['Geburt Jesu']] },
    { typ: 'schaetzen', frage: 'Wie viele Kapitel haben die 66 Bücher der Bibel zusammen? (Altes und Neues Testament, ohne Spätschriften)', antwort: 1189, einheit: 'Kapitel' },
  ] },
  { name: 'Essen', farbe: '#ffc83d', felder: [
    { typ: 'quiz', frage: 'Aus welcher Hülsenfrucht wird Hummus gemacht?', antwort: 'Kichererbsen' },
    { typ: 'pixel', frage: 'Welches Essen versteckt sich hier?', bild: '🥨', antwort: 'Brezel' },
    { typ: 'merken', titel: 'Der perfekte Kellner', dabei: ['🍕 Pizza', '🍋 Zitrone', '🥕 Karotte', '🧀 Käse', '🍪 Keks', '🍇 Trauben', '🥚 Ei', '🍔 Burger'],
      falsch: ['🍎 Apfel', '🍌 Banane', '🥦 Brokkoli', '🍩 Donut', '🌽 Mais', '🍓 Erdbeere', '🥖 Baguette', '🍟 Pommes'] },
    { typ: 'sortieren', titel: 'Kalorien-Treppe', frage: 'Sortiert nach Kalorien pro 100 Gramm, am wenigsten zuerst.', liste: [
      ['Salatgurke', 'ca. 12 kcal'], ['Apfel', 'ca. 52 kcal'], ['Banane', 'ca. 90 kcal'], ['Vollkornbrot', 'ca. 220 kcal'], ['Milchschokolade', 'ca. 535 kcal'], ['Butter', 'ca. 740 kcal']] },
    { typ: 'schaetzen', frage: 'Wie viel Zucker steckt in einem Liter klassischer Coca-Cola?', antwort: 106, einheit: 'Gramm' },
  ] },
  { name: 'Musik', farbe: '#ff8cc0', felder: [
    { typ: 'melodie', frage: 'Welche berühmte Melodie ist das?', antwort: '„Ode an die Freude“ von Ludwig van Beethoven', tempo: 132,
      noten: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2' },
    { typ: 'song', frage: 'Wie heißt der Song, und wer singt ihn?', song: ['Dancing Queen', 'ABBA', 1976,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/9a/c1/a4/9ac1a457-6b2d-91f2-a74a-5e2ee7241d69/mzaf_15132640738584640960.plus.aac.p.m4a'] },
    { typ: 'song', frage: 'Wie heißt der Song, und wer singt ihn?', song: ['99 Luftballons', 'Nena', 1983,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/a7/6e/fb/a76efb31-b380-673f-886d-a31b8f763815/mzaf_1652288231289913225.plus.aac.p.m4a'] },
    { typ: 'sortieren', titel: 'Hit-Zeitstrahl', frage: 'Hört vier Hits und sortiert sie nach Erscheinungsjahr, den ältesten zuerst.', songs: [
      ['Hey Jude', 'The Beatles', 1968,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/fa/a5/ad/faa5ad7b-abf9-5564-626a-0ee0673d76b6/mzaf_18344355317938969733.plus.aac.p.m4a'], ['Bohemian Rhapsody', 'Queen', 1975,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/44/10/de/4410de9b-4b10-c763-baf8-c4911c032248/mzaf_3700911105004619705.plus.aac.p.m4a'], ['I Wanna Dance with Somebody', 'Whitney Houston', 1987,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/e4/c2/db/e4c2dbf6-e81a-dfa7-af69-103b13fc407d/mzaf_3003640634484186916.plus.aac.p.m4a'], ['Rolling in the Deep', 'Adele', 2010,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/84/ab/e5/84abe549-c9d6-3de2-cdd0-90e9256a637e/mzaf_7958095177960014950.plus.aac.p.m4a']] },
    { typ: 'song', frage: 'Titel, Interpret und Erscheinungsjahr? Beim Jahr sind zwei Jahre Abweichung erlaubt.', song: ['Africa', 'Toto', 1982,
        'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/bb/3d/07/bb3d07a3-b3af-2c99-5c9f-eb72796268c2/mzaf_11871467005041854011.plus.aac.p.m4a'] },
  ] },
  { name: 'Natur', farbe: '#59d185', felder: [
    { typ: 'pixel', frage: 'Welches Tier versteckt sich hier?', bild: '🦔', antwort: 'Igel' },
    { typ: 'hinweise', frage: 'Welches Tier bin ich?', hinweise: [
      'Ich habe drei Herzen.', 'Mein Blut ist blau.', 'Knochen habe ich keine, deshalb passe ich durch enge Spalten.', 'Bei Gefahr verspritze ich Tinte.', 'Ich habe acht Arme.'], antwort: 'Oktopus (Krake)' },
    { typ: 'schaetzen', frage: 'Wie viele Zähne hat ein ausgewachsener Hund normalerweise?', antwort: 42, einheit: 'Zähne' },
    { typ: 'wahrfalsch', titel: 'Natur-Blitz', saetze: [
      ['Spinnen sind Insekten.', false, 'Sie sind Spinnentiere und haben acht statt sechs Beine.'],
      ['Die Tomate ist botanisch gesehen eine Beere.', true],
      ['Die Erdbeere ist botanisch gesehen eine Beere.', false, 'Sie ist eine Sammelnussfrucht.'],
      ['Bambus gehört zu den Gräsern.', true],
      ['Eisbären jagen in freier Natur Pinguine.', false, 'Eisbären leben im Norden, Pinguine fast nur auf der Südhalbkugel.'],
      ['Fledermäuse sind Säugetiere.', true]] },
    { typ: 'quiz', frage: 'Welcher heimische Nadelbaum wirft im Herbst seine Nadeln ab?', antwort: 'Die Lärche' },
  ] },
];
