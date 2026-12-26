// The last swings stay on this phone as raw data, so the detection can be checked against real arms.
import { racket } from './index.js';

// The last swings stay on this phone as raw data, so the detection can be checked against real arms.
export let pending = null;
let slotNo = Number(localStorage.getItem('tennis.swingNumber')) || 0;
localStorage.removeItem('tennis.swings');
export function remember(shape) {
  const here = (pending = { shape, verdict: null }),
    startAt = racket.last - 700;
  setTimeout(() => {
    const count = (x, k) => Math.round(x * k) / k,
      values = racket.log
        .filter((e) => e.t >= startAt)
        .map((e) => [
          Math.round(e.t - startAt),
          ...e.w.map((x) => count(x, 100)),
          count(e.a ?? 0, 10),
          ...e.h.map((x) => count(x, 1000)),
        ]);
    // Every swing has its own slot, otherwise the phone would rewrite all of them each time
    try {
      slotNo = (slotNo + 1) % 40;
      localStorage.setItem(
        'tennis.swing.' + slotNo,
        JSON.stringify({ time: Date.now(), yaw: Math.round(racket.yaw), ...here, valuesOf: values }),
      );
      localStorage.setItem('tennis.swingNumber', slotNo);
    } catch {}
  }, 550);
}
