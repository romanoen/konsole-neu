// Tennis auf dem Handy: Schwungerkennung, Kalibrierung und Klaenge. Die Bewegungsdaten kommen direkt von iOS.
import { Racket, Calibration, Sounds, neueForm } from './schwung.js';
import { BALL } from './ball.js';
import { Musik } from './musik.js';
const NAME = { drive: 'Schlag', topspin: 'Topspin', slice: 'Slice', lob: 'Lob', stopp: 'Stopp', smash: 'Schmetterball' }, ART = { vh: 'Vorhand', rh: 'Rückhand', oben: 'Über Kopf', unten: 'Von unten' }, GUETE = { perfekt: 'Perfekt!', schmetter: 'Smash!', power: 'Feuerball!', gut: 'Gut!', knapp: 'Knapp', schlecht: 'Ungenau', rahmen: 'Nur Rahmen' };

(window.HANDYCODE ||= {}).tennis = (feld, api) => {
  feld.innerHTML = `<style>
    #feld .knoepfe { display: flex; gap: 10px; } #feld .knoepfe button { flex: 1 1 auto; padding: 0 8px; font-size: 16px; white-space: nowrap; }
    #feld .mitte { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 12px; border-radius: 34px; padding: 20px; transition: background .25s; } #feld .mitte.schwung { background: #ffffff1f; transition: none; } #feld .mitte.treffer { background: #ff7a1a; color: #0c2a54; transition: none; } #feld .mitte.perfekt, #feld .mitte.schmetter, #feld .mitte.gut { background: #6fe3a1; } #feld .mitte.schlecht, #feld .mitte.rahmen { background: #d8344a; color: #fff; }
    #feld h2 { margin: 0; font: italic 900 46px/1.05 var(--sport); } #feld p { margin: 0; font-size: 18px; max-width: 19em; min-height: 2.7em; }
    #feld .punkte { display: flex; gap: 14px; } #feld .punkte i { width: 30px; height: 30px; border-radius: 50%; border: 3px solid #fff; } #feld .punkte i.an { background: #d2ea26; }
    #feld .menue { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; text-align: center; } #feld .menue[hidden] { display: none; } #feld .menue h1 { margin: 4px 0 0; font: italic 900 min(56px, 7.4vh)/1 var(--sport); white-space: nowrap; } #feld .menue h1.lang { font-size: min(38px, 5.4vh); }
    #feld .auf { display: flex; align-items: center; justify-content: center; gap: 4px; } #feld .auf > b { flex: none; padding: 0 6px 26px; font: italic 900 21px/1 var(--sport); } #feld .kopf { position: relative; flex: 0 1 124px; min-width: 0; touch-action: none; } #feld .kopf[hidden] { display: none; } #feld .kopf i { position: relative; z-index: 1; display: block; width: min(100%, 13vh); max-width: 112px; aspect-ratio: 1; margin: 0 auto 7px; box-sizing: border-box; border-radius: 50%; border: 4px solid #fff; background: #2a6fe8 center/cover; } #feld .kopf.rot i { background-color: #c22a44; } #feld .kopf span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; font-weight: 650; }
    #feld .kopf svg { position: absolute; z-index: 2; right: max(0px, 50% - 58px); top: 0; width: 34px; height: 34px; border-radius: 50%; background: #fff; color: var(--navy); } #feld .kopf.fest svg { display: none; } #feld .kopf:not(.fest):active i { filter: brightness(1.15); } #feld .kopf.zieht { z-index: 4; } #feld .kopf.zieht svg { opacity: 0; } #feld .kopf.ziel i { box-shadow: 0 0 0 5px #ffd84a; }
    #feld .stell { display: flex; flex-direction: column; gap: 10px; } #feld .stell div { display: flex; gap: 4px; padding: 4px; border-radius: 28px; background: #ffffff1f; } #feld .stell div[hidden] { display: none; } #feld .stell button { flex: 1; height: min(50px, 6.4vh); border-radius: 25px; font-size: 18px; font-weight: 650; } #feld .stell .an { background: #fff; color: var(--navy); }
    #feld .los { position: relative; flex: none; display: flex; align-items: center; justify-content: center; gap: 16px; height: min(96px, 12vh); border-radius: 40px; background: var(--orange); color: var(--navy); font: italic 900 44px/1 var(--sport); touch-action: none; } #feld .los:active { background: #ff8f3d; } #feld .wurfball { flex: none; width: 58px; height: 58px; z-index: 5; will-change: transform; } #feld .wurfball svg { display: block; width: 100%; height: 100%; }
    #feld .frage { flex: 1; display: grid; grid-template-rows: auto 1fr 1fr; gap: 14px; } #feld .frage[hidden] { display: none; } #feld .frage h2 { font-size: 36px; text-align: center; padding: 12px 0; } #feld .frage button { border-radius: 34px; background: #ffffff1f; font: italic 900 40px/1 var(--sport); }</style>
    <div class="menue" hidden><h1>Tennis</h1><div class="auf"></div><div class="stell"></div><button class="los"><div class="wurfball">${BALL}</div><span>Spielen</span></button></div>
    <div class="knoepfe"><button class="klein neu">Kalibrieren</button><button class="klein hand"></button><button class="klein tonort" hidden></button><button class="klein ein" hidden>Einschlagen</button></div>
    <div class="frage" hidden><h2>Mit welcher Hand spielst du?</h2><button class="links">Links</button><button class="rechts">Rechts</button></div>
    <div class="mitte" hidden><h2 class="ansage">Tennis</h2><div class="punkte"></div><p class="text"></p></div><button class="klein sitz" hidden>Ich spiele im Sitzen</button>`;
  const $ = (q) => feld.querySelector(q), titel = $('.ansage'), text = $('.text'), mitte = $('.mitte'), sounds = new Sounds(); sounds.start(); if (!window.TENNISTOENE) { const s = document.createElement('script'); s.src = 'spiele/tennis/toene.js'; s.onload = () => { sounds.puffer = null; sounds.laden(); }; document.head.append(s); }
  let extra = false, ruhe = 0, calib = null, uhr = 0, n = 0, da = false, daten = 0, imMenue = true, startet = 0;
  const blitz = (art) => { mitte.className = 'mitte ' + art; clearTimeout(uhr); uhr = setTimeout(() => { mitte.className = 'mitte'; }, 140); };
  const racket = new Racket({
    onSwing(id) { if ((imMenue || (api.gast && !imMatch)) && !calib) return; sounds.whoosh(); if (calib) return; api.sende({ type: 'swing', id }); blitz('schwung'); },
    onZiel(id, bahn) { if (!calib && !imMenue && (!api.gast || imMatch)) api.sende({ type: 'ziel', id, bahn }); if (wartend) wartend.bahn = bahn; },
    onShape(id, shape) { if (calib) return calib.add(shape); if (imMenue || (api.gast && !imMatch)) return; api.sende({ type: 'shape', id, shape }); merke(shape); if (performance.now() < ruhe) { if (!text.textContent || shape.handgelenk) text.textContent = shape.handgelenk ? 'Das war nur das Handgelenk.' : `${NAME[shape.type]}, ${Math.round(shape.power * 100)} % Kraft`; return; } titel.textContent = NAME[shape.type]; text.textContent = shape.handgelenk ? 'Das war nur das Handgelenk. Nimm den ganzen Arm.' : `${Math.round(shape.power * 100)} % Kraft`; },
  });
  racket.lefty = localStorage.getItem('links') === '1'; const hand = () => { $('.hand').textContent = racket.lefty ? 'Linkshänder' : 'Rechtshänder'; }; hand();
  // Musik spielt nur der Gastgeber, sein Ton laeuft zum Fernseher.
  const musik = api.gast ? null : new Musik(sounds);
  // Test: Der eigene Treffer kommt aus dem Handy statt aus dem Fernseher. Der Knopf schaltet zum Vergleich um.
  let nah = !!api.nahton && localStorage.getItem('nahton') !== '0'; const nahKnopf = () => { $('.tonort').textContent = nah ? 'Treffer: Handy' : 'Treffer: TV'; }; nahKnopf();  api.nahton?.('tennis', '');
  function nahTreffer(m) {
    const [art, n] = m.dull ? ['rahmen', 3] : m.smash || m.guete === 'power' || m.guete === 'schmetter' ? ['feuer', 3] : m.power > 0.55 ? ['fest', 3] : m.guete === 'perfekt' || m.power > 0.3 ? ['mittel', 6] : ['leicht', 6];
    api.nahton('tennis', sounds.eine(art, n)); if (sounds.ctx) sounds.platz(0.35 + 0.35 * Math.min(1, m.power));      // das Publikum am Fernseher tritt trotzdem kurz zurueck
  }
  $('.tonort').onclick = () => { nah = !nah; localStorage.setItem('nahton', nah ? '1' : '0'); nahKnopf(); const m = { power: 0.7, guete: 'gut' }; if (nah) nahTreffer(m); else sounds.contact(m); };
  $('.hand').onclick = () => { racket.lefty = !racket.lefty; localStorage.setItem('links', racket.lefty ? '1' : '0'); hand(); };
  const spiele = () => { calib = null; knopf(); api.dunkel?.(true); $('.sitz').hidden = true; $('.punkte').innerHTML = ''; titel.textContent = 'Schwing!'; text.textContent = 'Hol aus und zieh mit dem ganzen Arm durch, wenn der Ring grün wird.'; api.sende({ type: 'ready', frisch }); frisch = false; };
  let abbruch = null, frisch = false, gerichtet = false; const richte = () => { if (!gerichtet) racket.align(); gerichtet = true; };
  // Losspielen geht ohne Kalibrieren. Nur die Hand muss das Handy einmal wissen.
  const knopf = () => { $('.neu').textContent = calib ? 'Abbrechen' : 'Kalibrieren'; $('.ein').hidden = !!calib || !imMenue || !!api.gast; }, nimm = () => racket.use(Calibration.saved() || neueForm()), kennt = () => localStorage.getItem('links') !== null || !!Calibration.saved();
  function frage(dann) {
    if (kennt()) return dann(); api.dunkel?.(false); clearTimeout(startet); $('.menue').hidden = mitte.hidden = $('.knoepfe').hidden = true; $('.frage').hidden = false;
    for (const [q, l] of [['.links', true], ['.rechts', false]]) $(q).onclick = () => { racket.lefty = l; localStorage.setItem('links', l ? '1' : '0'); hand(); api.haptik('tick'); frageZu(); mitte.hidden = false; dann(); };
  }
  const frageZu = () => { $('.frage').hidden = true; $('.knoepfe').hidden = false; };
  function kalibriere() {
    api.dunkel?.(false); const zurueck = imMenue && !api.gast; clearTimeout(startet); $('.menue').hidden = true; mitte.hidden = false; racket.align(); gerichtet = true; racket.form.sitzend = false; $('.sitz').hidden = false;
    const fertig = (neu) => { frisch = neu; calib = null; knopf(); $('.sitz').hidden = true; $('.punkte').innerHTML = ''; if (api.gast) { api.sende({ type: 'kalibaus' }); if (imMatch) return spiele(); if (neu) api.haptik('perfekt'); titel.textContent = neu ? 'Passt!' : 'Du bist dabei'; text.textContent = 'Gleich geht es los.'; return; } if (!zurueck) return spiele(); api.sende({ type: 'kalibaus' }); zeigeMenue(); };
    abbruch = () => { clearTimeout(calib.timer); nimm(); fertig(false); };
    calib = new Calibration(racket, (k) => { titel.textContent = k.titel; text.textContent = k.hinweis || k.text; $('.sitz').textContent = k.frei ? 'Überspringen' : 'Ich spiele im Sitzen'; $('.sitz').hidden = !k.frei && racket.form.sitzend; $('.punkte').innerHTML = Array.from({ length: k.von }, (_, i) => `<i class="${i < k.punkte ? 'an' : ''}"></i>`).join(''); if (k.wert) api.haptik(k.nein ? 'rahmen' : 'schlag', 0.8); api.sende({ type: 'kalib', k }); }, () => fertig(true)); knopf();
  }
  $('.neu').onclick = () => { if (calib) return abbruch(); if (!imMenue || api.gast) return kalibriere(); api.zeigen?.(false); setTimeout(kalibriere, 150); };      // aus dem Menue: erst muessen wieder Bewegungsdaten kommen
  $('.sitz').onclick = () => { if (!calib) return; if (calib.step > 1) return calib.weiter(); racket.form.sitzend = true; calib.neu(); };
  // Die letzten Schwuenge bleiben als Rohdaten auf diesem Handy, damit sich die Erkennung an echten Armen pruefen laesst.
  let wartend = null, platzNr = Number(localStorage.getItem('schwungnr')) || 0; localStorage.removeItem('schwuenge');
  function merke(shape) {
    const da = wartend = { shape, urteil: null }, ab = racket.last - 700; setTimeout(() => {
      const zahl = (x, k) => Math.round(x * k) / k, werte = racket.log.filter((e) => e.t >= ab).map((e) => [Math.round(e.t - ab), ...e.w.map((x) => zahl(x, 100)), zahl(e.a ?? 0, 10), ...e.h.map((x) => zahl(x, 1000))]);
      // Jeder Schwung hat seinen eigenen Platz, sonst schreibt das Handy jedes Mal alle neu
      try { platzNr = (platzNr + 1) % 40; localStorage.setItem('schwung' + platzNr, JSON.stringify({ zeit: Date.now(), yaw: Math.round(racket.yaw), ...da, werte })); localStorage.setItem('schwungnr', platzNr); } catch {}
    }, 550);
  }
  /* Menue: Alles, was man einstellen kann, liegt hier als Knopf. Man sieht es, tippt es an, fertig. Der Fernseher zeigt nur, was gewaehlt ist (menue.js). */
  const flaeche = $('.menue'), knoepfe = {}, koepfe = {}, bilder = new Map(); let unterwegs = false, zuletzt = 0;
  for (const [art, werte] of [['ort', [['stadion', 'Stadion'], ['strand', 'Strand']]], ['art', [['1-1', '1 gegen 1'], ['2-2', '2 gegen 2']]], ['staerke', [['locker', 'Leicht'], ['normal', 'Mittel'], ['profi', 'Schwer']]], ['laenge', [[1, 'Ein Spiel'], [2, 'Zwei Siege']]]]) {
    const r = document.createElement('div'); $('.stell').append(r); knoepfe[art] = werte.map(([wert, text]) => { const b = document.createElement('button'); b.textContent = text; b.wert = wert; b.onclick = () => { api.haptik('stark', 0.7); api.sende({ type: 'wahl', [art]: wert }); }; r.append(b); return b; });
  }
  // Gesichter: Antippen holt den naechsten Spieler, auf ein anderes Gesicht ziehen tauscht die beiden
  for (const k of ['ich', 'n1', 'gegen', 'f0', 'f1']) {
    if (k === 'gegen') { const b = document.createElement('b'); b.textContent = 'gegen'; $('.auf').append(b); continue; }
    const e = koepfe[k] = document.createElement('button'); e.dataset.finger = ''; e.className = 'kopf' + (k[0] === 'f' ? ' rot' : '') + (k === 'ich' ? ' fest' : ''); e.innerHTML = '<i></i><svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14h15l-4.500-4.500M25 20H10l4.500 4.500"/></svg><span></span>'; $('.auf').append(e); if (k === 'ich') continue;
    let g = null; const ziel = (x, y) => Object.entries(koepfe).find(([q, f]) => { if (q === k || q === 'ich' || f.hidden) return false; const r = f.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top - 20 && y < r.bottom + 20; })?.[0];
    e.addEventListener('pointerdown', (p) => { if (g) return; g = { id: p.pointerId, x: p.clientX, y: p.clientY, zieht: false, auf: null }; try { e.setPointerCapture(p.pointerId); } catch {} });
    e.addEventListener('pointermove', (p) => { if (g?.id !== p.pointerId) return; const dx = p.clientX - g.x, dy = p.clientY - g.y; if (!g.zieht) { if (Math.hypot(dx, dy) < 12) return; g.zieht = true; e.classList.add('zieht'); api.haptik('stark'); } e.firstChild.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`; const z = ziel(p.clientX, p.clientY) || null; if (z !== g.auf) { if (g.auf) koepfe[g.auf].classList.remove('ziel'); if (z) { koepfe[z].classList.add('ziel'); api.haptik('schnitt'); } g.auf = z; } });
    const los = (p) => { if (g?.id !== p.pointerId) return; const q = g; g = null; e.classList.remove('zieht'); if (q.auf) koepfe[q.auf].classList.remove('ziel'); const war = e.firstChild.style.transform; e.firstChild.style.transform = ''; if (p.type !== 'pointerup') return; if (q.zieht && q.auf) { api.haptik('rast'); return api.sende({ type: 'wahl', tausch: [k, q.auf] }); } if (q.zieht) return void e.firstChild.animate([{ transform: war }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.25, 1.25, .4, 1)' }); weiter(); }, weiter = () => { api.haptik('stark', 0.7); api.sende({ type: 'wahl', weiter: k }); };
    e.addEventListener('pointerup', los); e.addEventListener('pointercancel', los); e.addEventListener('keydown', (p) => { if (p.key === 'Enter') weiter(); });
  }
  const male = (e) => { const u = bilder.get(e.id2) || ''; if (e.bild !== u) { e.bild = u; e.firstChild.style.backgroundImage = u && `url(${u})`; } };
  function stelleDar(m) {
    const h = flaeche.querySelector('h1'); h.textContent = m.titel || 'Tennis'; h.classList.toggle('lang', h.textContent.length > 11); $('.los span').textContent = m.titel ? 'Revanche' : 'Spielen';
    for (const [art, l] of Object.entries(knoepfe)) for (const b of l) { const an = String(b.wert) === String(m[art]); b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); } knoepfe.staerke[0].parentNode.hidden = !m.computer;
    for (const [k, e] of Object.entries(koepfe)) { const p = m.plaetze[k]; e.hidden = !p; if (!p) continue; if (e.id2 && e.id2 !== p.id) e.firstChild.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, 1.5, .4, 1)' }); e.id2 = p.id; e.lastChild.textContent = k === 'ich' ? 'Du' : p.name; e.setAttribute('aria-label', k === 'ich' ? 'Du' : p.name + ', antippen zum Wechseln'); male(e); }
  }
  const seite = (menue) => { api.dunkel?.(false); imMenue = menue; flaeche.hidden = !menue; mitte.hidden = menue; knopf(); $('.tonort').hidden = menue || !api.nahton; const k = document.querySelector('#spielt .mittig'); if (k) k.hidden = menue; api.menue?.(menue); if (!api.gast) api.zeigen?.(menue ? null : false); };      // im Menue braucht niemand Bewegungsdaten
  function zeigeMenue() { clearTimeout(startet); if (calib) return; frageZu(); seite(true); ballDa(); }
  /* „Spielen“ wirft den Ball zum Fernseher. Man kann ihn auch selbst hochschnippen: Er folgt dem Finger und fliegt mit dessen Tempo weiter. */
  const knopf1 = $('.los'), ball = $('.wurfball'); let griff = null; const lege = (y) => { ball.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${(y * 0.5).toFixed(0)}deg)`; };
  knopf1.addEventListener('pointerdown', (e) => { if (unterwegs || griff) return; griff = { id: e.pointerId, x: e.clientX, y: e.clientY, weg: [[e.timeStamp, e.clientY]], zieht: false, dy: 0 }; try { knopf1.setPointerCapture(e.pointerId); } catch {} ball.getAnimations().forEach((a) => a.cancel()); });
  knopf1.addEventListener('pointermove', (e) => {
    if (griff?.id !== e.pointerId) return; const g = griff, dy = e.clientY - g.y; g.weg.push([e.timeStamp, e.clientY]); while (g.weg.length > 2 && e.timeStamp - g.weg[0][0] > 80) g.weg.shift();
    if (!g.zieht) { if (dy > -14) return; g.zieht = true; g.y0 = dy; api.haptik('ruck', 0.5); } g.dy = Math.min(0, dy - g.y0); lege(g.dy); if (e.timeStamp - zuletzt > 30) { zuletzt = e.timeStamp; api.sende({ type: 'zug', k: Math.min(1, Math.max(0.01, -g.dy / 420)) }); }
  });
  const los1 = (e) => {
    if (griff?.id !== e.pointerId) return; const g = griff; griff = null; const gut = e.type === 'pointerup'; if (!g.zieht) { const r = knopf1.getBoundingClientRect(); if (gut && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 10 && e.clientY < r.bottom + 10) schicke(0, -1.5); return; }
    const [t0, y0] = g.weg[0], v = (e.clientY - y0) / Math.max(8, e.timeStamp - t0); if (gut && g.dy < -24 && (v < -0.3 || g.dy < -140 && v < 0.15)) return schicke(g.dy, v);      // px je ms, nach oben negativ
    api.sende({ type: 'zug', k: 0 }); const war = ball.style.transform; ball.style.transform = ''; ball.animate([{ transform: war }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, 1.5, .4, 1)' });
  };
  knopf1.addEventListener('pointerup', los1); knopf1.addEventListener('pointercancel', los1); knopf1.addEventListener('keydown', (e) => { if (e.key === 'Enter') schicke(0, -1.5); });
  $('.ein').onclick = () => { if (unterwegs || griff) return; extra = true; schicke(0, -1.5); };      // erst ein paar Baelle ohne Punkte, dann das Match
  function schicke(ab, v) {
    if (unterwegs || !imMenue || griff) return; unterwegs = true; const ziel = -(ball.getBoundingClientRect().bottom - ab + 40), dauer = Math.min(300, Math.max(110, (ab - ziel) / Math.max(1.6, -v))); api.haptik('stark');
    ball.animate([{ transform: `translate3d(0, ${ab}px, 0) rotate(${ab * 0.5}deg)` }, { transform: `translate3d(0, ${ziel}px, 0) rotate(${ziel * 0.7}deg)` }], { duration: dauer, easing: 'cubic-bezier(.3, .3, .8, .8)', fill: 'forwards' });
    // Erst wenn er oben aus dem Handy ist, kommt er unten in den Fernseher
    clearTimeout(startet); startet = setTimeout(spielLos, dauer);
  }
  const ballDa = () => { if (!unterwegs) return; unterwegs = false; ball.getAnimations().forEach((a) => a.cancel()); ball.style.transform = ''; ball.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2, 1.4, .4, 1)' }); };
  /* Als Gast mit der App: kein Menue, das stellt der Gastgeber ein. Kalibriert wird schon, waehrend er noch auswaehlt. */
  let imMatch = false, gemeldet = false, rolleJetzt = null;
  const los = () => { imMatch = true; clearTimeout(startet); startet = setTimeout(() => { richte(); spiele(); }, 900); titel.textContent = 'Zeig zum Fernseher'; text.textContent = 'Halt das Handy unten fest wie einen Griff.'; };
  function rolle(m) {
    rolleJetzt = m;     if (!gemeldet) { gemeldet = true; api.sende({ type: 'hallo', app: true }); }      // die erste Meldung kam vielleicht, bevor das Spiel auf dem Fernseher geladen war
    if (!$('.frage').hidden) { if (m.dabei) return; frageZu(); }
    seite(false); const mit = m.partner ? `Mit ${m.partner === 'Computer' ? 'dem Computer' : m.partner}. ` : ''; if (m.menue) imMatch = false;
    if (!m.dabei) { imMatch = false; if (!calib) { titel.textContent = 'Zuschauen'; text.textContent = m.menue ? 'Gerade ist kein Platz frei. Der Gastgeber kann dich noch aufstellen.' : 'Du bist beim nächsten Match dabei.'; } return; }
    if (calib || imMatch) return void (calib && !m.menue && (imMatch = true)); nimm(); if (!kennt()) return frage(() => rolle(rolleJetzt));
    if (m.menue) { titel.textContent = 'Du bist dabei'; text.textContent = mit + 'Gleich geht es los.'; } else los();
  }
  // Nach dem Antippen bleibt kurz Zeit, das Handy wieder zum Fernseher zu richten
const spielLos = () => { if (!kennt()) api.sende({ type: 'fragt' }); frage(() => { api.sende({ type: 'los', einschlagen: extra }); extra = false; seite(false); titel.textContent = 'Zeig zum Fernseher'; text.textContent = 'Halt das Handy unten fest wie einen Griff.'; clearTimeout(startet); startet = setTimeout(() => { richte(); nimm(); spiele(); }, 1500); }); };
  // Haltung des Schlaegers an den Fernseher. Schnell bewegt: alle 100 pro Sekunde (Gaeste 50), sonst die Haelfte. Haelt man still, faellt fast alles weg, das spart Akku.
  let gezeigt = null, gespart = 0;
  function haltung(tempo) {
    if ((api.gast || tempo < 1.5) && n++ % 2) return; const q = racket.pose(0.025);
    if (gezeigt && gespart < 10 && Math.abs(q.reduce((s, x, i) => s + x * gezeigt[i], 0)) > 0.9999976) return void gespart++;      // weniger als ein Viertelgrad gedreht
    gezeigt = [...q]; gespart = 0; api.sende({ type: 'pose', q: q.map((x) => Math.round(x * 1e4) / 1e4) });
  }
  // Bewegungsdaten kommen an: In dem Moment zeigt das Handy zum Fernseher.
  function fange() { if (!da || daten < 12) return; da = false; racket.align(); nimm(); }
  return {
    // d: drei Achsen des Handys im Raum (9), Drehung in rad/s (3), Beschleunigung ohne Schwerkraft in g (3), Zeit in s
    bewegung(d) { racket.achsen(d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)); racket.sample(d[9] * 57.29578, d[10] * 57.29578, d[11] * 57.29578, d[15] * 1000, Math.hypot(d[12], d[13], d[14]) * 9.81); haltung(Math.hypot(d[9], d[10], d[11])); if (daten < 12) { daten++; fange(); } },
    nachricht(m) { if (m.type === 'da') { da = true; gemeldet = false; calib = null; knopf(); frageZu(); fange(); } if (api.gast && m.type === 'rolle') rolle(m); if (api.gast && m.type === 'nachdruck') api.haptik('nachdruck', m.kraft); if (m.type === 'ergebnis') { api.dunkel?.(false); titel.textContent = m.sieg ? 'Gewonnen!' : 'Verloren'; text.textContent = m.sieg ? '' : 'Revanche?'; api.haptik(m.sieg ? 'sieg' : 'nein'); } if (m.type === 'menue') { stelleDar(m); zeigeMenue(); } if (m.type === 'bild') { bilder.set(m.id, m.url); Object.values(koepfe).forEach(male); } if (m.type === 'flug' && wartend) wartend.flug = { ziel: m.ziel, wunsch: m.wunsch }; if (m.type === 'voll') setTimeout(() => api.haptik('voll'), 260); if (m.type === 'flug' && m.folge) { text.textContent = `${m.folge}, Kombo ×${m.kombo}`; ruhe = performance.now() + 1100; if (api.gast) setTimeout(() => api.haptik('nachdruck', Math.min(1, 0.5 + 0.12 * m.kombo)), 170); } if (m.type === 'wurf') { titel.textContent = m.versuch === 2 ? 'Zweiter Aufschlag' : 'Dein Aufschlag'; text.textContent = m.versuch === 2 ? 'Handy hoch und ganz ruhig treffen.' : 'Handy hoch, dann von oben durchziehen.'; ruhe = performance.now() + 2500; api.haptik('stark'); } if (m.type === 'hit' && wartend) racket.treffer(wartend.shape); if ((m.type === 'hit' || m.type === 'miss') && wartend) wartend.urteil = m.type === 'hit' ? { guete: m.guete, ms: m.ms } : { fehlt: m.label }; if (m.type === 'hit') { if (api.gast) api.haptik(m.guete === 'power' ? 'feuer' : m.guete, Math.max(0.6, m.power)); blitz('treffer ' + m.guete); titel.textContent = GUETE[m.guete]; text.textContent = (m.dull ? (m.frueh ? 'Etwas zu früh, ' : 'Etwas zu spät, ') : '') + (wartend?.shape.art ? ART[wartend.shape.art] + ', ' : '') + `${Math.round(m.power * 100)} % Kraft`; ruhe = performance.now() + 900; } if (m.type === 'miss') { titel.textContent = m.label; text.textContent = ''; } },
    klang({ name, a }) { try { if (nah && name === 'contact' && a[0].ich) return nahTreffer(a[0]); if (name === 'musik') return musik?.setze(...a); sounds[name]?.(...a); } catch {} },
    mitte() { racket.align(); },
    ende() { clearTimeout(uhr); clearTimeout(startet); clearTimeout(calib?.timer); calib = null; sounds.ctx?.close().catch(() => {}); feld.innerHTML = ''; },
    _pruef: { racket, get calib() { return calib; } },
  };
};
