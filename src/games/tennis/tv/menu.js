// The menu on the TV only displays: title and settings on the left, next to them the figures at the net. Settings are made with buttons on the phone (phone/index.js).
import { t } from '@console/i18n';
import { BALL } from '../shared/ball.js';
const VALUES = {
  venue: [t('menu.venue'), { stadium: t('venues.stadium'), beach: t('venues.beach') }],
  mode: [t('menu.mode'), { '1-1': t('modes.1-1'), '2-2': t('modes.2-2') }],
  skill: [t('computer'), { relaxed: t('skills.relaxed'), normal: t('skills.normal'), proLevel: t('skills.proLevel') }],
  matchLength: [t('menu.length'), { 1: t('lengths.1'), 2: t('lengths.2') }],
};

export class Menu {
  // emit(m): to the phone
  constructor({ $, emit }) {
    Object.assign(this, { $, emit, tug: 0, rowsOf: {}, atCard: new Map() });
    this.panelBoard = $('menuPanel');
    this.ball = $('menuBall');
    this.ball.innerHTML = BALL;
    for (const [key, [name]] of Object.entries(VALUES)) {
      const e = document.createElement('div'),
        a = document.createElement('dt'),
        b = document.createElement('dd');
      a.textContent = name;
      e.append(a, b);
      $('menuValues').append(e);
      this.rowsOf[key] = e;
    }
  }
  // s: { title, venue, mode, skill, length, computer, seats: { self: { id, name, picture }, … } }
  showAll(s) {
    this.$('menuTitle').textContent = s.headline || t('title');
    this.$('menuTitle').classList.toggle('lang', (s.headline || '').length > 9);
    this.$('menuText').textContent = t('menu.tap', { button: t(s.headline ? 'menu.rematch' : 'menu.play') });
    for (const [key, e] of Object.entries(this.rowsOf)) {
      const b = e.lastChild,
        text = VALUES[key][1][s[key]];
      if (b.textContent && b.textContent !== text)
        b.animate([{ transform: 'scale(1.25)', color: '#ffd84a' }, { transform: 'none' }], {
          duration: 380,
          easing: 'cubic-bezier(.2, 1.2, .4, 1)',
        });
      b.textContent = text;
    }
    this.rowsOf.skill.hidden = !s.computer; // if only humans play, the strength of the computer does not matter
    this.emit({
      type: 'menu',
      headline: s.headline,
      venue: s.venue,
      mode: s.mode,
      skill: s.skill,
      matchLength: s.matchLength,
      computer: s.computer,
      seats: Object.fromEntries(Object.entries(s.seats).map(([k, p]) => [k, { id: p.id, name: p.name }])),
    });
    for (const p of Object.values(s.seats)) if (p.picture) this.images(p.id, p.picture);
  }
  images(id, url) {
    if (this.atCard.get(id) === url) return;
    this.atCard.set(id, url);
    this.emit({ type: 'picture', id, url });
  }
  // The ball is being pulled up on the phone (0..1): it already peeks into the TV at the bottom
  drag(k) {
    this.tug = k;
    if (this.flight) return;
    this.ball.style.transform = `translate3d(-50%, ${(-9 * k).toFixed(2)}vw, 0) rotate(${(-120 * k).toFixed(0)}deg)`;
  }
  // It flies in from below onto the court, the panel gives way. then: at the moment of impact
  fly(whenDone) {
    if (this.flight) return;
    const startAt = 9 * this.tug,
      quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.tug = 0;
    this.panelBoard.classList.add('gone');
    const f = (this.flight = this.ball.animate(
      [
        {
          transform: `translate3d(-50%, ${-startAt}vw, 0) rotate(-120deg) scale(1)`,
          easing: 'cubic-bezier(.2,.6,.5,1)',
        },
        {
          transform: 'translate3d(10%, -38vw, 0) rotate(-560deg) scale(.5)',
          offset: 0.62,
          easing: 'cubic-bezier(.5,0,.9,.6)',
        },
        { transform: 'translate3d(50%, -30vw, 0) rotate(-900deg) scale(.1)' },
      ],
      { duration: quiet ? 200 : 620, fill: 'forwards' },
    ));
    const ending = () => {
      if (this.flight !== f) return;
      this.flight = null;
      f.cancel();
      this.ball.style.transform = '';
      this.panelBoard.classList.remove('gone');
      whenDone();
    };
    f.onfinish = ending;
    setTimeout(ending, 900);
  }
}
