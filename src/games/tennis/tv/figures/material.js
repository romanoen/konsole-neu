// The material of the figures: fabric, skin, leather and hair in one draw call. Every point knows its part (ID) and its position on the
// unbent body, from that the shader makes patterns, seams and the face, crisp at any size.

export const ID = {
  skinTone: 0,
  head: 1,
  jersey: 2,
  sleeve: 3,
  pants: 4,
  rock: 5,
  sock: 6,
  shoeOf: 7,
  sole: 8,
  hairColor: 9,
  fabric: 10,
  plasticMat: 11,
  glass: 12,
  gold: 13,
  frameHit: 14,
  grasp: 15,
  collar: 16,
  cushion: 17,
};

export function clothing(o) {
  // on the left the back with name and number, on the right the emblem on the chest
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  const name = String(o.name || '')
      .toUpperCase()
      .slice(0, 11),
    S = '"Avenir Next Condensed", "Arial Narrow", Arial';
  let k = 52;
  do g.font = `900 ${k}px ${S}`;
  while (g.measureText(name).width > 236 && k-- > 18);
  g.fillText(name, 128, 54);
  g.font = `italic 900 190px ${S}`;
  g.fillText(o.no, 122, 224);
  g.save();
  g.translate(384, 128);
  if (o.pattern === 3) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 46 : 108,
        a = (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  } else {
    g.beginPath();
    g.arc(0, 0, 84, 0, 7);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 15;
    g.beginPath();
    g.arc(-104, 0, 84, -0.95, 0.95);
    g.stroke();
    g.beginPath();
    g.arc(104, 0, 84, Math.PI - 0.95, Math.PI + 0.95);
    g.stroke();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

const tint = (h) => new THREE.Color(h);
export function figuresMaterial(o, face) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }),
    U = {
      pressure: { value: clothing(o) },
      cShirt: { value: tint(o.shirt) },
      cSecond: { value: tint(o.twoUp) },
      cAccent: { value: tint(o.accent) },
      cPants: { value: tint(o.bottom) },
      cShoe: { value: tint(o.shoe) },
      cSkin: { value: tint(o.skin) },
      cHair: { value: tint(o.hair) },
      cIris: { value: tint(o.eyes) },
      pattern: { value: o.pattern ?? 0 },
      lashes: { value: o.lashes ? 1 : 0 },
      browThickness: { value: o.brows ?? 1 },
      ...face,
    };
  m.pressure = U.pressure.value;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader =
      `attribute vec3 form; attribute vec2 kind; varying vec3 vF; varying float vT; varying float vA; varying float vH;\n` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vF = form; vT = kind.x; vA = kind.y; vH = position.y;',
      );
    s.fragmentShader =
      `uniform sampler2D pressure; uniform vec3 cShirt, cSecond, cAccent, cPants, cShoe, cSkin, cHair, cIris; uniform float pattern, lashes, browThickness; uniform vec4 gaze, expression; varying vec3 vF; varying float vT; varying float vA; varying float vH;
      float sheen, hardness, skinTone;
      float edgeOf(float d){ float w = fwidth(d) * 0.75 + 1e-5; return smoothstep(w, -w, d); }
      float stroke(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)) - r; }
      vec3 face(vec3 c, vec3 p){
        // Lips, cheeks and warm ears
        vec2 q = vec2(abs(p.x) - 0.072, p.y - 1.706) * 0.86; float s = p.x < 0.0 ? -1.0 : 1.0; vec3 red = mix(c, c * vec3(1.12, 0.62, 0.56), 0.9);
        c = mix(c, red, 0.42 * smoothstep(0.045, 0.0, length((q - vec2(0.026, -0.058)) * vec2(1.0, 1.25)))); c = mix(c, red, 0.30 * smoothstep(0.024, 0.0, length(p.xy - vec2(0.0, 1.666)))); c = mix(c, red, 0.35 * smoothstep(0.17, 0.19, abs(p.x)));
        vec3 c0 = c;
        float shut = gaze.z, rage = expression.w, serve = expression.x, happy = expression.y;
        // Eye: white, iris, pupil, highlight. The lid cuts in from above, while laughing the cheek pushes from below.
        vec2 R = vec2(0.0345, 0.0435); float e = (length(q / R) - 1.0) * 0.036, above = mix(0.034, -0.030, shut) - rage * (0.016 - q.x * 0.42) , below = -0.05 + 0.030 * max(happy - 0.55, 0.0) * 2.0;
        float lid = q.y - above + q.x * q.x * 6.0, open = max(max(e, lid), below - q.y - q.x * q.x * 5.0), a = edgeOf(open);
        c = mix(c, c * vec3(0.80, 0.66, 0.62), 0.55 * smoothstep(0.012, 0.0, e) * (1.0 - a));      // Eye socket
        vec2 b = vec2((q.x * s) - gaze.x * 0.0125, q.y + 0.001 - gaze.y * 0.012); vec2 bi = b / vec2(1.0, 1.16);
        vec3 w = vec3(0.97, 0.975, 1.0) * (0.70 + 0.30 * smoothstep(0.026, -0.010, q.y)); float r = length(bi);
        vec3 iris = cIris * (0.55 + 1.15 * smoothstep(0.012, -0.018, bi.y)) + 0.10 * smoothstep(0.012, 0.021, r) ; iris = mix(iris, cIris * 0.18, smoothstep(0.0185, 0.0225, r));
        w = mix(w, iris, edgeOf(r - 0.0228)); w = mix(w, vec3(0.012, 0.010, 0.016), edgeOf(r - 0.0112)); 
        w = mix(w, vec3(1.0), edgeOf(length((b - vec2(0.0085, 0.0125)) / vec2(1.0, 1.15)) - 0.0066)); w = mix(w, vec3(1.0), 0.75 * edgeOf(length(b - vec2(-0.0085, -0.0105)) - 0.0032));
        c = mix(c, w, a);
        // Eyeliner, a soft curve when closed
        float liner = abs(max(e, lid)) - mix(0.0030, 0.0046, lashes); liner = max(liner, -(q.y - min(above, 0.030) + q.x * q.x * 6.0) - 0.014); liner = max(liner, e - 0.004);
        c = mix(c, vec3(0.045, 0.022, 0.022), edgeOf(liner)); if (lashes > 0.5) c = mix(c, vec3(0.045, 0.022, 0.022), edgeOf(min(stroke(q, vec2(0.026, above - 0.010), vec2(0.043, above + 0.004), 0.0026), stroke(q, vec2(0.031, above - 0.019), vec2(0.046, above - 0.010), 0.0022))));
        // Brows: strong, thicker towards the nose, drawn together with effort
        vec2 h = q - vec2(0.004 - rage * 0.006, 0.066 + expression.z * 0.016 - rage * 0.013); h.y += (h.x * h.x) * 5.0 - rage * h.x * 0.42 + expression.z * h.x * 0.10 + 0.004; float thick = mix(0.0088, 0.0036, smoothstep(-0.03, 0.04, h.x)) * browThickness;
        c = mix(c, mix(cHair * 0.62, vec3(0.05, 0.03, 0.03), 0.25), edgeOf(max(abs(h.y) - thick, abs(h.x) - 0.036)));
        // Mouth: from narrow to a shout of joy
        float bw = mix(0.036, 0.047, clamp(happy, 0.0, 1.0)) * (1.0 - 0.16 * serve), u = clamp(p.x / bw, -1.0, 1.0), my = 1.622 + 0.006 * serve, o1 = my + happy * 0.019 * (u * u - 0.45) + 0.004 * serve, o2 = o1 - (0.004 + serve * 0.047 * mix(1.0, 0.8, happy)) * (1.0 - u * u * u * u); float dx = abs(p.x) - bw;
        float mouth = max(dx, max(p.y - o1, o2 - p.y)); vec3 k = vec3(0.16, 0.012, 0.022); k = mix(k, vec3(0.86, 0.20, 0.22), edgeOf(length(vec2(p.x, (p.y - o2 + 0.004) * 1.5)) - 0.021 * serve)); k = mix(k, vec3(0.98), step(0.12, serve) * edgeOf(max(o1 - 0.0125 - p.y, abs(p.x) - bw * 0.86)));
        c = mix(c, c * vec3(0.72, 0.42, 0.40), 0.8 * edgeOf(mouth - 0.0045) * step(-0.2, happy)); c = mix(c, k, edgeOf(mouth - 0.0008)); c = mix(c, c * 0.62, edgeOf(length(p.xy - vec2(sign(p.x) * bw, my + happy * 0.0105)) - 0.0042));
        return mix(c0, c, step(p.z, -0.045));
      }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      vec3 c = vColor; float t = floor(vT + 0.5), w = atan(vF.x, -vF.z), aw = abs(w), rear = step(0.0, vF.z); sheen = 0.0; hardness = 12.0; skinTone = 0.0; vec3 F = vF;
      if (t < 1.5) { skinTone = 1.0; sheen = 0.16; hardness = 14.0; if (t > 0.5) c = face(c, F); }
      else if (t < 2.5) {      // Jersey: side panels, shoulders, pattern and print
        float zigzag = abs(fract(F.x * 9.0) - 0.5) * 0.045, row = fract((F.y + zigzag) * 26.0); c = cShirt * (1.0 - 0.10 * step(0.5, row) * smoothstep(1.26, 0.96, F.y));
        if (pattern > 0.5 && pattern < 1.5) c = mix(c, cSecond, edgeOf(abs(F.y - 1.235) - 0.019)); if (pattern > 1.5 && pattern < 2.5) c = mix(c, cSecond, edgeOf(0.0125 - abs(fract(F.y * 14.0) - 0.5) / 14.0 * 1.0 - 0.004) * step(F.y, 1.33) * step(1.0, F.y));
        if (pattern > 3.5 && pattern < 4.5 && rear < 0.5) { float z = F.y + F.x * 0.9 + 0.03 * sign(sin(F.x * 60.0)); c = mix(c, cAccent, edgeOf(abs(z - 1.2) - 0.036)); c = mix(c, cSecond, edgeOf(abs(z - 1.2) - 0.012)); }
        if (pattern > 4.5) { float f = 0.055 * abs(sin(F.x * 26.0 + rear)) + 0.03 * abs(sin(F.x * 47.0 + 1.0)); c = mix(c, cAccent * mix(1.0, 0.55, smoothstep(1.0, 1.18, F.y)), edgeOf(F.y - 1.02 - f)); c = mix(c, cSecond, edgeOf(F.y - 0.965 - f * 0.8)); }
        float side = abs(aw - 1.5708) - (0.30 - 0.5 * (F.y - 1.1) * (F.y - 1.1) * 6.0); c = mix(c, cSecond, edgeOf(side)); c = mix(c, cAccent, edgeOf(abs(side - 0.045) - 0.022));
        float yoke = 1.402 + 0.12 * abs(F.x) - F.y; c = mix(c, cSecond, edgeOf(yoke)); c = mix(c, cAccent, edgeOf(abs(yoke - 0.006) - 0.0028)); c = mix(c, cAccent, edgeOf(F.y - 0.911)); c *= 1.0 - 0.25 * edgeOf(abs(F.y - 0.916) - 0.0012);
        vec2 d = rear > 0.5 ? vec2(F.x / 0.30 + 0.5, (F.y - 1.075) / 0.30) : pattern > 2.5 && pattern < 3.5 ? vec2(F.x / 0.19 + 0.5, (F.y - 1.16) / 0.19) : vec2(F.x / 0.062 + 1.75, (F.y - 1.318) / 0.062);      // small emblem on the heart
        d = clamp(d, 0.004, 0.996); float dr = texture2D(pressure, vec2((d.x + (rear > 0.5 ? 0.0 : 1.0)) * 0.5, d.y)).a; c = mix(c, cSecond, dr);
        sheen = 0.05; }
      else if (t < 3.5) { c = cShirt; c = mix(c, cSecond, edgeOf(F.y - 1.262)); c = mix(c, cAccent, edgeOf(abs(F.y - 1.266) - 0.0045)); float stripe = abs(F.z + 0.002) - 0.013; c = mix(c, cSecond, edgeOf(stripe) * step(1.262, F.y)); sheen = 0.05; }
      else if (t < 4.5) { c = cPants; float z = abs(F.z) - 0.020; if (vF.x > 0.1) { c = mix(c, cAccent, edgeOf(z)); c = mix(c, cPants, edgeOf(abs(z + 0.010) - 0.0024)); } c = mix(c, cAccent, edgeOf(F.y - 0.672) * step(F.y, 0.8)); sheen = 0.05; }
      else if (t < 5.5) { c = cPants; c = mix(c, cAccent, edgeOf(F.y - 0.734));  sheen = 0.04; }
      else if (t < 6.5) { c = vec3(0.93, 0.95, 0.98); c = mix(c, cAccent, edgeOf(abs(F.y - 0.247) - 0.0058)); c = mix(c, cShirt, edgeOf(abs(F.y - 0.228) - 0.0042)); }
      else if (t < 7.5) {      // Shoe: leather, stripes on the side, bright toe cap, laces
        float x = F.x - 0.1; c = cShoe; float toe = F.z + 0.128 + F.y * 0.35 - 0.02; c = mix(c, mix(cShoe, vec3(1.0), 0.30), edgeOf(toe)); float stripe = abs(fract((F.z + F.y * 0.55) * 15.0) - 0.5) / 15.0 - 0.0115; if (F.z > -0.075 && F.z < 0.036 && F.y < 0.112) c = mix(c, vec3(0.97), edgeOf(stripe));
        c = mix(c, cAccent, edgeOf(0.050 - F.z - (F.y - 0.08) * 0.15)); if (abs(x) < 0.031 && F.z < -0.022 && F.y > 0.103 - (F.z + 0.03) * -0.12) c = mix(cShoe * 0.55, vec3(0.98), smoothstep(0.30, 0.55, vA)); c = mix(c, cAccent, edgeOf(0.139 - F.y)); sheen = 0.34; hardness = 26.0; }
      else if (t < 8.5) { c = vec3(0.95, 0.96, 0.99); c = mix(c, cAccent, edgeOf(abs(F.y - 0.027 - 0.07 * max(-F.z - 0.12, 0.0)) - 0.0038)); c = mix(c, cAccent * 0.8, edgeOf(F.y - 0.0065)); sheen = 0.12; }
      else if (t < 9.5) { float st = 0.5 + 0.5 * sin(w * 38.0 + F.y * 26.0); c = cHair * (0.72 + 0.36 * smoothstep(0.35, 0.95, vA) + 0.06 * st); sheen = 0.30; hardness = 9.0; }
      else if (t < 10.5) { c *= 1.0 - 0.05 * step(0.5, fract(F.y * 260.0)); sheen = 0.0; }
      else if (t < 11.5) { sheen = 0.5; hardness = 40.0; }
      else if (t < 12.5) { c = mix(cAccent * 0.35, cAccent * 1.25 + 0.05, smoothstep(1.67, 1.76, F.y)) ; c = mix(c, vec3(1.0), 0.55 * edgeOf(abs(F.y - 1.722 - F.x * 0.5) - 0.0055)); sheen = 1.0; hardness = 60.0; }
      else if (t < 13.5) { sheen = 1.1; hardness = 22.0; c = mix(vec3(0.85, 0.42, 0.04), vec3(1.0, 0.80, 0.22), smoothstep(1.89, 2.0, F.y)); }
      else if (t < 14.5) { sheen = 0.55; hardness = 34.0; }
      else if (t < 15.5) { c *= 0.80 + 0.20 * step(0.22, fract(F.y * 34.0 + atan(F.x, F.z) * 0.159)); }
      else if (t < 16.5) { c = mix(cSecond, cAccent, 0.0); }
      diffuseColor.rgb *= c * mix(0.40, 1.0, smoothstep(0.0, 0.85, vA));`,
        )
        .replace(
          '#include <lights_lambert_pars_fragment>',
          THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
            'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
            'float raw = dot( geometryNormal, directLight.direction ); float dotNL = mix( smoothstep( -0.10, 0.34, raw ) * 0.84, saturate( raw ), 0.42 );',
          ),
        )
        .replace(
          '#include <opaque_fragment>',
          `
      { vec3 V = normalize(vViewPosition), L = directionalLights[0].direction, H = normalize(L + V); float nl = dot(normal, L), nv = saturate(dot(normal, V)), sp = pow(saturate(dot(normal, H)), hardness);
        // Skin glows warmly at the edge of the light
        outgoingLight += skinTone * diffuseColor.rgb * vec3(0.30, 0.07, 0.03) * smoothstep(-0.32, 0.05, nl) * smoothstep(0.42, 0.05, nl);
        if (vT > 8.5 && vT < 9.5) { float q = dot(normalize(cross(normal, vec3(0.0, 0.0, 1.0)) + 1e-4), H); sp = pow(max(1.0 - abs(normal.y - 0.58) * 2.6, 0.0), 2.0) * saturate(nl * 1.6 + 0.35) * smoothstep(0.35, 0.85, vA); outgoingLight += sp * sheen * (cHair * 2.4 + 0.10); }
        else outgoingLight += sp * sheen * step(0.0, nl) * vec3(1.0, 0.97, 0.92);
        // Two colored rim lights from the stadium: cool from the left, warm from the right
        float rim = pow(1.0 - nv, 2.6) * smoothstep(0.1, 0.7, vA); outgoingLight += rim * mix(vec3(0.30, 0.72, 1.35), vec3(1.30, 0.74, 0.52), smoothstep(-0.35, 0.35, normal.x)) * (0.45 + 0.55 * saturate(normal.y + 0.35)) * 0.80;
        outgoingLight *= mix(0.86, 1.0, smoothstep(0.0, 0.5, vH)); }
      #include <opaque_fragment>`,
        );
  };
  m.customProgramCacheKey = () => 'figure2';
  return m;
}
