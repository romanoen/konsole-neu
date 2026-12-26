// Leichte Grafik fuer Fernseher. Gleiches Bild, aber fast ohne Rechnen pro Bildpunkt:
// Licht wird pro Eckpunkt bestimmt, Farben werden fertig aus der Textur gelesen.
// Von Hand umschalten: ?grafik=leicht oder ?grafik=voll an die Adresse haengen.
const THREE = window.THREE;

const wahl = new URLSearchParams(location.search).get('grafik');
export const LEICHT = wahl ? wahl === 'leicht' : /SMART-TV|SmartTV|Tizen|Web0S|WebOS|BRAVIA|AFT[A-Z]|Android TV|GoogleTV|HbbTV/i.test(navigator.userAgent);

// 1, waehrend die Videowand gefilmt wird. Die braucht lineare Farben.
export const film = { value: 0 };

const SRGB = `uniform float film;
  vec3 zeig(vec3 c){ c = clamp(c, 0.0, 1.0); return film > 0.5 ? c : mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }`;
// Dieselben zwei Lampen wie in grafik.js, schon durch Pi geteilt
const LICHT = `
  vec3 himmel(float y){ return mix(vec3(0.347, 0.687, 0.527), vec3(1.0), y * 0.5 + 0.5) * 0.557; }
  const vec3 SONNE = vec3(-0.3558, 0.6607, 0.6607); const vec3 WARM = vec3(0.732, 0.659, 0.526);`;

// Arena und Moebel: eine Farbe fuer die Vorderseite, eine fuer die Rueckseite
export function bemalt() {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { film },
    vertexShader: `${SRGB}${LICHT} attribute vec3 color; varying mediump vec3 v, r;
      void main(){ vec3 n = normalize(mat3(modelMatrix) * normal); float d = dot(n, SONNE);
        v = zeig(color * (himmel(n.y) + WARM * max(d, 0.0))); r = zeig(color * (himmel(-n.y) + WARM * max(-d, 0.0)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying mediump vec3 v, r; void main(){ gl_FragColor = vec4(gl_FrontFacing ? v : r, 1.0); }' });
}

// Textur ohne Umrechnung direkt auf den Schirm
export function bild(map, opts = {}) {
  if (!map.isRenderTargetTexture) { map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; }
  return new THREE.ShaderMaterial({ ...opts, uniforms: { map: { value: map }, film, versatz: { value: map.offset } },
    vertexShader: 'uniform vec2 versatz; varying vec2 u; void main(){ u = uv + versatz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float film; varying vec2 u; void main(){ mediump vec4 c = texture2D(map, u); if (film > 0.5) c.rgb *= c.rgb; gl_FragColor = c; }' });
}

// Spielfigur: Comic-Licht und heller Rand pro Eckpunkt
export function figurMaterial(map) {
  map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true;
  return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, film },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      ${SRGB}${LICHT} attribute vec3 color; varying vec2 u; varying mediump vec3 v;
      void main(){ u = uv;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0); vec3 n = normalize(mat3(modelMatrix) * objectNormal);
        float raw = dot(n, SONNE), l = mix(smoothstep(-0.12, 0.30, raw) * 0.82, clamp(raw, 0.0, 1.0), 0.35);
        float rand = pow(1.0 - clamp(dot(n, normalize(cameraPosition - w.xyz)), 0.0, 1.0), 3.0);
        v = zeig(color * (himmel(n.y) + WARM * l) + rand * vec3(0.75, 0.95, 1.0) * clamp(n.y * 0.6 + 0.4, 0.0, 1.0) * 0.35);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: 'uniform sampler2D map; uniform float film; varying vec2 u; varying mediump vec3 v; void main(){ mediump vec3 c = texture2D(map, u).rgb; if (film > 0.5) c *= c; gl_FragColor = vec4(c * v, 1.0); }' });
}
