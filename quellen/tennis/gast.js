// Tennis fuer Freunde im Browser: Dort gibt es keinen Bewegungssensor, also schwingt der Finger.
// Gewischt wird dahin, wohin der Ball auf dem Fernseher fliegen soll. Tempo ist Kraft.
const GUETE = { perfekt: 'Perfekt!', schmetter: 'Smash!', power: 'Powerschlag!', gut: 'Gut!', knapp: 'Knapp', schlecht: 'Ungenau', rahmen: 'Nur Rahmen' };
const klemme = (x, a, b) => Math.min(b, Math.max(a, x)), brumm = (m) => { try { navigator.vibrate?.(m); } catch {} };

(window.HANDYCODE ||= {}).tennis = (feld, api) => {
  feld.innerHTML = `<style>
    #feld .wisch { position: relative; flex: 1; min-height: 0; border-radius: 34px; border: 3px solid var(--farbe); background: #ffffff14; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; text-align: center; overflow: hidden; }
    #feld .wisch.dran { background: var(--farbe); color: var(--navy); } #feld .wisch h2 { margin: 0; font: italic 900 46px/1.05 var(--sport); } #feld .wisch p { min-height: 2.7em; font-size: 19px; } #feld .wisch * { pointer-events: none; } #feld canvas { position: absolute; inset: 0; width: 100%; height: 100%; }</style>
    <div class="wisch"><canvas></canvas><h2></h2><p></p></div>`;
  const f = feld.querySelector('.wisch'), titel = f.querySelector('h2'), text = f.querySelector('p'), cv = f.querySelector('canvas'), g = cv.getContext('2d');
  let pfad = [], id = 0, offen = null, uhr = 0, spur = [], malt = 0, weg = false;
  const sage = (a, b = '') => { titel.textContent = a; text.textContent = b; };
  const male = () => {
    const d = Math.min(3, devicePixelRatio || 1), t = performance.now(); if (cv.width !== Math.round(cv.clientWidth * d)) { cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, cv.clientWidth, cv.clientHeight); spur = spur.filter((p) => t - p.t < 220); g.lineCap = 'round'; g.strokeStyle = '#fff';
    for (let i = 1; i < spur.length; i++) if (!spur[i].neu) { const k = 1 - (t - spur[i].t) / 220; g.globalAlpha = k; g.lineWidth = 18 * k; g.beginPath(); g.moveTo(spur[i - 1].x, spur[i - 1].y); g.lineTo(spur[i].x, spur[i].y); g.stroke(); }
    malt = spur.length && !weg ? requestAnimationFrame(male) : 0;
  };
  // Der Schlag zaehlt in dem Moment, in dem der Finger losschnellt. Richtung und Kraft folgen kurz danach.
  function form() {
    clearTimeout(uhr); if (!offen) return; const o = offen; offen = null; const z = pfad[pfad.length - 1], dx = z.x - o.x, dy = o.y - z.y, w = Math.atan2(dx, Math.abs(dy)) * 57.3, power = klemme((o.v - 0.9) / 5, 0.12, 1);
    api.sende({ type: 'shape', id: o.id, shape: { type: dy < -Math.abs(dx) ? (power < 0.3 ? 'stopp' : 'slice') : Math.abs(w) > 60 ? 'drive' : 'topspin', power, aim: klemme(w / 60, -1, 1), handgelenk: false } });
  }
  function finger(e, neu) {
    e.preventDefault(); const q = e.touches[0]; if (!q) return; const r = f.getBoundingClientRect(), t = performance.now(), p = { x: q.clientX - r.left, y: q.clientY - r.top, t, neu };
    if (neu) { form(); pfad = []; } pfad.push(p); spur.push(p); if (!malt) male();
    while (pfad.length > 2 && t - pfad[0].t > 90) pfad.shift();
    const a = pfad[0], weite = Math.hypot(p.x - a.x, p.y - a.y) / f.clientWidth, v = weite / Math.max(0.012, (t - a.t) / 1000);      // Breiten pro Sekunde
    if (offen) offen.v = Math.max(offen.v, v); else if (!finger.zu && weite > 0.07 && v > 0.9) { offen = { id: ++id, x: a.x, y: a.y, v }; finger.zu = true; api.sende({ type: 'swing', id }); uhr = setTimeout(form, 90); }
  }
  const an = (e) => { finger.zu = false; finger(e, true); }, zieh = (e) => finger(e, false), los = () => form();
  // An der ganzen Seite, damit auch ein Wischer zaehlt, der knapp neben der Flaeche beginnt
  const lauscher = [['touchstart', an], ['touchmove', zieh], ['touchend', los], ['touchcancel', los]]; for (const [art, tu] of lauscher) document.addEventListener(art, tu, { passive: false });
  sage('Tennis', 'Einen Moment …');
  return {
    nachricht(m) {
      if (m.type === 'rolle') {
        f.classList.remove('dran'); const mit = m.partner ? `Mit ${m.partner === 'Computer' ? 'dem Computer' : m.partner}. ` : '';
        if (!m.dabei) sage('Zuschauen', m.menue ? 'Gerade ist kein Platz frei. Der Gastgeber kann dich noch aufstellen.' : 'Du bist beim nächsten Match dabei.');
        else if (m.menue) sage(m.nah ? 'Du spielst vorne' : 'Du spielst hinten', mit + 'Gleich geht es los.'); else sage('Mach dich bereit', mit + 'Wisch, wenn der Ring grün wird, dahin, wohin der Ball soll.');
      }
      if (m.type === 'dran') { f.classList.add('dran'); sage('Dein Ball!', 'Wisch, wenn der Ring grün wird'); brumm(12); }
      if (m.type === 'hit') { f.classList.remove('dran'); sage(GUETE[m.guete], m.dull ? (m.frueh ? 'Etwas zu früh' : 'Etwas zu spät') : ''); brumm({ perfekt: [30, 15, 60], schmetter: [60, 20, 90], power: [60, 20, 90], gut: 45, knapp: 22, schlecht: [12, 20, 12, 20, 12], rahmen: [8, 25, 8] }[m.guete] || 20); }
      if (m.type === 'wurf') { f.classList.add('dran'); sage(m.versuch === 2 ? 'Zweiter Aufschlag' : 'Dein Aufschlag', 'Wisch, wenn der Ball ganz oben ist'); brumm(12); }
      if (m.type === 'miss') { f.classList.remove('dran'); sage(m.label); }
      if (m.type === 'ergebnis') { f.classList.remove('dran'); sage(m.sieg ? 'Gewonnen!' : 'Verloren', m.sieg ? '' : 'Revanche?'); brumm(m.sieg ? [40, 40, 40, 40, 120] : 60); }
    },
    ende() { weg = true; for (const [art, tu] of lauscher) document.removeEventListener(art, tu); clearTimeout(uhr); cancelAnimationFrame(malt); feld.innerHTML = ''; },
  };
};
