/* global buehne */
buehne.innerHTML = `<style>#spuk{position:absolute;inset:0;background:#000;overflow:hidden;font-family:"Hoefler Text",Baskerville,Georgia,serif;color:#dfe3e6}
#spuk *{box-sizing:border-box}
#spuk h1,#spuk h2,#spuk p{font-family:inherit;font-style:normal;letter-spacing:normal}
#spuk-hin.wartet{animation:spuk-atem 1.8s ease-in-out infinite alternate}@keyframes spuk-atem{from{opacity:.35}to{opacity:1}}
#spuk-warnung{font-size:2.2vh!important;opacity:.8}
#spuk-bild{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:none}
.spuk-lage{position:absolute;inset:0;pointer-events:none;transition:opacity 1.2s}
#spuk-lobby{padding:7vh 6vw;display:flex;justify-content:space-between;background:linear-gradient(90deg,rgba(2,3,5,.82),rgba(2,3,5,.18) 58%,rgba(2,3,5,.72))}
#spuk-lobby h1{font-weight:400;font-size:17vh;letter-spacing:.1em!important;line-height:1;margin:0 0 2vh}
#spuk-lobby p{font-size:2.9vh;line-height:1.45;margin:0 0 1.4vh;max-width:25em;color:#b3bac0;text-wrap:pretty}
#spuk-geister{margin-top:4vh;font-size:3.4vh;line-height:1.6}

#spuk-halten{height:3px;background:#dfe3e6;width:0;margin-top:3vh;max-width:30vw}
#spuk-satz{position:absolute;left:0;right:0;bottom:6vh;text-align:center;font-size:3.1vh;font-style:italic;text-shadow:0 0 14px #000,0 0 4px #000;transition:opacity .5s;opacity:0}
#spuk-puls{position:absolute;top:3.2vh;left:0;right:0;display:flex;justify-content:center;gap:5vw}#spuk-puls div{font-size:2.6vh;color:#aab1b7;text-align:center;text-shadow:0 0 8px #000}#spuk-puls canvas{display:block;width:17vh;height:5vh}
#spuk-ende{display:flex;flex-direction:column;justify-content:center;padding:0 12vw;background:#000;opacity:0}#spuk-ende h2{font-weight:400;font-size:9vh;margin:0 0 3vh;line-height:1.1}#spuk-ende p{font-size:3.2vh;line-height:1.55;margin:0;color:#b3bac0}
#spuk-schwarz{background:#000;opacity:0;transition:none}#spuk-mess{position:absolute;right:10px;top:8px;font:12px ui-monospace,Menlo,monospace;color:#8fa;display:none;white-space:pre;text-align:right}
</style><div id="spuk"><canvas id="spuk-bild"></canvas>
<div id="spuk-puls" class="spuk-lage" style="bottom:auto"></div><div id="spuk-satz"></div>
<div id="spuk-lobby" class="spuk-lage"><div><h1>Spuk</h1><p>Diese Villa gehört euch. Seit hundert Jahren.<br>Gleich kommt jemand, der sie ausrauben will.</p><div id="spuk-geister"></div><p id="spuk-hin" class="wartet" style="margin-top:3vh">Das Haus erwacht …</p><p id="spuk-warnung">Mit Gewitterblitzen und lauten Schreckmomenten.</p><div id="spuk-halten"></div></div></div>
<div id="spuk-schwarz" class="spuk-lage"></div><div id="spuk-ende" class="spuk-lage"><h2></h2><p></p></div><div id="spuk-mess"></div></div>`;
