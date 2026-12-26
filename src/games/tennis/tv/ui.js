// Tennis on the TV: styles and static elements.
// `stage` and `api` are provided by the console, see docs/creating-a-game.md.
import { t } from '@console/i18n';
import { stage } from '@console/game';
stage.innerHTML = `<style>
#tennis { position: absolute; inset: 0; background: #0a1030; color: #16324f; font: 16px/1.4 -apple-system, system-ui, sans-serif; --navy: #0c2a54; --blue: #1f6fdc; --mist: #e8f1f7; } #tennis canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; } #tennis [hidden] { display: none !important; }
#tennis #tag, #tennis #score { position: fixed; top: 3.6vh; font: italic 800 clamp(17px, 2.35vw, 44px)/1 var(--sport); color: #fff; white-space: nowrap; }
#tennis #tag { left: 2.4vw; display: flex; align-items: center; }
#tennis #tag svg { width: 2.7em; height: 2.7em; margin-right: -1.1em; position: relative; z-index: 1; filter: drop-shadow(0 2px 0 rgba(8,30,60,.5)); }
#tennis #tag span { background: var(--navy); padding: .55em 1.2em .55em 1.6em; clip-path: polygon(0 0, 100% 0, calc(100% - .55em) 100%, 0 100%); }
#tennis #score { right: 0; display: grid; grid-template-columns: auto auto auto; }
#tennis #score b { font-weight: 700; padding: .58em 1.1em; background: var(--blue); clip-path: polygon(.5em 0, 100% 0, calc(100% - .5em) 100%, 0 100%); margin-right: -.5em; }
#tennis #score i { background: var(--navy); color: #ffd84a; padding: .38em 1.05em; font-size: 1.28em; font-variant-numeric: tabular-nums; clip-path: polygon(.4em 0, 100% 0, calc(100% - .4em) 100%, 0 100%); }
#tennis #score b:nth-of-type(2) { background: #d8344a; clip-path: polygon(.5em 0, 100% 0, 100% 100%, 0 100%); margin: 0 0 0 -.5em; padding-right: 1.6em; }
#tennis #score b::before { content: ''; display: inline-block; width: 0; height: .62em; margin-right: 0; border-radius: 50%; background: #d2ea26; vertical-align: -.02em; transition: width .2s, margin .2s; } #tennis #score b.serve::before { width: .62em; margin-right: .45em; }
#tennis #score em { grid-column: 1 / -1; justify-self: center; background: var(--navy); font-size: .82em; padding: .4em 1.4em .45em; clip-path: polygon(0 0, 100% 0, calc(100% - .5em) 100%, .5em 100%); }
#tennis #score em:empty { display: none; }
#tennis #strength { position: fixed; left: 0; top: 0; display: flex; flex-direction: column; align-items: center; } #tennis #strength span { display: block; width: 5vw; height: .8vw; border-radius: 1vw; background: #0c2a54; border: .18vw solid #fff; box-sizing: content-box; overflow: hidden; } #tennis #strength[hidden] { display: none; }
#tennis #strength i { display: block; height: 100%; border-radius: 1vw; background: #35e07a; transform-origin: 0 50%; } #tennis #strength.isEmpty i { background: #ff5a2e; }
#tennis #combo { font: italic 900 2.8vw/1 var(--sport); color: #ffd21f; -webkit-text-stroke: .5vw #0c2a54; paint-order: stroke fill; margin-bottom: .3vw; } #tennis #combo.isNew { animation: comboIn .35s cubic-bezier(.2,1.7,.4,1); } @keyframes comboIn { from { transform: scale(.3); } }
#tennis #call { position: fixed; left: 62%; top: 30%; transform: translate(-50%, 0) rotate(-6deg) scale(.7); text-align: center; font: italic 900 clamp(38px, 6.4vw, 124px)/.98 var(--sport); white-space: nowrap;
    opacity: 0; transition: opacity .25s, transform .25s; pointer-events: none; }
#tennis #call.on { opacity: 1; transform: translate(-50%, 0) rotate(-6deg); transition: transform .16s cubic-bezier(.2,1.9,.4,1); }
#tennis #call.low { left: 70%; top: 34%; }
#tennis #call span { display: block; position: relative; padding: 0 .1em; background: linear-gradient(180deg, #ffe36a 12%, #ffb21f 58%, #ff9414 86%); -webkit-background-clip: text; background-clip: text; color: transparent; }
#tennis #call span::before { content: attr(data-t); position: absolute; inset: 0; z-index: -1; color: var(--navy); -webkit-text-stroke: .17em var(--navy); text-shadow: 0 .05em 0 var(--navy), 0 .09em 0 var(--navy); }
#tennis #call span.b { background-image: linear-gradient(180deg, #a6fbff 10%, #41d6ee 60%, #1fb0d8 90%); }
#tennis #call span.s { font-size: .6em; background-image: linear-gradient(#fff, #fff); margin-top: .1em; }
#tennis #call svg { position: absolute; right: -.85em; top: -.15em; height: 1.15em; transform: rotate(10deg); }
#tennis #call.bad span:not(.s) { background-image: linear-gradient(180deg, #ffb0a0 10%, #ff5a4a 70%); }
#tennis #speed { position: fixed; left: calc(2.4vw + clamp(30px, 4.2vw, 78px)); top: calc(3.6vh + clamp(58px, 7vw, 128px)); color: #fff; font: italic 900 clamp(20px, 2.5vw, 46px)/1 var(--sport);
    -webkit-text-stroke: .14em var(--navy); paint-order: stroke fill; font-variant-numeric: tabular-nums; opacity: 0; transition: opacity .5s; }
#tennis #speed.on { opacity: 1; transition: none; } #tennis #speed.off { color: #b9c7d2; }
#tennis #speed small { font-size: .55em; }
#tennis .panel { position: fixed; background: rgba(255,255,255,.95); border-radius: 18px; }
#tennis #calibration { left: 50%; bottom: 7vh; transform: translateX(-50%); width: min(680px, 92vw); padding: 24px 32px 20px; text-align: center; }
#tennis #calibration h2 { margin: 0 0 4px; font: italic 900 clamp(34px, 4.6vw, 64px)/1 var(--sport); color: var(--navy); }
#tennis #calibration p { margin: 0; font-size: clamp(16px, 1.6vw, 22px); }
#tennis #calDots { display: flex; justify-content: center; gap: 14px; margin: 16px 0; }
#tennis #calDots b { width: 26px; height: 26px; border-radius: 50%; background: var(--mist); border: 3px solid var(--navy); }
#tennis #calDots b.on { background: #d2ea26; }
#tennis #calBar { height: 18px; background: var(--mist); transform: skewX(-20deg); overflow: hidden; margin: 0 12px 12px; }
#tennis #calBar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ffd84a, #ff8a1f); transition: width .25s; }
#tennis #calHint { min-height: 1.5em; font-weight: 650; } #tennis #calHint.nope { color: #b3260c; }
</style><div id="tennis"><canvas id="c"></canvas><div class="haze"></div>
<div id="tag"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#d2ea26" stroke="#0c2a54" stroke-width="3"/><path d="M8 17c12 7 15 24 5 38M56 47C44 40 41 23 51 9" fill="none" stroke="#fbffe8" stroke-width="4" stroke-linecap="round"/><path d="M14 15a25 25 0 0 1 17-8" fill="none" stroke="#f4ffa8" stroke-width="4" stroke-linecap="round"/></svg><span id="tagText">${t('title')}</span></div>
<div id="score"><b>Du</b><i>0 - 0</i><b>${t('opponent')}</b><em></em></div>
<div id="strength" hidden><b id="combo"></b><span><i id="powerBar"></i></span></div>
<div id="call" role="status"></div>
<div id="speed"></div><div id="storage" class="storage" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.6 4-4.8 6.200-6.300 10.600C4 17 7.2 22.3 12 22.300s8.300-4.300 7.300-9.300c-.5-2.500-1.900-3.700-2.600-5.700-.5 1.500-1.200 2.300-2.200 2.800C15 6.800 14.200 3.500 12 1.500z"/></svg><div><b>${t('fireball')}</b><div class="fields"><i></i><i></i><i></i></div></div></div><div id="chargeBox2" class="storage" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.6 4-4.8 6.200-6.300 10.600C4 17 7.2 22.3 12 22.300s8.300-4.300 7.300-9.300c-.5-2.500-1.900-3.700-2.600-5.700-.5 1.500-1.200 2.300-2.200 2.800C15 6.800 14.200 3.500 12 1.500z"/></svg><div><b>${t('fireball')}</b><div class="fields"><i></i><i></i><i></i></div></div></div>

<div id="menu" hidden><div id="menuPanel"><h1 id="menuTitle"></h1><p id="menuText"></p><dl id="menuValues"></dl></div><p id="menuHint"></p><div id="menuBall"></div></div>
<div id="card"><b></b><i></i><b></b></div><div id="large"><div><b></b><small></small></div><i></i><div><b></b><small></small></div></div><div id="prior" hidden><div class="flash"></div><h1 aria-label="${t('title')}">${t('titleLarge')}</h1></div>
<div class="side leftSide"></div><div class="side rightSide"></div>
<div id="calibration" class="panel" hidden>
  <h2 id="calTitle"></h2>
  <p id="calText"></p>
  <div id="calDots" role="status"></div>
  <div id="calBar"><i></i></div>
  <p id="calHint"></p>
</div><div id="guestCal"></div></div>`;
// The calibration is read from the sofa
stage.querySelector('style').textContent +=
  `#tennis #calibration { width: 52vw; padding: 2vw 3vw 1.6vw; border-radius: 2vw; } #tennis #calibration h2 { font-size: 5vw; } #tennis #calibration p { font-size: 1.9vw; line-height: 1.35; } #tennis #calDots { gap: 1.2vw; margin: 1.4vw 0; } #tennis #calDots b { width: 2.2vw; height: 2.2vw; } #tennis #calBar { height: 1.4vw; margin: 0 1vw 1vw; } #tennis #tag, #tennis #score { font-size: 1.9vw; } #tennis #tag svg { display: none; }
#tennis #call { left: 50%; top: auto; bottom: 6vh; padding: .5em 1.1em .55em; border-radius: 2em; background: #0c2a54d9; color: #fff; font: 700 2vw/1.2 -apple-system, system-ui, sans-serif; transform: translate(-50%, 1vh); } #tennis #call.on { transform: translate(-50%, 0); transition: transform .2s ease-out, opacity .12s; } #tennis #call.low, #tennis.splitScreen #call { left: 50%; top: auto; }
#tennis #call span, #tennis #call span.b, #tennis #call span.s, #tennis #call.bad span:not(.s) { display: inline; padding: 0; margin: 0; background: none; color: #fff; font-size: 1em; } #tennis #call span::before { content: none; } #tennis #call span.s { margin-left: .7em; font-weight: 500; color: #bcd3ea; } #tennis #call svg { display: none; } #tennis #speed { font: 700 1.9vw/1 -apple-system, system-ui, sans-serif; -webkit-text-stroke: 0; text-shadow: 0 .06em .3em #0c2a54cc; left: 2.4vw; top: calc(3.6vh + 4.8vw); } #tennis .nameTag { position: fixed; left: 0; top: 0; z-index: 2; padding: .35em .9em .4em; border-radius: 2em; background: var(--navy); color: #fff; font: 800 1.9vw/1 var(--sport); white-space: nowrap; box-shadow: inset 0 0 0 .16em var(--f); will-change: transform; } #tennis .nameTag.onTurn { background: var(--f); color: var(--navy); } #tennis .nameTag.cpu { color: #cdd8f2; }
#tennis #guestCal { position: fixed; z-index: 3; right: 2vw; bottom: 4vh; display: flex; flex-direction: column; gap: 1.2vw; } #tennis #guestCal .learnCard { width: 34vw; padding: 1.3vw 2vw 1.5vw; border-radius: 1.8vw; background: #fffffff2; border: .4vw solid var(--f); color: var(--navy); text-align: center; } #tennis #guestCal h2 { margin: 0; font: italic 900 3vw/1.05 var(--sport); } #tennis #guestCal h3 { display: inline-block; margin: 0 0 .7vw; padding: .3em .9em .35em; border-radius: 2em; background: var(--f); font: 800 1.7vw/1 var(--sport); } #tennis #guestCal p { margin: .5vw 0 0; font-size: 1.6vw; line-height: 1.3; min-height: 2.6em; } #tennis #guestCal .nope { color: #b3260c; font-weight: 650; } #tennis #guestCal .points { display: flex; justify-content: center; gap: 1vw; margin-top: .9vw; } #tennis #guestCal .points b { width: 1.8vw; height: 1.8vw; border-radius: 50%; background: var(--mist); border: .25vw solid var(--navy); } #tennis #guestCal .points b.on { background: #d2ea26; } #tennis #guestCal .bar { height: 1vw; margin: .9vw 1vw 0; background: var(--mist); transform: skewX(-20deg); overflow: hidden; } #tennis #guestCal .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ffd84a, #ff8a1f); }
#tennis.splitScreen #guestCal { right: 25%; transform: translateX(50%); bottom: 12vh; } #tennis.guestLearning #calibration { left: 30%; }
#tennis.inMenu #score, #tennis.inMenu #speed, #tennis.inMenu #call { display: none; } #tennis.inMenu .nameTag { font-size: 2vw; }
#tennis #menu { position: fixed; inset: 0; color: #fff; }
#tennis .side { display: none; position: fixed; z-index: 1; bottom: 3vh; transform: translateX(-50%); padding: .42em 1.3em .46em; background: var(--f); color: var(--navy); font: italic 900 2.5vw/1 var(--sport); white-space: nowrap; clip-path: polygon(.5em 0, 100% 0, calc(100% - .5em) 100%, 0 100%); } #tennis .leftSide { left: 25%; } #tennis .rightSide { left: 75%; }
#tennis.splitScreen .side { display: block; } #tennis.splitScreen::after { content: ""; position: fixed; left: calc(50% - .25vw); top: 0; bottom: 0; width: .5vw; background: var(--navy); }
#tennis.splitScreen #score { left: 50%; right: auto; transform: translateX(-50%); z-index: 1; } #tennis.splitScreen #score b:nth-of-type(2) { padding-right: 1.1em; clip-path: polygon(.5em 0, 100% 0, calc(100% - .5em) 100%, 0 100%); } #tennis.splitScreen #call { z-index: 2; } #tennis.splitScreen #press, #tennis.splitScreen #speed, #tennis.splitScreen #tag { display: none; } #tennis.splitScreen #calibration { z-index: 3; }`;
// Broadcast graphics for the night session: dark glass, calm type, plus the fireball charge
stage.querySelector('style').textContent +=
  `#tennis { --glass: #0a1238d9; } #tennis .haze { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(120% 105% at 50% 46%, #0000 58%, #040823a6 100%); }
#tennis #tag, #tennis #score { top: 4vh; font: 700 1.75vw/1 -apple-system, system-ui, sans-serif; } #tennis #tag span { background: var(--glass); clip-path: none; border-radius: .7em; padding: .7em 1.1em; }
#tennis #score { right: 2.4vw; align-items: stretch; background: var(--glass); border-radius: .8em; overflow: hidden; } #tennis #score b, #tennis #score b:nth-of-type(2), #tennis.splitScreen #score b:nth-of-type(2) { clip-path: none; margin: 0; padding: .8em 1.1em; background: linear-gradient(#2f74ff, #2f74ff) left / .32em 100% no-repeat; } #tennis #score b:nth-of-type(2), #tennis.splitScreen #score b:nth-of-type(2) { background: linear-gradient(#ff3d55, #ff3d55) right / .32em 100% no-repeat; }
#tennis #score i { clip-path: none; background: #ffffff14; color: #fff; font-style: normal; font-weight: 800; font-size: 1.25em; padding: .5em .8em; } #tennis #score em { clip-path: none; background: none; font-style: normal; font-weight: 600; font-size: .78em; color: #ffd75a; padding: .1em 1em .7em; } #tennis #speed { top: 12.5vh; left: 2.4vw; padding: .5em .8em; border-radius: .7em; background: var(--glass); font-size: 2.2vw; }
#tennis .side { left: 2.4vw !important; } #tennis .side.rightSide { left: 52.4vw !important; } #tennis .side, #tennis .side.rightSide { top: 4vh; bottom: auto; transform: none; clip-path: none; border-radius: 1vw; padding: .5em .9em; background: var(--glass); color: #fff; font: 700 1.7vw/1 -apple-system, system-ui, sans-serif; box-shadow: inset .32em 0 0 var(--f); } #tennis .storage { position: fixed; z-index: 1; left: 2.4vw; bottom: 4vh; display: flex; align-items: center; gap: 1vw; padding: 1vw 1.5vw 1vw 1.1vw; border-radius: 1.6vw; background: var(--glass); color: #fff; } #tennis #chargeBox2 { left: 52.4vw; } #tennis .storage svg { width: 3.6vw; height: 3.6vw; fill: #5a6796; transition: fill .3s; }
#tennis .storage b { display: block; font: 750 1.55vw/1 -apple-system, system-ui, sans-serif; } #tennis .storage span { display: block; font: 600 1.2vw/1 -apple-system, system-ui, sans-serif; color: #c4d0f5; } #tennis .fields { display: flex; gap: .45vw; margin: .65vw 0; } #tennis .fields i { width: 3.3vw; height: 1vw; border-radius: .5vw; background: #ffffff2b; } #tennis .fields i.isOn { background: linear-gradient(90deg, #ff8a1f, #ffc83a); }
#tennis .fields i.isNew { animation: fieldIn .5s cubic-bezier(.2,1.8,.4,1); } @keyframes fieldIn { from { transform: scale(1.5, 2.6); background: #fff; } } #tennis .storage.full { background: linear-gradient(100deg, #d8380cf2, #ff9a1ff2); animation: chargeFull .9s ease-in-out infinite alternate; } #tennis .storage.full svg { fill: #fff3b0; } #tennis .storage.full span { color: #fff; } #tennis .storage.full i.isOn { background: #fff3b0; } @keyframes chargeFull { to { transform: scale(1.05); } }
#tennis .storage.isEmpty { animation: chargeEmpty .4s; } @keyframes chargeEmpty { 25% { transform: translateX(-.8vw); } 60% { transform: translateX(.6vw); } } #tennis .storage.start { animation: chargeFired .45s ease-out; } @keyframes chargeFired { from { transform: scale(1.25); background: #ffd24a; } }`;
// Intro and captions
stage.querySelector('style').textContent +=
  `#tennis #prior { position: fixed; inset: 0; z-index: 4; display: grid; place-items: center; pointer-events: none; transition: opacity .4s; } #tennis #prior.gone { opacity: 0; } #tennis #prior::before { content: ""; position: absolute; inset: 0; background: radial-gradient(60% 46% at 50% 50%, #060a24b3, #060a2400); opacity: 0; } #tennis #prior.isOn::before { opacity: 1; transition: opacity .3s; }
#tennis #prior .flash { position: absolute; inset: 0; background: #fff6d8; opacity: 0; } #tennis #prior.isOn .flash { animation: introFlash .55s ease-out; } @keyframes introFlash { from { opacity: .95; } }
#tennis #prior h1 { position: relative; margin: 0; padding: 0 .12em; font: italic 900 23vw/1 var(--sport); letter-spacing: -.01em; color: #fff; opacity: 0; text-shadow: 0 .035em 0 #ff7a1a, 0 .07em .16em #060a24b0; } #tennis #prior.isOn h1 { opacity: 1; animation: introTitle .5s cubic-bezier(.16, 1.2, .3, 1), introPull 2.6s linear; } #tennis #prior.gone h1 { transform: translateY(-9vh) scale(.82); transition: transform .4s cubic-bezier(.5, 0, .8, .4); }
@keyframes introTitle { from { transform: scale(2.7) rotate(-5deg); } } @keyframes introPull { from { letter-spacing: -.03em; } to { letter-spacing: .012em; } }
#tennis #menu { transition: opacity .45s .1s; } #tennis.intro #menu { opacity: 0; transition: none; } #tennis.intro #tag { opacity: 0; } #tennis #tag { transition: opacity .4s; }
#tennis #card { position: fixed; z-index: 2; left: 50%; bottom: 7vh; display: flex; align-items: stretch; border-radius: 1.2vw; overflow: hidden; background: var(--glass); color: #fff; font: 750 2.6vw/1 -apple-system, system-ui, sans-serif; white-space: nowrap; opacity: 0; transform: translate(-50%, 5vh); transition: opacity .3s, transform .45s cubic-bezier(.2, 1.3, .4, 1); } #tennis #card.isOn { opacity: 1; transform: translate(-50%, 0); }
#tennis #card b { min-width: 15vw; padding: 1.5vw 2.2vw; text-align: center; font-weight: inherit; box-shadow: inset .5vw 0 0 var(--l); } #tennis #card b:last-child { box-shadow: inset -.5vw 0 0 var(--r); } #tennis #card i { display: grid; place-items: center; padding: 0 1.8vw; background: #ffffff1c; font: 800 2.6vw/1 -apple-system, system-ui, sans-serif; font-variant-numeric: tabular-nums; }`;
// The score after every point, big in the middle
stage.querySelector('style').textContent +=
  `#tennis #large { position: fixed; z-index: 3; inset: 0 0 8vh; display: flex; align-items: center; justify-content: center; gap: 2.6vw; color: #fff; font: italic 900 21vw/.9 var(--sport); font-variant-numeric: tabular-nums; text-align: center; text-shadow: 0 .03em 0 #0c2a54, 0 .06em .24em #050a24d9; opacity: 0; transform: scale(1.5); transition: opacity .25s, transform .25s ease-in; pointer-events: none; white-space: nowrap; } #tennis #large::before { content: ""; position: absolute; inset: 0; z-index: -1; background: radial-gradient(60% 50% at 50% 50%, #050a2499, #050a2400); }
#tennis #large.isOn { opacity: 1; transform: none; transition: opacity .12s, transform .34s cubic-bezier(.2, 1.35, .4, 1); } #tennis #large div { min-width: 23vw; } #tennis #large b, #tennis #large i { font: inherit; } #tennis #large i { margin-top: -5vw; } #tennis #large small { display: block; margin-top: .6vw; font: 700 3.4vw/1.1 var(--sport); text-shadow: 0 .05em .3em #050a24; } #tennis #large.word { font-size: 12vw; } #tennis #large.word i { margin: 0; }`;
// Menu: text on the left like on the start screen of the console, the figures stand on the right
stage.querySelector('style').textContent +=
  `#tennis.inMenu #tag { opacity: 0; } #tennis.inMenu .nameTag { z-index: 0; } #tennis #menu { z-index: 1; } #tennis:has(#calibration:not([hidden])) #menu { visibility: hidden; } #tennis #menu::before { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, #0b1638f2 14%, #0b1638b8 34%, #0b163800 56%); }
#tennis #menuPanel { position: absolute; left: 5vw; top: 18.5vh; width: 42vw; font-family: var(--sport); transition: transform .5s cubic-bezier(.2, 1.1, .3, 1), opacity .3s; } #tennis.intro #menuPanel { transform: translateX(-6vw); } #tennis #menuPanel.gone { transform: translateX(-50vw); transition: transform .5s .12s cubic-bezier(.6, 0, .9, .5); }
#tennis #menuPanel h1 { margin: 0 0 1.3vw -.2vw; font: italic 900 9vw/.92 var(--sport); white-space: nowrap; } #tennis #menuPanel h1.lang { font-size: 5.6vw; } #tennis #menuText { margin: 0 0 3.2vw; font: 600 2.6vw/1.28 var(--sport); }
#tennis #menuValues { display: grid; grid-template-columns: max-content max-content; gap: 2.6vw 4.5vw; margin: 0; } #tennis #menuValues dt { font: 600 1.9vw/1.2 var(--sport); color: #bccaf0; } #tennis #menuValues dd { width: max-content; margin: .2vw 0 0; font: 800 3.2vw/1.1 var(--sport); transform-origin: left; }
#tennis #menuHint { position: absolute; left: 5vw; bottom: 7vh; margin: 0; font: 700 2.4vw/1.2 var(--sport); color: #ffd84a; } #tennis #menuBall { position: absolute; left: 62%; top: 101%; width: 15vw; height: 15vw; transform: translate3d(-50%, 0, 0); will-change: transform; } #tennis #menuBall svg { display: block; width: 100%; height: 100%; }`;
// The beach is bright: hardly any border, but slightly darker glass under the text
stage.querySelector('style').textContent +=
  `#tennis.beach { --glass: #0b2347e0; } #tennis.beach .haze { background: radial-gradient(130% 115% at 50% 46%, #0000 66%, #3a1c0c52 100%); }`;

export const $ = (id) => stage.querySelector('#' + id);
