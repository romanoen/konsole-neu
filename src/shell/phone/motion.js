// Motion sensor.
import { app, emit } from './bridge.js';
import { state } from './state.js';

const sendDirection = (e) => {
  if (e.alpha === null) return;
  const a = (e.alpha * Math.PI) / 180,
    b = (e.beta * Math.PI) / 180;
  emit({
    topic: 'pointer',
    v: [-Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a), Math.sin(b)],
    t: performance.now(),
  });
};
export async function sensor(on, rawData = false) {
  const isNew = on && (rawData ? 'rawData' : 'pointer');
  if (isNew === state.listening) return;
  state.listening = isNew;
  if (app) return app.postMessage({ topic: 'sensor', isOn: on, rawData });
  if (!on) return removeEventListener('deviceorientation', sendDirection);
  try {
    await window.DeviceOrientationEvent?.requestPermission?.();
  } catch {}
  if (state.listening) addEventListener('deviceorientation', sendDirection);
}
