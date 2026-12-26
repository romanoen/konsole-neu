// Was sich am Avatar aendern laesst. Benutzen Handy und Fernseher.
window.AVATARTEILE = (() => {
  // Jede Auswahl ist eine Nummer. art: farbe zeigt Farbpunkte, sonst Bilder aus avatar/<id>-<nr>.png. blick: wohin die Kamera faehrt
  const TEILE = [
    { id: 'haut', name: 'Haut', blick: 'gesicht', farbe: ['#fbd9bd', '#f2b98f', '#e9a77c', '#c98a5e', '#a9694a', '#7d4a30', '#56321f', '#9fd08a'] },
    { id: 'frisur', name: 'Frisur', blick: 'kopf', zahl: 8 }, { id: 'haar', name: 'Haarfarbe', blick: 'kopf', farbe: ['#251a2e', '#5b2f1c', '#96582c', '#e0b04e', '#c2452d', '#d8dde6', '#3f7be0', '#ff6fb1'] },
    { id: 'augen', name: 'Augen', blick: 'gesicht', zahl: 4 }, { id: 'mund', name: 'Mund', blick: 'gesicht', zahl: 4 }, { id: 'extra', name: 'Extra', blick: 'kopf', zahl: 8 },
    { id: 'trikot', name: 'Oberteil', blick: 'oben', farbe: ['#2f6fd6', '#e02d43', '#2fae94', '#ffb02e', '#7a4fd0', '#ff6fb1', '#f4f7fc', '#1f2747'] }, { id: 'muster', name: 'Muster', blick: 'oben', zahl: 4 },
    { id: 'hose', name: 'Hose', blick: 'unten', farbe: ['#1f2747', '#3f7be0', '#f4f7fc', '#6b7690', '#2fae94', '#e02d43', '#ffb02e', '#7a4fd0'] }, { id: 'schuhe', name: 'Schuhe', blick: 'schuhe', farbe: ['#f4f7fc', '#e02d43', '#ff7a1a', '#ffd84a', '#2fae94', '#3f7be0', '#7a4fd0', '#1f2747'] },
  ];
  const ANFANG = { haut: 2, frisur: 0, haar: 1, augen: 0, mund: 0, extra: 0, trikot: 0, muster: 1, hose: 0, schuhe: 0 };
  return { TEILE, ANFANG };
})();
