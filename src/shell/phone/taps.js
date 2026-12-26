// Buttons: a tap only counts if the finger was not just swiping.
import { state } from './state.js';

export let touchedAt = 0;
addEventListener(
  'touchstart',
  () => {
    touchedAt = performance.now();
  },
  { passive: true },
);
export const onTap = (act) => () => {
  if (performance.now() - state.draggedAt > 300) act();
};
// For buttons in a game: if the thumb rests on the button while swinging it does not count
export const onShortTap = (act) =>
  onTap(() => {
    if (performance.now() - touchedAt < 600) act();
  });
