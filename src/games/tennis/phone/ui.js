// Styles and static elements.
import { t } from '@console/i18n';
import { stage } from '@console/game';
import { Sounds } from './sounds.js';
import { BALL } from '../shared/ball.js';

stage.innerHTML = `<style>
    #panel .buttons { display: flex; gap: 10px; } #panel .buttons button { flex: 1 1 auto; padding: 0 8px; font-size: 16px; white-space: nowrap; }
    #panel .centre { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 12px; border-radius: 34px; padding: 20px; transition: background .25s; } #panel .centre.swingOf { background: #ffffff1f; transition: none; } #panel .centre.hit { background: #ff7a1a; color: #0c2a54; transition: none; } #panel .centre.perfect, #panel .centre.smashHit, #panel .centre.good { background: #6fe3a1; } #panel .centre.poor, #panel .centre.frameHit { background: #d8344a; color: #fff; }
    #panel .centre.aim { background: var(--orange); color: var(--navy); } #panel .centre.aim:active { background: #ff8f3d; }
    #panel h2 { margin: 0; font: italic 900 46px/1.05 var(--sport); } #panel p { margin: 0; font-size: 18px; max-width: 19em; min-height: 2.7em; }
    #panel .points { display: flex; gap: 14px; } #panel .points i { width: 30px; height: 30px; border-radius: 50%; border: 3px solid #fff; } #panel .points i.isOn { background: #d2ea26; }
    #panel .menu { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; text-align: center; } #panel .menu[hidden] { display: none; } #panel .menu h1 { margin: 4px 0 0; font: italic 900 min(56px, 7.4vh)/1 var(--sport); white-space: nowrap; } #panel .menu h1.lang { font-size: min(38px, 5.4vh); }
    #panel .serve { display: flex; align-items: center; justify-content: center; gap: 4px; } #panel .serve > b { flex: none; padding: 0 6px 26px; font: italic 900 21px/1 var(--sport); } #panel .head { position: relative; flex: 0 1 124px; min-width: 0; touch-action: none; } #panel .head[hidden] { display: none; } #panel .head i { position: relative; z-index: 1; display: block; width: min(100%, 13vh); max-width: 112px; aspect-ratio: 1; margin: 0 auto 7px; box-sizing: border-box; border-radius: 50%; border: 4px solid #fff; background: #2a6fe8 center/cover; } #panel .head.red i { background-color: #c22a44; } #panel .head span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; font-weight: 650; }
    #panel .head svg { position: absolute; z-index: 2; right: max(0px, 50% - 58px); top: 0; width: 34px; height: 34px; border-radius: 50%; background: #fff; color: var(--navy); } #panel .head.fixed svg { display: none; } #panel .head:not(.fixed):active i { filter: brightness(1.15); } #panel .head.dragging { z-index: 4; } #panel .head.dragging svg { opacity: 0; } #panel .head.target i { box-shadow: 0 0 0 5px #ffd84a; }
    #panel .plant { display: flex; flex-direction: column; gap: 10px; } #panel .plant div { display: flex; gap: 4px; padding: 4px; border-radius: 28px; background: #ffffff1f; } #panel .plant div[hidden] { display: none; } #panel .plant button { flex: 1; height: min(50px, 6.4vh); border-radius: 25px; font-size: 18px; font-weight: 650; } #panel .plant .isOn { background: #fff; color: var(--navy); }
    #panel .start { position: relative; flex: none; display: flex; align-items: center; justify-content: center; gap: 16px; height: min(96px, 12vh); border-radius: 40px; background: var(--orange); color: var(--navy); font: italic 900 44px/1 var(--sport); touch-action: none; } #panel .start:active { background: #ff8f3d; } #panel .tossBall { flex: none; width: 58px; height: 58px; z-index: 5; will-change: transform; } #panel .tossBall svg { display: block; width: 100%; height: 100%; }
    #panel .question { flex: 1; display: grid; grid-template-rows: auto 1fr 1fr; gap: 14px; } #panel .question[hidden] { display: none; } #panel .question h2 { font-size: 36px; text-align: center; padding: 12px 0; } #panel .question button { border-radius: 34px; background: #ffffff1f; font: italic 900 40px/1 var(--sport); }</style>
    <div class="menu" hidden><h1>${t('title')}</h1><div class="serve"></div><div class="plant"></div><button class="start"><div class="tossBall">${BALL}</div><span>${t('menu.play')}</span></button></div>
    <div class="buttons"><button class="minor isNew">${t('menu.calibrate')}</button><button class="minor hand"></button><button class="minor soundTarget" hidden></button><button class="minor inlet" hidden>${t('menu.warmUp')}</button></div>
    <div class="question" hidden><h2>${t('hand.question')}</h2><button class="leftSide">${t('hand.left')}</button><button class="rightSide">${t('hand.right')}</button></div>
    <div class="centre" hidden><h2 class="announce">${t('title')}</h2><div class="points"></div><p class="text"></p></div><button class="minor seat" hidden>${t('calibration.seated')}</button>`;
export const $ = (q) => stage.querySelector(q),
  title = $('.announce'),
  text = $('.text'),
  center = $('.centre'),
  sounds = new Sounds();
