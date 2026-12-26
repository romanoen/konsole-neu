import { t } from '@console/i18n';
import { stage } from '@console/game';
/* global stage */
stage.innerHTML = `<style>#haunted{position:absolute;inset:0;background:#000;overflow:hidden;font-family:"Hoefler Text",Baskerville,Georgia,serif;color:#dfe3e6}
#haunted *{box-sizing:border-box}
#haunted h1,#haunted h2,#haunted p{font-family:inherit;font-style:normal;letter-spacing:normal}
#haunted-hint.waiting{animation:haunted-breath 1.8s ease-in-out infinite alternate}@keyframes haunted-breath{from{opacity:.35}to{opacity:1}}
#haunted-warning{font-size:2.2vh!important;opacity:.8}
#haunted-image{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:none}
.haunted-status{position:absolute;inset:0;pointer-events:none;transition:opacity 1.2s}
#haunted-lobby{padding:7vh 6vw;display:flex;justify-content:space-between;background:linear-gradient(90deg,rgba(2,3,5,.82),rgba(2,3,5,.18) 58%,rgba(2,3,5,.72))}
#haunted-lobby h1{font-weight:400;font-size:17vh;letter-spacing:.1em!important;line-height:1;margin:0 0 2vh}
#haunted-lobby p{font-size:2.9vh;line-height:1.45;margin:0 0 1.4vh;max-width:25em;color:#b3bac0;text-wrap:pretty}
#haunted-ghosts{margin-top:4vh;font-size:3.4vh;line-height:1.6}

#haunted-hold{height:3px;background:#dfe3e6;width:0;margin-top:3vh;max-width:30vw}
#haunted-line{position:absolute;left:0;right:0;bottom:6vh;text-align:center;font-size:3.1vh;font-style:italic;text-shadow:0 0 14px #000,0 0 4px #000;transition:opacity .5s;opacity:0}
#haunted-pulse{position:absolute;top:3.2vh;left:0;right:0;display:flex;justify-content:center;gap:5vw}#haunted-pulse div{font-size:2.6vh;color:#aab1b7;text-align:center;text-shadow:0 0 8px #000}#haunted-pulse canvas{display:block;width:17vh;height:5vh}
#haunted-end{display:flex;flex-direction:column;justify-content:center;padding:0 12vw;background:#000;opacity:0}#haunted-end h2{font-weight:400;font-size:9vh;margin:0 0 3vh;line-height:1.1}#haunted-end p{font-size:3.2vh;line-height:1.55;margin:0;color:#b3bac0}
#haunted-black{background:#000;opacity:0;transition:none}#haunted-meter{position:absolute;right:10px;top:8px;font:12px ui-monospace,Menlo,monospace;color:#8fa;display:none;white-space:pre;text-align:right}
</style><div id="haunted"><canvas id="haunted-image"></canvas>
<div id="haunted-pulse" class="haunted-status" style="bottom:auto"></div><div id="haunted-line"></div>
<div id="haunted-lobby" class="haunted-status"><div><h1>${t('title')}</h1><p>${t('intro1')}<br>${t('intro2')}</p><div id="haunted-ghosts"></div><p id="haunted-hint" class="waiting" style="margin-top:3vh">${t('waking')}</p><p id="haunted-warning">${t('warning')}</p><div id="haunted-hold"></div></div></div>
<div id="haunted-black" class="haunted-status"></div><div id="haunted-end" class="haunted-status"><h2></h2><p></p></div><div id="haunted-meter"></div></div>`;
