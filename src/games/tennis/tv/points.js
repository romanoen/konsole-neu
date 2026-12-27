// What happens when a rally is over.
import { t } from '@console/i18n';
import { api } from '@console/game';
import { board, confetti } from './graphics.js';
import { $ } from './ui.js';
import { cheerFor, mexicanWave, sounds } from './atmosphere.js';
import { FAR_TEAM, NEAR_TEAM, duel, everyone, human, humans, teamName } from './players.js';
import { announceKey, bigScore, card, drawScore, showCall, toPhone } from './hud.js';
import { director, game, menu, remember, setup } from './state.js';
import { sense } from './swing.js';

const PAUSE = 6400; // ms between two games
export function endPoint(iWin, text, sub = '') {
  const asDuel = duel(),
    winner = iWin ? NEAR_TEAM : FAR_TEAM,
    whose = teamName(winner) || (winner.length > 1 ? t('computer') : winner[0].nickname),
    bad = iWin || asDuel ? '' : 'bad';
  for (const p of everyone) p.nameTag.classList.remove('onTurn');
  if (game.warm >= game.warmUpHits && game.rally > 1) api.highscore?.(game.rally);
  game.state = 'pause';
  if (director.focus !== 'everything' || game.warm < game.warmUpHits) {
    showCall(text, 700, sub, bad);
    game.next = performance.now() + 650;
    return;
  }
  const { gameOf: over, match: out } = game.score.point(iWin ? 0 : 1);
  for (const p of everyone)
    p.mood = {
      kind: p.near === iWin ? 'cheering' : 'frustration',
      T: game.T,
      large: over,
      duration: out ? 9 : over ? 2.6 : 1.5,
    };
  for (const p of humans()) if (!out) sense(p, p.near === iWin ? (over ? 'cheering' : 'point') : 'muffled', 1, 260);
  remember(); // also if the app is closed in the middle of the match
  drawScore();
  board(text.toUpperCase(), true);
  clearTimeout(endPoint.t);
  if (!out) endPoint.t = setTimeout(drawScore, over ? 2600 : 1000);
  if (over) confetti(winner[0].g.position.x, winner[0].g.position.z);
  cheerFor(iWin, over ? 1.9 : game.rally > 5 ? 1.5 : 1.15);
  game.cheer = Math.max(game.cheer, out ? 0.7 : over ? 0.4 : 0.1);
  if ((over && !out) || game.rally > 9) setTimeout(mexicanWave, 500);
  if (iWin || asDuel) sounds.cheer(out || over ? 2 : game.rally > 3 || game.shot?.power > 0.7 ? 1 : 0);
  else sounds.sad();
  if (iWin || asDuel) {
    game.slow = 0.25;
    game.replay = performance.now() + 320;
  } // slow motion to enjoy
  if (over) {
    const what = out && setup.matchLength > 1 ? 'match' : 'game';
    game.outcome =
      humans().length > 1
        ? t('score.wins', { name: whose, count: Math.max(1, winner.filter((p) => p.player && !p.second).length) })
        : iWin
          ? t(`score.${what}Won`)
          : t(`score.${what}Lost`);
    $('call').classList.remove('on');
    game.isOver = out;
    game.celebration = out && !asDuel ? { p: winner.find((p) => p.player) || winner[0], T: performance.now() } : null;
    if (out)
      for (const p of humans())
        if (human(p)) {
          const g = p.near === iWin;
          if (p.player === 'self') api.haptics(g ? 'victory' : 'nope');
          else toPhone({ type: 'outcome', victory: g }, p);
        }
  } else showCall(asDuel ? t('score.pointFor', { name: whose }) : text, 900, asDuel ? '' : sub, bad);
  // First you see how the point is won, then the score appears
  bigScore(
    out ? '' : over ? 'games-' + game.score.gamesWon.join('-') : announceKey(game.score),
    over ? game.outcome : '',
    400,
    over ? 2100 : 1500,
  );
  game.next = performance.now() + (out ? 5200 : over ? PAUSE : 2300);
  game.won = iWin || asDuel;
  // Between two games: cheer first, then the score with music and a flight back to the baseline
  game.gameBreak = null;
  if (over && !out) {
    const T = performance.now();
    game.gameBreak = { from: T + 900, until: T + PAUSE - 1300 };
    card(`${game.gamesWon[0]} : ${game.gamesWon[1]}`, PAUSE - 3300, 2300);
    clearTimeout(endPoint.f);
    endPoint.f = setTimeout(() => {
      if (game.state === 'pause' && !menu.open) game.flight = performance.now();
    }, PAUSE - 2700);
  }
}
