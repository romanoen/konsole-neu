// Light and night sky.
import { LIGHTWEIGHT, picture } from '../light.js';
import { camera, far, renderer, scene } from './base.js';

/* ---------- Light, sky ---------- */
export const skylight = new THREE.HemisphereLight(0xdfeaff, 0x5d86a8, 1.7),
  tide = new THREE.DirectionalLight(0xfff8ec, 2.55);
tide.position.set(-6, 16, 11); // Floodlight: white from above, blue out of the shadows
for (const l of [skylight, tide]) {
  l.layers.enableAll();
  scene.add(l);
}
export const time = { value: 0 };
const sky = far(
  new THREE.Mesh(
    new THREE.SphereGeometry(180, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { t: time },
      vertexShader:
        'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform float t;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){ vec3 n = normalize(d); if (n.y < 0.0) { gl_FragColor = vec4(0.010, 0.016, 0.055, 1.0); return; } float y = max(n.y, 0.0), a = atan(n.x, -n.z);
      vec3 c = mix(vec3(0.80, 0.34, 0.24), vec3(0.34, 0.12, 0.40), smoothstep(0.03, 0.15, y)); c = mix(c, vec3(0.08, 0.08, 0.33), smoothstep(0.12, 0.27, y)); c = mix(c, vec3(0.025, 0.035, 0.16), smoothstep(0.34, 0.8, y));
      vec2 q = vec2(a * 3.6 + t * 0.008, y * 9.0); float f = n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.28 + n2(q * 4.3 + 9.0) * 0.17;
      c = mix(c, mix(vec3(0.30, 0.10, 0.32), vec3(0.16, 0.12, 0.40), smoothstep(0.08, 0.30, y)), smoothstep(0.42, 0.62, f) * 0.75); vec2 g = vec2(a * 60.0, y * 90.0); c += step(0.985, h(floor(g))) * smoothstep(0.4, 0.05, length(fract(g) - 0.5)) * smoothstep(0.28, 0.6, y) * 0.8; gl_FragColor = vec4(c, 1.0); }`,
    }),
  ),
);
sky.renderOrder = -10;
if (!LIGHTWEIGHT) {
  // Compute gradient and clouds once, that saves battery. Only the stars are still made per pixel, otherwise they would be blurry.
  const rt = new THREE.WebGLRenderTarget(1024, 512, { depthBuffer: false }),
    S = new THREE.Scene(),
    alt = sky.material,
    stars = 'vec2 g = vec2(a * 60.0, y * 90.0);',
    [front, rear] = alt.fragmentShader.split(stars);
  const q = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 k; void main(){ k = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader:
        front
          .replace('varying vec3 d;', 'varying vec2 k;')
          .replace(/vec3 n = normalize\(d\);.*?a = atan\(n\.x, -n\.z\);/, 'float y = k.y, a = (k.x - 0.5) * 6.28318;') +
        ' gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  q.frustumCulled = false;
  S.add(q);
  renderer.setRenderTarget(rt);
  renderer.render(S, camera);
  renderer.setRenderTarget(null);
  q.geometry.dispose();
  q.material.dispose();
  sky.material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { clouds: { value: rt.texture } },
    vertexShader: alt.vertexShader,
    fragmentShader: `varying vec3 d; uniform sampler2D clouds; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    void main(){ vec3 n = normalize(d); if (n.y < 0.0) { gl_FragColor = vec4(0.010, 0.016, 0.055, 1.0); return; } float y = n.y, a = atan(n.x, -n.z); vec3 c = texture2D(clouds, vec2(a / 6.28318 + 0.5, y)).rgb; ${stars}${rear}`,
  });
  alt.dispose();
}
if (LIGHTWEIGHT) {
  // Compute the clouds once, afterwards they are just an image, and draw them last
  const rt = new THREE.WebGLRenderTarget(1024, 256, { wrapS: THREE.RepeatWrapping, depthBuffer: false }),
    S = new THREE.Scene(),
    alt = sky.material;
  const q = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: alt.uniforms,
      vertexShader: 'varying vec2 k; void main(){ k = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: alt.fragmentShader
        .replace('varying vec3 d;', 'varying vec2 k;')
        .replace(
          'vec3 n = normalize(d); float y = max(n.y, 0.0), a = atan(n.x, -n.z);',
          'float y = k.y, a = (k.x - 0.5) * 6.28318;',
        ),
    }),
  );
  q.frustumCulled = false;
  S.add(q);
  renderer.setRenderTarget(rt);
  renderer.render(S, camera);
  renderer.setRenderTarget(null);
  q.geometry.dispose();
  q.material.dispose();
  const g = (sky.geometry = new THREE.SphereGeometry(180, 48, 24)),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.25 - uv.getX(i), Math.max(0, p.getY(i) / 180));
  sky.material = picture(rt.texture, { side: THREE.BackSide, depthWrite: false });
  sky.renderOrder = 10;
}

export const crowdU = {
  t: time,
  cheer: { value: 0 },
  map: { value: null },
  blue: { value: 0 },
  red: { value: 0 },
  beatLoop: { value: -1 },
  wave: { value: -1 },
}; // blue, red: how loud the two groups of fans are
