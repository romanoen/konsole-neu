// Die Spiele. Ein neues braucht einen Ordner in spiele/ (kachel.jpg, kachel.mp4, vorschau.jpg, vorschau.mp4) und eine Zeile hier.
// spiel: true heisst, im Ordner liegt auch spiel.js und das Spiel laesst sich starten. handy: true heisst, es gibt dazu handy.js fuer die Anzeige auf dem Handy.
// mit: true heisst, Freunde koennen per QR-Code mitspielen. gast: true heisst, fuer sie gibt es gast.js statt handy.js.
// suche: weitere Woerter, unter denen man das Spiel findet.
// roh: true schickt die Bewegungsdaten an handy.js statt als Zeiger an den Fernseher. still: true heisst, das Spiel braucht keine Bewegung.
// menue: true heisst, „Von vorn“ fuehrt ins Menue des Spiels und heisst in der Pause auch so.
window.SPIELE = [
  { id: 'tennis', menue: true, suche: ['schläger', 'ball', 'sport', 'match', 'aufschlag'], name: 'Tennis', text: 'Hol aus und zieh durch, wenn der Ring grün wird.', art: ['1 bis 4 Spieler', 'Mit Schwung'], farbe: '#d2ea26', tief: '#14564f', spiel: true, mit: true, handy: true, gast: true, roh: true },
  { id: 'obst', suche: ['schwert', 'schneiden', 'frucht', 'früchte', 'fruit', 'melone', 'bombe', 'klinge'], name: 'Obstsalat', text: 'Zerschneide alles, was fliegt. Nur nicht die Bomben.', art: ['1 bis 4 Spieler', 'Mit Schwung'], farbe: '#6fd14b', tief: '#21438c', spiel: true, mit: true },
  { id: 'poker', suche: ['karten', 'texas', 'holdem', 'chips', 'blatt', 'bluffen'], name: 'Poker', text: 'Dein Blatt siehst nur du. Lotte, Kurt und Mina warten schon.', art: ['1 bis 4 Spieler', 'Ruhig'], farbe: '#ff8a1f', tief: '#6b2443', spiel: true, mit: true, handy: true, still: true },
  { id: 'spuk', suche: ['geist', 'geister', 'grusel', 'horror', 'haus', 'villa', 'einbrecher', 'halloween', 'angst'], name: 'Spuk', text: 'Ihr seid die Geister. Vertreibt die Einbrecher aus eurer Villa.', art: ['1 bis 4 Spieler', 'Laut und mit Blitzen'], farbe: '#9fd8ff', tief: '#1b2230', spiel: true, mit: true, handy: true, roh: true },
  { id: 'bowling', suche: ['kegeln', 'kugel', 'sport', 'strike'], name: 'Bowling', text: 'Schwing das Handy, die Kugel rollt.', art: ['Kommt bald'], farbe: '#ff4fa3', tief: '#4b2a78' },
  { id: 'quiz', suche: ['fragen', 'raten', 'wissen', 'party'], name: 'Quiz', text: 'Jeder antwortet auf dem eigenen Handy.', art: ['Kommt bald'], farbe: '#ffd84a', tief: '#4a2aa8' },
];
