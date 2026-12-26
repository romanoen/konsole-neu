// Das Material der Spielfiguren: Stoff, Haut, Leder und Haar in einem Zeichenaufruf. Jeder Punkt kennt sein Teil (ID) und seinen Ort am
// ungebeugten Koerper, daraus entstehen Muster, Naehte und das Gesicht gestochen scharf im Shader.
const THREE = window.THREE;
export const ID = { haut: 0, kopf: 1, trikot: 2, aermel: 3, hose: 4, rock: 5, socke: 6, schuh: 7, sohle: 8, haar: 9, stoff: 10, kunststoff: 11, glas: 12, gold: 13, rahmen: 14, griff: 15, kragen: 16, polster: 17 };

export function kleidung(o) {      // links der Ruecken mit Name und Nummer, rechts das Zeichen auf der Brust
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center';
  const name = String(o.name || '').toUpperCase().slice(0, 11), S = '"Avenir Next Condensed", "Arial Narrow", Arial';
  let k = 52; do g.font = `900 ${k}px ${S}`; while (g.measureText(name).width > 236 && k-- > 18);
  g.fillText(name, 128, 54); g.font = `italic 900 190px ${S}`; g.fillText(o.no, 122, 224);
  g.save(); g.translate(384, 128); if (o.muster === 3) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 46 : 108, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
  else { g.beginPath(); g.arc(0, 0, 84, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 15; g.beginPath(); g.arc(-104, 0, 84, -0.95, 0.95); g.stroke(); g.beginPath(); g.arc(104, 0, 84, Math.PI - 0.95, Math.PI + 0.95); g.stroke(); }
  g.restore(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const farbe = (h) => new THREE.Color(h);
export function figurenMaterial(o, gesicht) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), U = { druck: { value: kleidung(o) }, cHemd: { value: farbe(o.shirt) }, cZwei: { value: farbe(o.zwei) }, cAkz: { value: farbe(o.accent) }, cHose: { value: farbe(o.bottom) }, cSchuh: { value: farbe(o.shoe) }, cHaut: { value: farbe(o.skin) }, cHaar: { value: farbe(o.hair) }, cIris: { value: farbe(o.eyes) }, muster: { value: o.muster ?? 0 }, wimpern: { value: o.wimpern ? 1 : 0 }, brauenDick: { value: o.brauen ?? 1 }, ...gesicht };
  m.druck = U.druck.value;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec3 form; attribute vec2 art; varying vec3 vF; varying float vT; varying float vA; varying float vH;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF = form; vT = art.x; vA = art.y; vH = position.y;');
    s.fragmentShader = `uniform sampler2D druck; uniform vec3 cHemd, cZwei, cAkz, cHose, cSchuh, cHaut, cHaar, cIris; uniform float muster, wimpern, brauenDick; uniform vec4 blick, miene; varying vec3 vF; varying float vT; varying float vA; varying float vH;
      float glanz, haerte, haut;
      float kante(float d){ float w = fwidth(d) * 0.75 + 1e-5; return smoothstep(w, -w, d); }
      float strich(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)) - r; }
      vec3 gesicht(vec3 c, vec3 p){
        // Lippenrot, Wangen und warme Ohren
        vec2 q = vec2(abs(p.x) - 0.072, p.y - 1.706) * 0.86; float s = p.x < 0.0 ? -1.0 : 1.0; vec3 rot = mix(c, c * vec3(1.12, 0.62, 0.56), 0.9);
        c = mix(c, rot, 0.42 * smoothstep(0.045, 0.0, length((q - vec2(0.026, -0.058)) * vec2(1.0, 1.25)))); c = mix(c, rot, 0.30 * smoothstep(0.024, 0.0, length(p.xy - vec2(0.0, 1.666)))); c = mix(c, rot, 0.35 * smoothstep(0.17, 0.19, abs(p.x)));
        vec3 c0 = c;
        float zu = blick.z, wut = miene.w, auf = miene.x, froh = miene.y;
        // Auge: Weiss, Iris, Pupille, Glanzpunkt. Das Lid schneidet von oben, beim Lachen schiebt die Wange von unten.
        vec2 R = vec2(0.0345, 0.0435); float e = (length(q / R) - 1.0) * 0.036, oben = mix(0.034, -0.030, zu) - wut * (0.016 - q.x * 0.42) , unten = -0.05 + 0.030 * max(froh - 0.55, 0.0) * 2.0;
        float lid = q.y - oben + q.x * q.x * 6.0, offen = max(max(e, lid), unten - q.y - q.x * q.x * 5.0), a = kante(offen);
        c = mix(c, c * vec3(0.80, 0.66, 0.62), 0.55 * smoothstep(0.012, 0.0, e) * (1.0 - a));      // Augenhoehle
        vec2 b = vec2((q.x * s) - blick.x * 0.0125, q.y + 0.001 - blick.y * 0.012); vec2 bi = b / vec2(1.0, 1.16);
        vec3 w = vec3(0.97, 0.975, 1.0) * (0.70 + 0.30 * smoothstep(0.026, -0.010, q.y)); float r = length(bi);
        vec3 iris = cIris * (0.55 + 1.15 * smoothstep(0.012, -0.018, bi.y)) + 0.10 * smoothstep(0.012, 0.021, r) ; iris = mix(iris, cIris * 0.18, smoothstep(0.0185, 0.0225, r));
        w = mix(w, iris, kante(r - 0.0228)); w = mix(w, vec3(0.012, 0.010, 0.016), kante(r - 0.0112)); 
        w = mix(w, vec3(1.0), kante(length((b - vec2(0.0085, 0.0125)) / vec2(1.0, 1.15)) - 0.0066)); w = mix(w, vec3(1.0), 0.75 * kante(length(b - vec2(-0.0085, -0.0105)) - 0.0032));
        c = mix(c, w, a);
        // Lidstrich, geschlossen ein weicher Bogen
        float rand = abs(max(e, lid)) - mix(0.0030, 0.0046, wimpern); rand = max(rand, -(q.y - min(oben, 0.030) + q.x * q.x * 6.0) - 0.014); rand = max(rand, e - 0.004);
        c = mix(c, vec3(0.045, 0.022, 0.022), kante(rand)); if (wimpern > 0.5) c = mix(c, vec3(0.045, 0.022, 0.022), kante(min(strich(q, vec2(0.026, oben - 0.010), vec2(0.043, oben + 0.004), 0.0026), strich(q, vec2(0.031, oben - 0.019), vec2(0.046, oben - 0.010), 0.0022))));
        // Brauen: kraeftig, zur Nase hin dicker, ziehen sich bei Anstrengung zusammen
        vec2 h = q - vec2(0.004 - wut * 0.006, 0.066 + miene.z * 0.016 - wut * 0.013); h.y += (h.x * h.x) * 5.0 - wut * h.x * 0.42 + miene.z * h.x * 0.10 + 0.004; float dick = mix(0.0088, 0.0036, smoothstep(-0.03, 0.04, h.x)) * brauenDick;
        c = mix(c, mix(cHaar * 0.62, vec3(0.05, 0.03, 0.03), 0.25), kante(max(abs(h.y) - dick, abs(h.x) - 0.036)));
        // Mund: von schmal bis zum Jubelschrei
        float bw = mix(0.036, 0.047, clamp(froh, 0.0, 1.0)) * (1.0 - 0.16 * auf), u = clamp(p.x / bw, -1.0, 1.0), my = 1.622 + 0.006 * auf, o1 = my + froh * 0.019 * (u * u - 0.45) + 0.004 * auf, o2 = o1 - (0.004 + auf * 0.047 * mix(1.0, 0.8, froh)) * (1.0 - u * u * u * u); float dx = abs(p.x) - bw;
        float mund = max(dx, max(p.y - o1, o2 - p.y)); vec3 k = vec3(0.16, 0.012, 0.022); k = mix(k, vec3(0.86, 0.20, 0.22), kante(length(vec2(p.x, (p.y - o2 + 0.004) * 1.5)) - 0.021 * auf)); k = mix(k, vec3(0.98), step(0.12, auf) * kante(max(o1 - 0.0125 - p.y, abs(p.x) - bw * 0.86)));
        c = mix(c, c * vec3(0.72, 0.42, 0.40), 0.8 * kante(mund - 0.0045) * step(-0.2, froh)); c = mix(c, k, kante(mund - 0.0008)); c = mix(c, c * 0.62, kante(length(p.xy - vec2(sign(p.x) * bw, my + froh * 0.0105)) - 0.0042));
        return mix(c0, c, step(p.z, -0.045));
      }
      ` + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 c = vColor; float t = floor(vT + 0.5), w = atan(vF.x, -vF.z), aw = abs(w), hinten = step(0.0, vF.z); glanz = 0.0; haerte = 12.0; haut = 0.0; vec3 F = vF;
      if (t < 1.5) { haut = 1.0; glanz = 0.16; haerte = 14.0; if (t > 0.5) c = gesicht(c, F); }
      else if (t < 2.5) {      // Trikot: Seitenteile, Schulterpartie, Muster und Druck
        float zick = abs(fract(F.x * 9.0) - 0.5) * 0.045, reihe = fract((F.y + zick) * 26.0); c = cHemd * (1.0 - 0.10 * step(0.5, reihe) * smoothstep(1.26, 0.96, F.y));
        if (muster > 0.5 && muster < 1.5) c = mix(c, cZwei, kante(abs(F.y - 1.235) - 0.019)); if (muster > 1.5 && muster < 2.5) c = mix(c, cZwei, kante(0.0125 - abs(fract(F.y * 14.0) - 0.5) / 14.0 * 1.0 - 0.004) * step(F.y, 1.33) * step(1.0, F.y));
        if (muster > 3.5 && muster < 4.5 && hinten < 0.5) { float z = F.y + F.x * 0.9 + 0.03 * sign(sin(F.x * 60.0)); c = mix(c, cAkz, kante(abs(z - 1.2) - 0.036)); c = mix(c, cZwei, kante(abs(z - 1.2) - 0.012)); }
        if (muster > 4.5) { float f = 0.055 * abs(sin(F.x * 26.0 + hinten)) + 0.03 * abs(sin(F.x * 47.0 + 1.0)); c = mix(c, cAkz * mix(1.0, 0.55, smoothstep(1.0, 1.18, F.y)), kante(F.y - 1.02 - f)); c = mix(c, cZwei, kante(F.y - 0.965 - f * 0.8)); }
        float seite = abs(aw - 1.5708) - (0.30 - 0.5 * (F.y - 1.1) * (F.y - 1.1) * 6.0); c = mix(c, cZwei, kante(seite)); c = mix(c, cAkz, kante(abs(seite - 0.045) - 0.022));
        float joch = 1.402 + 0.12 * abs(F.x) - F.y; c = mix(c, cZwei, kante(joch)); c = mix(c, cAkz, kante(abs(joch - 0.006) - 0.0028)); c = mix(c, cAkz, kante(F.y - 0.911)); c *= 1.0 - 0.25 * kante(abs(F.y - 0.916) - 0.0012);
        vec2 d = hinten > 0.5 ? vec2(F.x / 0.30 + 0.5, (F.y - 1.075) / 0.30) : muster > 2.5 && muster < 3.5 ? vec2(F.x / 0.19 + 0.5, (F.y - 1.16) / 0.19) : vec2(F.x / 0.062 + 1.75, (F.y - 1.318) / 0.062);      // Zeichen klein auf dem Herzen
        d = clamp(d, 0.004, 0.996); float dr = texture2D(druck, vec2((d.x + (hinten > 0.5 ? 0.0 : 1.0)) * 0.5, d.y)).a; c = mix(c, cZwei, dr);
        glanz = 0.05; }
      else if (t < 3.5) { c = cHemd; c = mix(c, cZwei, kante(F.y - 1.262)); c = mix(c, cAkz, kante(abs(F.y - 1.266) - 0.0045)); float str = abs(F.z + 0.002) - 0.013; c = mix(c, cZwei, kante(str) * step(1.262, F.y)); glanz = 0.05; }
      else if (t < 4.5) { c = cHose; float z = abs(F.z) - 0.020; if (vF.x > 0.1) { c = mix(c, cAkz, kante(z)); c = mix(c, cHose, kante(abs(z + 0.010) - 0.0024)); } c = mix(c, cAkz, kante(F.y - 0.672) * step(F.y, 0.8)); glanz = 0.05; }
      else if (t < 5.5) { c = cHose; c = mix(c, cAkz, kante(F.y - 0.734));  glanz = 0.04; }
      else if (t < 6.5) { c = vec3(0.93, 0.95, 0.98); c = mix(c, cAkz, kante(abs(F.y - 0.247) - 0.0058)); c = mix(c, cHemd, kante(abs(F.y - 0.228) - 0.0042)); }
      else if (t < 7.5) {      // Schuh: Leder, Streifen an der Seite, helle Kappe, Schnuersenkel
        float x = F.x - 0.1; c = cSchuh; float kap2 = F.z + 0.128 + F.y * 0.35 - 0.02; c = mix(c, mix(cSchuh, vec3(1.0), 0.30), kante(kap2)); float str = abs(fract((F.z + F.y * 0.55) * 15.0) - 0.5) / 15.0 - 0.0115; if (F.z > -0.075 && F.z < 0.036 && F.y < 0.112) c = mix(c, vec3(0.97), kante(str));
        c = mix(c, cAkz, kante(0.050 - F.z - (F.y - 0.08) * 0.15)); if (abs(x) < 0.031 && F.z < -0.022 && F.y > 0.103 - (F.z + 0.03) * -0.12) c = mix(cSchuh * 0.55, vec3(0.98), smoothstep(0.30, 0.55, vA)); c = mix(c, cAkz, kante(0.139 - F.y)); glanz = 0.34; haerte = 26.0; }
      else if (t < 8.5) { c = vec3(0.95, 0.96, 0.99); c = mix(c, cAkz, kante(abs(F.y - 0.027 - 0.07 * max(-F.z - 0.12, 0.0)) - 0.0038)); c = mix(c, cAkz * 0.8, kante(F.y - 0.0065)); glanz = 0.12; }
      else if (t < 9.5) { float st = 0.5 + 0.5 * sin(w * 38.0 + F.y * 26.0); c = cHaar * (0.72 + 0.36 * smoothstep(0.35, 0.95, vA) + 0.06 * st); glanz = 0.30; haerte = 9.0; }
      else if (t < 10.5) { c *= 1.0 - 0.05 * step(0.5, fract(F.y * 260.0)); glanz = 0.0; }
      else if (t < 11.5) { glanz = 0.5; haerte = 40.0; }
      else if (t < 12.5) { c = mix(cAkz * 0.35, cAkz * 1.25 + 0.05, smoothstep(1.67, 1.76, F.y)) ; c = mix(c, vec3(1.0), 0.55 * kante(abs(F.y - 1.722 - F.x * 0.5) - 0.0055)); glanz = 1.0; haerte = 60.0; }
      else if (t < 13.5) { glanz = 1.1; haerte = 22.0; c = mix(vec3(0.85, 0.42, 0.04), vec3(1.0, 0.80, 0.22), smoothstep(1.89, 2.0, F.y)); }
      else if (t < 14.5) { glanz = 0.55; haerte = 34.0; }
      else if (t < 15.5) { c *= 0.80 + 0.20 * step(0.22, fract(F.y * 34.0 + atan(F.x, F.z) * 0.159)); }
      else if (t < 16.5) { c = mix(cZwei, cAkz, 0.0); }
      diffuseColor.rgb *= c * mix(0.40, 1.0, smoothstep(0.0, 0.85, vA));`)
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float raw = dot( geometryNormal, directLight.direction ); float dotNL = mix( smoothstep( -0.10, 0.34, raw ) * 0.84, saturate( raw ), 0.42 );'))
      .replace('#include <opaque_fragment>', `
      { vec3 V = normalize(vViewPosition), L = directionalLights[0].direction, H = normalize(L + V); float nl = dot(normal, L), nv = saturate(dot(normal, V)), sp = pow(saturate(dot(normal, H)), haerte);
        // Haut leuchtet an der Lichtgrenze warm durch
        outgoingLight += haut * diffuseColor.rgb * vec3(0.30, 0.07, 0.03) * smoothstep(-0.32, 0.05, nl) * smoothstep(0.42, 0.05, nl);
        if (vT > 8.5 && vT < 9.5) { float q = dot(normalize(cross(normal, vec3(0.0, 0.0, 1.0)) + 1e-4), H); sp = pow(max(1.0 - abs(normal.y - 0.58) * 2.6, 0.0), 2.0) * saturate(nl * 1.6 + 0.35) * smoothstep(0.35, 0.85, vA); outgoingLight += sp * glanz * (cHaar * 2.4 + 0.10); }
        else outgoingLight += sp * glanz * step(0.0, nl) * vec3(1.0, 0.97, 0.92);
        // Zwei farbige Kantenlichter aus dem Stadion: kuehl von links, warm von rechts
        float rim = pow(1.0 - nv, 2.6) * smoothstep(0.1, 0.7, vA); outgoingLight += rim * mix(vec3(0.30, 0.72, 1.35), vec3(1.30, 0.74, 0.52), smoothstep(-0.35, 0.35, normal.x)) * (0.45 + 0.55 * saturate(normal.y + 0.35)) * 0.80;
        outgoingLight *= mix(0.86, 1.0, smoothstep(0.0, 0.5, vH)); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'figur2'; return m;
}
