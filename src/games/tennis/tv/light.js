// Lightweight graphics for the TV. Same picture, but almost no work per pixel:
// light is computed per vertex, colors are read ready-made from the texture.
// To switch by hand, add ?graphics=light or ?graphics=full to the address.

const choice = new URLSearchParams(location.search).get('graphics');
export const LIGHTWEIGHT = choice
  ? choice === 'light'
  : /SMART-TV|SmartTV|Tizen|Web0S|WebOS|BRAVIA|AFT[A-Z]|Android TV|GoogleTV|HbbTV/i.test(navigator.userAgent);

// 1 while the video wall is being filmed. It needs linear colors.
export const clipFilm = { value: 0 };

const SRGB = `uniform float clipFilm;
  vec3 showAt(vec3 c){ c = clamp(c, 0.0, 1.0); return clipFilm > 0.5 ? c : mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }`;
// The same two lamps as in graphics.js, already divided by pi
const LIGHT = `
  vec3 sky(float y){ return mix(vec3(0.347, 0.687, 0.527), vec3(1.0), y * 0.5 + 0.5) * 0.557; }
  const vec3 SUN = vec3(-0.3558, 0.6607, 0.6607); const vec3 WARM = vec3(0.732, 0.659, 0.526);`;

// Arena and furniture: one color for the front, one for the back
export function painted() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { clipFilm },
    vertexShader: `${SRGB}${LIGHT} attribute vec3 color; varying mediump vec3 v, r;
      void main(){ vec3 n = normalize(mat3(modelMatrix) * normal); float d = dot(n, SUN);
        v = showAt(color * (sky(n.y) + WARM * max(d, 0.0))); r = showAt(color * (sky(-n.y) + WARM * max(-d, 0.0)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying mediump vec3 v, r; void main(){ gl_FragColor = vec4(gl_FrontFacing ? v : r, 1.0); }',
  });
}

// Texture straight to the screen without conversion
export function picture(map, opts = {}) {
  if (!map.isRenderTargetTexture) {
    map.colorSpace = THREE.NoColorSpace;
    map.needsUpdate = true;
  }
  return new THREE.ShaderMaterial({
    ...opts,
    uniforms: { map: { value: map }, clipFilm, offsetOf: { value: map.offset } },
    vertexShader:
      'uniform vec2 offsetOf; varying vec2 u; void main(){ u = uv + offsetOf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'uniform sampler2D map; uniform float clipFilm; varying vec2 u; void main(){ mediump vec4 c = texture2D(map, u); if (clipFilm > 0.5) c.rgb *= c.rgb; gl_FragColor = c; }',
  });
}

// Figure: comic light and a bright rim per vertex
export function figureMaterial(map) {
  map.colorSpace = THREE.NoColorSpace;
  map.needsUpdate = true;
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, clipFilm },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      ${SRGB}${LIGHT} attribute vec3 color; varying vec2 u; varying mediump vec3 v;
      void main(){ u = uv;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0); vec3 n = normalize(mat3(modelMatrix) * objectNormal);
        float raw = dot(n, SUN), l = mix(smoothstep(-0.12, 0.30, raw) * 0.82, clamp(raw, 0.0, 1.0), 0.35);
        float rim = pow(1.0 - clamp(dot(n, normalize(cameraPosition - w.xyz)), 0.0, 1.0), 3.0);
        v = showAt(color * (sky(n.y) + WARM * l) + rim * vec3(0.75, 0.95, 1.0) * clamp(n.y * 0.6 + 0.4, 0.0, 1.0) * 0.35);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader:
      'uniform sampler2D map; uniform float clipFilm; varying vec2 u; varying mediump vec3 v; void main(){ mediump vec3 c = texture2D(map, u).rgb; if (clipFilm > 0.5) c *= c; gl_FragColor = vec4(c * v, 1.0); }',
  });
}
