// Directly to the host's iPhone, rebuilds itself after an interruption.
import { t } from '@console/i18n';
import { $, code, host, port } from './bridge.js';
import { config, gid } from './character.js';
import { showWait } from './pages.js';
import { closePanel, receive } from './index.js';
import { state } from './state.js';

/* ---------- Connection: directly to the host's iPhone, rebuilds itself after an interruption ---------- */
export let ws = null;
let attempt = 0;
export const emit = (m) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
};
export function connect() {
  if (state.left) return;
  ws = new WebSocket(`ws://${host}:${port}`);
  const w = ws;
  w.onopen = () => {
    attempt = 0;
    emit({ topic: 'hello', code, gid, name: $('name').value.trim() || t('common.guest'), config });
  };
  w.onmessage = (e) => receive(JSON.parse(e.data));
  w.onclose = () => {
    if (w !== ws || state.left) return;
    if (state.joined) {
      closePanel();
      showWait(t('guest.lostTitle'), t('guest.lostText'), false);
    } else showWait(t('guest.failedTitle'), t('guest.failedText'), false);
    setTimeout(connect, Math.min(4000, 500 * ++attempt));
  };
}
