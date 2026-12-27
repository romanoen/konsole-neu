// Who plays: the two teams, their figures and names.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { Athlete, movable } from './graphics.js';
import { looks } from './figures/types.js';
import { $ } from './ui.js';
import { game, menu, setup } from './state.js';

/* ---------- Figures ----------
   Two teams: NEAR stands in front (camera behind it), FAR on the other side. Every spot belongs to a human (`player` is their
   id, 'self' is the host) or to the computer (null). `me` and `foe` are always the two who are at the ball right now. */
export const PLAYER_Z = 2.8,
  Z_ME = 11.6,
  Z_FOE = -11.6;
export const NEAR_TEAM = [],
  FAR_TEAM = [];
export let everyone = [],
  self;
export const roster = () => api.players?.() ?? [{ id: 'self', name: t('you'), tint: '#41c8ff' }],
  who = (id) => roster().find((q) => q.id === id);
export const human = (p) => !!p?.player && (p.player === 'self' || (!!who(p.player) && !who(p.player).gone));
export function removeFigure(p) {
  p.fine?.mediumHit.dispose();
  p.fine?.dispose();
  for (const m of [p.g, p.mesh, p.ink, p.mirror, p.shadow, p.strings, p.smear?.mesh])
    if (m) {
      m.removeFromParent();
      m.geometry?.dispose();
      m.material?.map?.dispose();
      m.material?.pressure?.dispose();
      m.material?.dispose();
    }
  p.nameTag.remove();
}

// near and distant: [id or null, ...]. Only those who changed are rebuilt.
export function setLineup({ near: near, distant }) {
  for (const [team, plan, front] of [
    [NEAR_TEAM, near, true],
    [FAR_TEAM, distant, false],
  ]) {
    while (team.length > plan.length) removeFigure(team.pop());
    plan.forEach((id, i) => {
      const o = looks(front, i, id && who(id), game.rivals, setup.cast[(front ? 'n' : 'f') + i]),
        blueprint = JSON.stringify(o);
      let p = team[i];
      if (p?.blueprint !== blueprint) {
        const alt = p?.g.position.clone();
        if (p) removeFigure(p);
        p = team[i] = new Athlete(movable, o);
        p.blueprint = blueprint;
        p.near = front;
        p.nickname = o.name;
        p.g.position.copy(
          alt || new THREE.Vector3((i ? 1 : -1) * (plan.length > 1 ? 2.2 : 0), 0, front ? Z_ME : Z_FOE),
        );
        p.nameTag = document.createElement('div');
        p.nameTag.className = 'nameTag';
        $('tennis').append(p.nameTag);
      }
      if (p.second) release(p);
      p.player = id;
      p.homeX = plan.length > 1 ? (i ? 1 : -1) : 0;
      updateNameTag(p);
    });
  }
  everyone = [...NEAR_TEAM, ...FAR_TEAM];
  game.me = NEAR_TEAM[0];
  game.foe = FAR_TEAM[0];
  self = everyone.find((p) => p.player === 'self');
}
export function updateNameTag(p) {
  const w = p.player && who(p.player);
  p.name = w ? w.name : t('computer');
  p.nameTag.textContent = w ? w.name : p.nickname;
  p.nameTag.classList.toggle('cpu', !w);
  p.nameTag.style.setProperty('--f', w?.tint || '#5b6b8c');
  for (const [q, team] of [
    ['leftSide', NEAR_TEAM],
    ['rightSide', FAR_TEAM],
  ]) {
    const e = document.querySelector('#tennis .' + q);
    e.textContent = teamName(team);
    e.style.setProperty('--f', who(team.find((x) => x.player)?.player)?.tint || '#fff');
  }
}
/* ---------- Doubles ----------
   Whoever has no teammate plays both figures of the team: `second` marks the additional one, it has the same `player`. One
   figure stands at the net (`front`), the other one covers the whole baseline. Two computers stand like that as well. Two
   friends in one team stand side by side instead, otherwise hardly any ball would come to the one at the net. */
export const FRONT_Z = 4.2;
function release(p) {
  for (const k of ['charge', 'ignited']) delete p[k];
  Object.assign(p, { second: false, player: null, charge: 0 });
}
export function shareFigures() {
  for (const team of [NEAR_TEAM, FAR_TEAM]) {
    for (const p of team) if (p.second) release(p);
    const owners = team.filter((p) => p.player);
    team.formation = team.length === 2 && owners.length < 2;
    if (team.formation && owners.length) {
      const [main] = owners,
        p = team.find((q) => q !== main);
      Object.assign(p, { second: true, player: main.player });
      // One player, one power charge
      for (const k of ['charge', 'ignited'])
        Object.defineProperty(p, k, { configurable: true, get: () => main[k], set: (v) => (main[k] = v) });
    }
    team.forEach((p, i) => {
      p.front = team.formation && i === 1;
      updateNameTag(p);
    });
  }
}
export const atNet = (team) => (team.formation && team.find((p) => p.front)) || null,
  atBaseline = (team) => (team.formation && team.find((p) => !p.front)) || null;
// Who takes the ball? Everybody covers their side, in the middle the closer one. In formation that is the one at
// the baseline, unless the one at the net gets it first (net-play.js).
export const whoTakes = (team, x) =>
  team.length < 2
    ? team[0]
    : team.formation
      ? atBaseline(team)
      : Math.abs(x) > 0.5
        ? team.find((p) => Math.sign(x) === p.homeX)
        : [...team].sort((a, b) => Math.abs(a.g.position.x - x) - Math.abs(b.g.position.x - x))[0];
export const receiver = (q) => (q.dir > 0 ? game.me : game.foe),
  humans = () => everyone.filter((p) => p.player && !p.second),
  duel = () => FAR_TEAM.some((p) => p.player); // duel: humans on both sides
export const splitScreen = () => !menu.open && duel(); // against each other: every team sees the court from behind its figures
export const teamName = (team) => {
  const m = team.filter((p) => p.player && !p.second).map((p) => p.name);
  return m.length ? m.join(' & ') : '';
};
