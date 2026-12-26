// Das Menue auf dem Fernseher zeigt nur an: Titel und Einstellungen links, daneben stehen die Figuren am Netz. Eingestellt wird mit Knoepfen auf dem Handy (handy.js).
import { BALL } from './ball.js';
const WERTE = { ort: ['Platz', { stadion: 'Stadion', strand: 'Strand' }], art: ['Modus', { '1-1': '1 gegen 1', '2-2': '2 gegen 2' }], staerke: ['Computer', { locker: 'Leicht', normal: 'Mittel', profi: 'Schwer' }], laenge: ['Länge', { 1: 'Ein Spiel', 2: 'Zwei Siege' }] };

export class Menue {
  // sende(m): an das Handy
  constructor({ $, sende }) {
    Object.assign(this, { $, sende, zug: 0, zeilen: {}, bei: new Map() }); this.tafel = $('mTafel'); this.ball = $('mBall'); this.ball.innerHTML = BALL;
    for (const [art, [name]] of Object.entries(WERTE)) { const e = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = name; e.append(a, b); $('mWerte').append(e); this.zeilen[art] = e; }
  }
  // s: { titel, ort, art, staerke, laenge, computer, plaetze: { ich: { id, name, bild }, … } }
  zeige(s) {
    this.$('mArt').textContent = s.titel || 'Tennis'; this.$('mArt').classList.toggle('lang', (s.titel || '').length > 9); this.$('mText').textContent = `Tipp am Handy auf „${s.titel ? 'Revanche' : 'Spielen'}“.`;
    for (const [art, e] of Object.entries(this.zeilen)) { const b = e.lastChild, text = WERTE[art][1][s[art]]; if (b.textContent && b.textContent !== text) b.animate([{ transform: 'scale(1.25)', color: '#ffd84a' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2, 1.2, .4, 1)' }); b.textContent = text; }
    this.zeilen.staerke.hidden = !s.computer;      // spielen nur Menschen, ist die Staerke des Computers egal
    this.sende({ type: 'menue', titel: s.titel, ort: s.ort, art: s.art, staerke: s.staerke, laenge: s.laenge, computer: s.computer, plaetze: Object.fromEntries(Object.entries(s.plaetze).map(([k, p]) => [k, { id: p.id, name: p.name }])) }); for (const p of Object.values(s.plaetze)) if (p.bild) this.bilder(p.id, p.bild);
  }
  bilder(id, url) { if (this.bei.get(id) === url) return; this.bei.set(id, url); this.sende({ type: 'bild', id, url }); }
  // Am Handy wird der Ball hochgezogen (0..1): Er schaut unten schon in den Fernseher
  ziehe(k) { this.zug = k; if (this.flug) return; this.ball.style.transform = `translate3d(-50%, ${(-9 * k).toFixed(2)}vw, 0) rotate(${(-120 * k).toFixed(0)}deg)`; }
  // Er fliegt von unten herein aufs Feld, die Tafel weicht aus. dann: im Moment des Aufpralls
  fliege(dann) {
    if (this.flug) return; const ab = 9 * this.zug, ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches; this.zug = 0; this.tafel.classList.add('weg');
    const f = this.flug = this.ball.animate([{ transform: `translate3d(-50%, ${-ab}vw, 0) rotate(-120deg) scale(1)`, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: 'translate3d(10%, -38vw, 0) rotate(-560deg) scale(.5)', offset: 0.62, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translate3d(50%, -30vw, 0) rotate(-900deg) scale(.1)' }], { duration: ruhig ? 200 : 620, fill: 'forwards' });
    const ende = () => { if (this.flug !== f) return; this.flug = null; f.cancel(); this.ball.style.transform = ''; this.tafel.classList.remove('weg'); dann(); }; f.onfinish = ende; setTimeout(ende, 900);
  }
}
