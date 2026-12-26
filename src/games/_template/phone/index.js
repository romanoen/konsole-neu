// The phone page of the game. Delete this folder if the pointer alone is enough: then the console shows points and hearts itself.
import { api, stage } from '@console/game';
import { t } from '@console/i18n';

stage.innerHTML = `
  <style>
    #panel .remote { flex: 1; display: grid; place-content: center; gap: 24px; text-align: center; }
    #panel .remote output { font: italic 900 52px/1 var(--sport); }
    #panel .remote button { min-height: 68px; padding: 0 40px; border-radius: 22px; background: #ff7a1a; color: #0c2a54; font: italic 900 27px/1 var(--sport); }
  </style>
  <div class="remote"><output></output><p>${t('aim')}</p><button hidden>${t('again')}</button></div>`;
const $ = (selector) => stage.querySelector(selector);

$('button').onclick = () => {
  api.haptics('strong');
  api.sendToTv({ type: 'again' });
};

export default {
  onMessage(m) {
    if (m.type !== 'score') return;
    $('output').textContent = t('score', { count: m.points });
    $('button').hidden = !m.isOver;
  },
  dispose() {
    stage.innerHTML = '';
  },
};
