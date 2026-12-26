// Spuk auf dem Handy: Es ist die Geisterhand. Zeigen, Handgelenk drehen, ans Ohr halten, der ganze Bildschirm ist die Greiftaste.
// Beim Gastgeber kommt aller Ton aus dem Fernseher, bei Gaesten spielt das eigene Handy mit.
// Im Browser fehlt der Bewegungssensor: Dort schiebt ein Finger die Hand, der andere greift.
import { bytes } from './bytes.js';
const K = Math.PI / 180, klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const laden = (src) => new Promise((gut, schlecht) => { const e = document.createElement('script'); e.src = src; e.onload = gut; e.onerror = schlecht; document.head.append(e); });

(window.HANDYCODE ||= {}).spuk = (feld, api) => {
  const finger = !!api.gast && !api.app;
  feld.innerHTML = `<style>
    #feld .geist { position: relative; flex: 1; min-height: 0; border-radius: 34px; background: #050608; color: #d9dde2; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; font-family: Georgia, "Times New Roman", serif; --c: #9fd8ff; touch-action: none; }
    #feld .glut { position: absolute; inset: 0; background: radial-gradient(circle at var(--x, 50%) var(--y, 60%), var(--c), transparent 46%); opacity: 0; transition: opacity .25s; } #feld .geist.packt .glut { opacity: .34; }
    #feld .rolle { position: relative; padding: 0 26px 34px; text-align: center; transition: opacity 1.2s; pointer-events: none; } #feld .rolle h2 { margin: 0; font: 400 30px/1.15 Georgia, serif; color: var(--c); } #feld .rolle p { margin: .5em auto 0; max-width: 20em; font: 400 18px/1.4 Georgia, serif; color: #b4bbc2; }
    #feld .denk { position: absolute; left: 26px; right: 26px; top: 20%; margin: 0; max-width: none; text-align: center; font: italic 23px/1.4 Georgia, serif; opacity: 0; transition: opacity 1s; pointer-events: none; }
    #feld .sitz p { flex: 1 0 100%; max-width: none; min-height: 0; text-align: center; font: 400 17px/1.3 Georgia, serif; color: #b4bbc2; } #feld .sitz { position: relative; display: flex; flex-wrap: wrap; gap: 8px; padding: 16px 16px 0; margin-bottom: auto; } #feld .sitz button { flex: 1; min-height: 50px; border-radius: 16px; border: 1px solid #4a535c; } #feld .sitz button.an { border-color: var(--c); color: var(--c); }
    #feld .geist.ohr > * { opacity: 0 !important; transition: none; }
    #feld .tasten { display: grid; grid-template-columns: 1fr 2fr 1fr; gap: 10px; } #feld .tasten button { min-height: 84px; border-radius: 26px; background: #ffffff1f; font-weight: 650; touch-action: none; } #feld .tasten .pack { background: var(--orange); color: var(--navy); font-size: 22px; } #feld .tasten .lausch { grid-column: 1 / 4; min-height: 54px; } #feld .tasten button.an { background: #fff; color: var(--navy); }</style>
    <div class="geist"><div class="glut"></div><div class="sitz" hidden><p>Wo sitzt du vor dem Fernseher?</p><button data-s="-1">Links</button><button data-s="0" class="an">Mitte</button><button data-s="1">Rechts</button></div><p class="denk"></p><div class="rolle"><h2>Spuk</h2><p>Das Haus erwacht …</p></div></div>
    <div class="tasten" hidden><button class="links">Drehen ↺</button><button class="pack">Packen</button><button class="rechts">Drehen ↻</button><button class="lausch">Gedanken belauschen</button></div>`;
  const $ = (q) => feld.querySelector(q), geist = $('.geist'), rolle = $('.rolle'), denk = $('.denk'); $('.tasten').hidden = !finger; $('.sitz').hidden = !api.gast;
  let sitz = 0, x = 0, y = 0, rol = 0, unten = 0, tiefe = 0, ohr = false, ohrSeit = 0, vor = null, tAlt = 0, fx = 0, fy = 0, spur = [], nick0 = 0, warte = 0, zuletzt = 0, tot = false, rUhr = 0, dUhr = 0;
  const senden = (z) => { if (!tot) api.sende({ type: 's', z }); }, hallo = () => senden(['hallo', sitz]);
  function zustand(f) { const j = performance.now(); if (!f && j - zuletzt < 14) return; zuletzt = j; senden(['s', +x.toFixed(4), +y.toFixed(4), +rol.toFixed(3), unten, +tiefe.toFixed(3), ohr ? 1 : 0]); }
  for (const b of feld.querySelectorAll('[data-s]')) b.onclick = () => { sitz = +b.dataset.s; for (const o of feld.querySelectorAll('[data-s]')) o.classList.toggle('an', o === b); api.haptik('tick'); hallo(); };

  /* ---------- Ton, nur bei Gaesten ---------- */
  let ac = null, meister = null, versatz = 0, rtt = 1e9; const puffer = {}, laufend = new Map(), ping = () => senden(['p', performance.now()]);
  const takt = api.gast ? setInterval(() => { rtt *= 1.15; ping(); }, 4000) : 0;
  async function tonAn() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const k = ac.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 6; k.connect(ac.destination); meister = ac.createGain(); meister.connect(k); ac.resume();
    if (!window.SPUKTOENE) await laden('spiele/spuk/toene.js'); for (const [n, b] of Object.entries(window.SPUKTOENE)) { if (tot) return; try { puffer[n] = await ac.decodeAudioData(bytes(b)); } catch {} }
  }
  function spiel(name, g, wann = 0, rate = 1, kanal = 0, ohrTon = false) {
    const b = puffer[name]; if (!b || !ac) return; if (ac.state !== 'running') ac.resume(); let t = ac.currentTime, ab = 0;
    if (wann) { const in_ = (wann - (performance.now() + versatz)) / 1000 - (ac.outputLatency || 0.012); if (in_ > 0) t += in_; else ab = -in_; } if (ab >= b.duration) return;
    const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); v.connect(meister); s.start(t, ab * rate); if (kanal) { laufend.set(kanal, { s, v, ohrTon }); s.onended = () => laufend.delete(kanal); }
  }
  if (api.gast) tonAn().catch(() => {});

  /* ---------- Vibration: Muster aus dem Spiel auf die Stufen der Konsole ---------- */
  const ruettel = (m) => api.haptik(Array.isArray(m) ? (m[0] > 150 ? 'bombe' : m[2] > 85 ? 'schlecht' : 'gut') : m > 40 ? 'stark' : m > 15 ? 'schlag' : 'tick', 0.7);
  function empfang(m) {
    if (m[0] === 'P') { const j = performance.now(), r = j - m[1]; if (r < rtt) { rtt = r; versatz = m[2] + r / 2 - j; } }
    if (m[0] === 'rolle') { geist.style.setProperty('--c', m[1]); rolle.children[0].textContent = m[2]; rolle.children[1].textContent = finger ? 'Schieb hier den Finger, dann bewegt sich deine Hand. ' + m[3].replace('Handy ans Ohr:', 'Beim Belauschen:').replace(/Halte den Daumen auf/g, 'Pack').replace('Daumen halten', 'Packen halten') : m[3]; rolle.style.opacity = 1; phase(m[5]); }
    if (m[0] === 'phase') phase(m[1]);
    if (m[0] === 'a' && (!ohr || m[6])) spiel(m[1], m[2], m[3], m[4], m[5], m[6]);
    if (m[0] === 'g') for (const [k, g] of m[1]) laufend.get(k)?.v.gain.setTargetAtTime(g, ac.currentTime, 0.06);
    if (m[0] === 'v') { ruettel(m[1]); if (m[2] && !ohr && api.gast) spiel(m[2], m[3] || 0.15, 0, m[4] || 1); }
    if (m[0] === 'denk') { denk.textContent = '„' + m[1] + '“'; if (finger) { denk.style.opacity = 0.85; clearTimeout(dUhr); dUhr = setTimeout(() => { denk.style.opacity = 0; }, 6000); } }
  }
  // Im Spiel verschwindet der Text nach einer Weile: Augen auf den Fernseher
  function phase(p) { clearTimeout(rUhr); $('.sitz').hidden = !api.gast || p === 'spiel' || p === 'nach'; if (p === 'spiel') rUhr = setTimeout(() => { rolle.style.opacity = 0; }, 9000); else rolle.style.opacity = 1; }

  /* ---------- Zeigen: relativ, langsam ist fein, schnell ist weit. Drift verschwindet am Bildrand von selbst. ---------- */
  function lage(d) {
    const j = performance.now(), dt = klemm(d[15] - tAlt, 0.004, 0.1); tAlt = d[15];
    const gier = Math.atan2(d[3], d[4]) / K, nick = Math.asin(klemm(d[5], -1, 1)) / K; rol = Math.atan2(-d[2], d[8]);
    // Ans Ohr: Das Handy steht aufrecht. Kurze Haltezeit, damit Zeigen nach oben nicht ausloest.
    const steil = nick > (ohr ? 42 : 56); if (steil !== ohr) { ohrSeit += dt; if (ohrSeit > 0.22) { ohr = steil; ohrSeit = 0; if (ohr) { const a = spur.find((s) => s[0] > j - 1100 && Math.abs(s[3] - nick) > 22) || spur[0]; if (a) [, x, y, nick0] = a; } else warte = j + 1300; ohrWechsel(); } } else ohrSeit = 0;
    if (!ohr) { spur.push([j, x, y, nick]); while (spur.length && spur[0][0] < j - 1100) spur.shift(); } if (warte && (j > warte || Math.abs(nick - nick0) < 7)) warte = 0;
    if (vor && !ohr && !warte && nick < 56) {
      let dg = gier - vor[0]; if (dg > 180) dg -= 360; if (dg < -180) dg += 360; const dn = nick - vor[1], v = Math.hypot(dg, dn) / dt, k = 1 - Math.exp(-dt * (14 + v * 1.1)); fx += dg; fy += dn; const mx = fx * k, my = fy * k; fx -= mx; fy -= my;
      const u = klemm((v - 6) / 70, 0, 1), weite = (0.72 + 0.75 * u * u * (3 - 2 * u)) / 19; x = klemm(x + mx * weite, -1, 1); y = klemm(y + my * weite * 16 / 9, -1, 1);
    }
    vor = [gier, nick]; zustand();
  }
  function ohrWechsel() {
    geist.classList.toggle('ohr', ohr); if (ac) meister.gain.setTargetAtTime(ohr ? 0.3 : 1, ac.currentTime, 0.02);      // am Ohr deutlich leiser
    for (const o of laufend.values()) if (ohr ? !o.ohrTon : o.ohrTon) try { o.v.gain.setTargetAtTime(0, ac.currentTime, 0.06); o.s.stop(ac.currentTime + 0.3); } catch {}
    if (!finger) { if (ohr) denk.textContent = ''; else if (denk.textContent) { denk.style.opacity = 0.8; clearTimeout(dUhr); dUhr = setTimeout(() => { denk.style.opacity = 0; }, 5000); } } zustand(true);
  }

  /* ---------- Daumen ---------- */
  let nr = null, x0 = 0, y0 = 0, tipp = 0; const glut = (e) => { const r = geist.getBoundingClientRect(); geist.style.setProperty('--x', e.clientX - r.left + 'px'); geist.style.setProperty('--y', e.clientY - r.top + 'px'); };
  const mitte = () => { x = y = 0; fx = fy = 0; zustand(true); }, packe = (an) => { unten = an ? 1 : 0; if (an) tiefe = 0; geist.classList.toggle('packt', !!an); $('.pack').classList.toggle('an', !!an); if (ac && ac.state !== 'running') ac.resume(); zustand(true); };
  geist.addEventListener('pointerdown', (e) => { if (nr !== null || e.target.closest('button')) return; e.preventDefault(); nr = e.pointerId; try { geist.setPointerCapture(nr); } catch {} const j = performance.now(); if (j - tipp < 300) { mitte(); api.haptik('ruck', 0.6); } tipp = j; x0 = e.clientX; y0 = e.clientY; glut(e); if (!finger) packe(true); else if (ac?.state !== 'running') ac?.resume(); });
  geist.addEventListener('pointermove', (e) => { if (e.pointerId !== nr) return; const r = geist.getBoundingClientRect(); if (finger) { x = klemm(x + (e.clientX - x0) / r.width * 2.4, -1, 1); y = klemm(y - (e.clientY - y0) / r.height * 2.4, -1, 1); x0 = e.clientX; y0 = e.clientY; } else tiefe = (y0 - e.clientY) / innerHeight * 2.4; glut(e); zustand(); });
  const los = (e) => { if (e.pointerId !== nr) return; nr = null; if (!finger) packe(false); }; geist.addEventListener('pointerup', los); geist.addEventListener('pointercancel', los);
  const halte = (q, an, aus) => { const b = $(q); b.addEventListener('pointerdown', (e) => { e.preventDefault(); an(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, aus); };
  let dreh = 0; const drehUhr = finger ? setInterval(() => { if (dreh) { rol += dreh * 0.06; zustand(true); } }, 30) : 0;
  halte('.pack', () => packe(true), () => packe(false)); halte('.links', () => { dreh = -1; }, () => { dreh = 0; }); halte('.rechts', () => { dreh = 1; }, () => { dreh = 0; });
  halte('.lausch', () => { ohr = true; ohrWechsel(); geist.classList.remove('ohr'); $('.lausch').classList.add('an'); }, () => { ohr = false; ohrWechsel(); $('.lausch').classList.remove('an'); });
  const da = () => { hallo(); if (api.gast) for (let i = 0; i < 6; i++) setTimeout(ping, i * 180); }; da();
  return {
    bewegung(d) { if (!finger) lage(d); }, mitte, klang() {},
    nachricht(m) { if (m.type === 'da') da(); if (m.type === 't') empfang(m.z); },
    ende() { tot = true; clearInterval(takt); clearInterval(drehUhr); clearTimeout(rUhr); clearTimeout(dUhr); ac?.close().catch(() => {}); ac = null; feld.innerHTML = ''; },
    _pruef: { get stand() { return { x, y, rol, unten, tiefe, ohr, puffer: Object.keys(puffer).length, ton: ac?.state, rtt }; } },
  };
};
