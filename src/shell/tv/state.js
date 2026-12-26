// What several parts read and change.
import { quiet } from './bridge.js';

export const state = {
  idle: false,
  wasSelf: false,
  peek: 0,
  peeking: false,
  stillFor: 0,
  wasOpen: false,
  switchOn: quiet ? 9 : 0,
  awake: false,
  landed: true,
  expectAim: false,
  axes: null,
  latest: [],
  automatic: false,
  pointing: false,
  startCard: null,
  magnetOffUntil: 0,
  gameId: null,
  activeGame: null,
  done: 0,
  seamless: false,
  countingDown: 0,
};
