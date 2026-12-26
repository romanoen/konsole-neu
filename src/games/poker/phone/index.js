// Poker on the phone: your cards and your decision. Only this phone knows your cards, the TV shows them face down.
import { t, formatNumber } from '@console/i18n';
import { stage, api } from '@console/game';
import { RANK_OF, HUE_OF } from '../shared/rules.js';

stage.innerHTML = `<style>
    #panel .poker { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; }
    #panel .sheet2 { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; perspective: 900px; } #panel .kt { position: relative; height: min(100%, 236px); aspect-ratio: 5 / 7; margin: 0 3px; border-radius: 18px; transform-style: preserve-3d; transition: transform .5s cubic-bezier(.2, 1.3, .4, 1); } #panel .kt:first-child { --w: -4deg; } #panel .kt:last-child { --w: 4deg; }
    #panel .kt { transform: translateY(var(--y, 0)) rotate(var(--w)) rotateY(180deg); } #panel .kt.open { transform: translateY(var(--y, 0)) rotate(var(--w)); } #panel .kt.gone { --y: -130vh; transition-duration: .4s; transition-timing-function: ease-in; } #panel .kt.missing { visibility: hidden; }
    #panel .kt div { position: absolute; inset: 0; border-radius: inherit; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 12px 26px #0006; } #panel .kt .v { background: #fff; color: #13294b; } #panel .kt .v.red { color: #e02d43; } #panel .kt .v b { position: absolute; left: 14px; top: 6px; font: 800 60px/1 var(--sport); } #panel .kt .v i { position: absolute; right: 10px; bottom: 4px; font: normal 112px/1 "Apple Symbols", sans-serif; }
    #panel .kt .h { transform: rotateY(180deg); background: repeating-linear-gradient(45deg, #ffd0a0 0 5px, transparent 5px 16px), repeating-linear-gradient(-45deg, #ffd0a0 0 5px, transparent 5px 16px), #ff7a1a; border: 9px solid #fff; }
    #panel .what { text-align: center; } #panel .what h2 { margin: 0; font: italic 900 33px/1.1 var(--sport); min-height: 1.1em; } #panel .what p { margin: 5px 0 0; color: #dbe4f5; min-height: 1.35em; }
    #panel .keysOf { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; transition: opacity .2s; } #panel .keysOf.outlets { opacity: .3; pointer-events: none; } #panel .keysOf button { min-height: 68px; border-radius: 22px; background: #23457a; font: italic 900 25px/1.05 var(--sport); } #panel .keysOf button:active { filter: brightness(1.25); } #panel .keysOf small { display: block; font: 700 17px/1.2 var(--sport); font-style: normal; } #panel .keysOf .yes { background: #ff7a1a; color: #0c2a54; } #panel .keysOf .wideness { grid-column: 1 / -1; }
    #panel .putOn { display: flex; flex-direction: column; gap: 12px; } #panel .putOn output { text-align: center; font: italic 900 52px/1 var(--sport); color: #ffd84a; font-variant-numeric: tabular-nums; } #panel .resample { display: flex; gap: 8px; } #panel .resample button { flex: 1; min-height: 50px; border-radius: 16px; background: #23457a; font-weight: 700; }
    #panel input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; margin: 0; background: none; touch-action: none; } #panel input[type=range]::-webkit-slider-runnable-track { height: 14px; border-radius: 7px; background: #23457a; } #panel input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 42px; height: 42px; margin-top: -14px; border-radius: 50%; background: #ff7a1a; border: 4px solid #fff; }</style>
    <div class="poker"><div class="sheet2"><div class="kt missing"><div class="v"><b></b><i></i></div><div class="h"></div></div><div class="kt missing"><div class="v"><b></b><i></i></div><div class="h"></div></div></div><div class="what" aria-live="polite"><h2>${t('startsSoon')}</h2><p></p></div>
    <div class="putOn" hidden><output></output><input type="range" aria-label="${t('buttons.stake')}"><div class="resample"><button data-t="0.5">${t('buttons.halfPot')}</button><button data-t="1">${t('buttons.pot')}</button><button data-t="everything">${t('buttons.everything')}</button></div></div>
    <div class="keysOf outlets"><button class="nope">${t('buttons.fold')}</button><button class="withOthers"></button><button class="upright wideness">${t('buttons.raise')}</button></div><div class="keysOf secured" hidden><button class="startAt">${t('buttons.back')}</button><button class="yes setBet">${t('buttons.bet')}</button></div><div class="keysOf over" hidden><button class="yes wideness again">${t('buttons.again')}</button></div></div>`;
const $ = (q) => stage.querySelector(q),
  kt = [...stage.querySelectorAll('.kt')],
  title = $('.what h2'),
  text = $('.what p'),
  keysOf = $('.keysOf'),
  shelfEq = $('input'),
  money = formatNumber;
let tug = null,
  clocks = [],
  last = 0;
const muchLater = (ms, act) => clocks.push(setTimeout(act, ms));
function showCards(cards) {
  cards.forEach((c, i) => {
    const v = kt[i].querySelector('.v');
    v.querySelector('b').textContent = RANK_OF[c >> 2];
    v.querySelector('i').textContent = HUE_OF[c & 3] + '\uFE0E';
    v.classList.toggle('red', (c & 3) === 1 || (c & 3) === 2);
    kt[i].setAttribute('aria-label', RANK_OF[c >> 2] + HUE_OF[c & 3]);
  });
}
function gone() {
  for (const k of kt) {
    k.classList.remove('open');
    k.classList.add('gone');
  }
}
function mode(m) {
  $('.putOn').hidden = $('.secured').hidden = m !== 'setBet';
  $('.over').hidden = m !== 'over';
  keysOf.hidden = m === 'setBet' || m === 'over';
  keysOf.classList.toggle('outlets', m !== 'tug');
}
function betAmount(b) {
  const w = tug.blind / 2;
  b = b >= tug.max ? tug.max : Math.min(tug.max, Math.max(tug.min, Math.round(b / w) * w));
  shelfEq.value = b;
  $('output').textContent = b === tug.max ? t('allInAmount', { amount: money(b) }) : money(b);
  if (b !== last) {
    last = b;
    api.haptics('tick');
  }
  return b;
}
function act(what, value) {
  if (!tug) return;
  api.sendToTv({ type: 'actionFor', what, betAmount: value });
  tug = null;
  mode('waitFor');
  title.textContent = t('othersTurn');
  text.textContent = '';
  api.haptics('strong');
  if (what === 'foldHand') gone();
}
$('.nope').onclick = () => act('foldHand');
$('.withOthers').onclick = () => act('callBet');
$('.upright').onclick = () => {
  if (!tug) return;
  shelfEq.min = tug.min;
  shelfEq.max = tug.max;
  shelfEq.step = 1;
  mode('setBet');
  betAmount(tug.min);
};
$('.startAt').onclick = () => mode('tug');
$('.setBet').onclick = () => act('raiseBet', last);
$('.again').onclick = () => {
  api.sendToTv({ type: 'again' });
  mode('waitFor');
  title.textContent = t('newRound');
  text.textContent = '';
};
shelfEq.oninput = () => betAmount(+shelfEq.value);
for (const b of stage.querySelectorAll('.resample button'))
  b.onclick = () =>
    tug && betAmount(b.dataset.t === 'everything' ? tug.max : tug.upright + (tug.pot + tug.callBet) * +b.dataset.t);
mode('waitFor');

export default {
  onMessage(m) {
    if (m.type === 'haptics') return api.haptics(m.effect);
    if (m.type === 'isNew') {
      tug = null;
      mode('waitFor');
      gone();
      title.textContent = t('newHand');
      text.textContent = '';
    }
    if (m.type === 'cards') {
      clocks.forEach(clearTimeout);
      clocks = [];
      for (const k of kt) {
        k.style.transition = 'none';
        k.classList.add('missing', 'gone');
        k.classList.remove('open');
      }
      void stage.offsetWidth;
      showCards(m.cards);
      kt.forEach((k, i) => {
        k.style.transition = '';
        muchLater(250 + i * 220, () => {
          k.classList.remove('missing', 'gone');
          api.haptics('jolt', 0.8);
        });
        muchLater(850 + i * 160, () => k.classList.add('open'));
      });
      muchLater(1200, () => {
        if (title.textContent === t('newHand')) {
          title.textContent = m.text;
        }
      });
    }
    if (m.type === 'plank') {
      title.textContent = m.text;
      text.textContent = '';
    }
    if (m.type === 'tug') {
      tug = m;
      title.textContent = m.text;
      text.textContent = t('yourTurn', { pot: money(m.pot), chips: money(m.chips) });
      $('.withOthers').innerHTML = m.callBet
        ? `${m.callBet >= m.chips ? t('buttons.allIn') : t('buttons.call')}<small>${money(m.callBet)}</small>`
        : t('buttons.check');
      $('.upright').hidden = !m.mayRaise;
      mode('tug');
    }
    if (m.type === 'waitFor') {
      tug = null;
      mode('waitFor');
      title.textContent = m.text;
      text.textContent = '';
      if (m.out) gone();
    }
    if (m.type === 'over') {
      tug = null;
      mode(m.guest ? 'waitFor' : 'over');
      title.textContent = m.victory ? t('beatAll') : t('noChips');
      text.textContent = '';
      gone();
    }
  },
  dispose() {
    clocks.forEach(clearTimeout);
    stage.innerHTML = '';
  },
  _debug: {
    get tug() {
      return tug;
    },
    act,
  },
};
