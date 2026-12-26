// What several parts read and change.
import GAMES from '@console/games';
import { recall } from './bridge.js';

export const state = {
  wantsDark: false,
  dark: false,
  darkTimer: 0,
  sensorResting: false,
  tvReady: false,
  lineup: GAMES.map((s) => s.id),
  motionNeeded: { isOn: false, rawData: false },
  shownNow: false,
  always: recall('player.cursor') === 'always',
  listening: false,
  draggedAt: -1e9, // when the finger last moved something, see taps.js
};
