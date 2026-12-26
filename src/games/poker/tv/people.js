// The three computer players.
import { t } from '@console/i18n';
import { api, stage } from '@console/game';

export const { PI, sin, cos, min, max, hypot, exp, random } = Math;
export const INK = 0x0c2a54;
export const SELF = 0;
// Friends take over the seats of the computer opponents. When somebody leaves, the computer goes on playing that seat.
export const STAFF = [
  { name: t('you') },
  {
    name: 'Lotte',
    courage: 0.3,
    relaxed: 0.8,
    skinTone: '#f2b98f',
    hairColor: '#c2452d',
    shirtOf: '#2fae94',
    hairstyle: 'braid',
  },
  {
    name: 'Kurt',
    courage: 0.85,
    relaxed: 0.45,
    skinTone: '#e9a77c',
    hairColor: '#d8dde6',
    shirtOf: '#7a4fd0',
    hairstyle: 'beard',
  },
  {
    name: 'Mina',
    courage: 0.55,
    relaxed: 0.35,
    skinTone: '#a9694a',
    hairColor: '#251a2e',
    shirtOf: '#ffb02e',
    hairstyle: 'bun',
  },
];
export const PEOPLE = STAFF.map((l) => ({ ...l })),
  seat = []; // seat[i]: id of the player or undefined
export function putDown() {
  const guests = (api.players?.() ?? []).filter((s) => s.id !== 'self' && !s.gone);
  seat.length = 0;
  seat[0] = 'self';
  STAFF.forEach((l, i) => {
    const g = i ? guests[i - 1] : null;
    PEOPLE[i] = g ? { ...l, name: g.name, config: g.config, tint: g.tint } : { ...l };
    if (g) seat[i] = g.id;
  });
}
putDown();
export const alone = () => seat.filter(Boolean).length === 1;
// seats clockwise: you in front, then left, back, right
export const PLACE = [
    { x: 0, z: 2.55, w: 0 },
    { x: -4.35, z: 0.05, w: -PI / 2 },
    { x: 0, z: -2.3, w: PI },
    { x: 4.35, z: 0.05, w: PI / 2 },
  ],
  BLIND_BET = [
    [0, 1.35],
    [-2.95, 0.55],
    [1.5, -1.45],
    [2.95, 0.55],
  ],
  POT = [-0.55, -1.12];

stage.innerHTML = `<style>
  #poker { position: absolute; inset: 0; color: #fff; font-family: var(--sport); } #poker canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  #poker .slot { position: absolute; transform: translate(-50%, -50%); min-width: 13vw; padding: .5vw 1.5vw .6vw; border-radius: 1.3vw; background: #0c2a54e6; text-align: center; white-space: nowrap; font: 800 1.9vw/1.15 var(--sport); box-shadow: 0 0 0 .18vw #ffffff2e; transition: box-shadow .2s, opacity .3s; } #poker .slot b { display: block; font: 800 2.5vw/1.1 var(--sport); color: #ffd84a; font-variant-numeric: tabular-nums; }
  #poker .slot.onTurn { box-shadow: 0 0 0 .4vw #ff7a1a, 0 0 2.4vw #ff7a1a; } #poker .slot.folded { opacity: .5; } #poker .slot.gone { opacity: .28; } #poker .slot.victory { box-shadow: 0 0 0 .4vw #6fe3a1, 0 0 2.6vw #6fe3a1; }
  #poker .speech { position: absolute; transform: translate(-50%, -100%) scale(.5); opacity: 0; padding: .5vw 1.5vw .6vw; border-radius: 1.4vw; background: #fff; color: #0c2a54; font: 800 2.2vw/1.15 var(--sport); white-space: nowrap; transition: transform .18s cubic-bezier(.2, 1.8, .4, 1), opacity .15s; } #poker .speech.isOn { transform: translate(-50%, -100%); opacity: 1; }
  #poker .num { position: absolute; transform: translate(-50%, 0); font: 800 1.9vw/1 var(--sport); padding: .25vw .9vw .35vw; border-radius: 1vw; background: #0009; font-variant-numeric: tabular-nums; opacity: 0; transition: opacity .2s; } #poker .num.isOn { opacity: 1; } #poker .pot { font-size: 2.3vw; color: #ffd84a; transform: translate(-50%, -60%); }
  #poker .shoutOut { position: absolute; left: 0; right: 0; top: 13%; text-align: center; font: italic 900 6.4vw/1 var(--sport); color: #ffd84a; -webkit-text-stroke: 1.2vw #0c2a54; paint-order: stroke fill; opacity: 0; } #poker .shoutOut small { display: block; margin-top: .6vw; font-size: .52em; color: #fff; -webkit-text-stroke-width: .8vw; }
  #poker .info { position: absolute; right: 3vw; top: 4vh; font: 700 1.9vw/1.3 var(--sport); text-align: right; }</style>
  <div id="poker"><canvas></canvas>${PEOPLE.map((l) => `<div class="slot"><span>${l.name}</span><b></b></div>`).join('')}${PEOPLE.map(() => '<div class="num"></div>').join('')}<div class="num pot"></div>${PEOPLE.map(() => '<div class="speech"></div>').join('')}<div class="shoutOut"></div><div class="info"></div></div>`;
const $$ = (q) => [...stage.querySelectorAll('#poker ' + q)];
export const $badge = $$('.slot');
export const $bet = $$('.num:not(.pot)');
export const $topf = $$('.pot')[0];
export const $speech = $$('.speech');
export const $shout = $$('.shoutOut')[0];
export const $info = $$('.info')[0];
