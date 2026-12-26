import { t } from '@console/i18n';
import { stage, api } from '@console/game';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildWorld, V, clamp, lerp, damp, smooth, rnd } from './world.js';
import { Resident, GhostHand } from './people.js';
import { Burglar, NAME } from './burglar.js';
import { Tone } from './audio.js';
import LIST from '../assets/audio/voices.json';
import { loadAudioPack } from '@console/audio';
import './ui.js';
/* global stage, api */

// Started as a separate prototype. Here it plays on the console, which handles network, QR code and connection.
// While the house is being built there is only the title page.
let dead = false,
  H = null;
// Do not compute lamps for pixels they cannot reach. Looks the same and saves a lot of time on the phone.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(\n\s*)(RE_Direct\( directLight)/g,
  '$1if ( directLight.visible ) $2',
);
const timer = window.HAUNTED_CLOCK || (() => {});
async function house() {
  timer('start');

  const $ = (s) => stage.querySelector(s) || document.createElement('i'),
    player = () => api.players(),
    who = (id) => player().find((p) => p.id === id);
  const DIVISIONS = [
    [['poltergeist', 'shadowOf', 'voice', 'puppet']],
    [
      ['poltergeist', 'shadowOf'],
      ['voice', 'puppet'],
    ],
    [['poltergeist'], ['shadowOf'], ['voice', 'puppet']],
    [['poltergeist'], ['shadowOf'], ['voice'], ['puppet']],
  ];

  /* ================= Picture ================= */
  const cv = $('#haunted-image'),
    ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFShadowMap;
  ren.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020305);
  scene.fog = new THREE.FogExp2(0x05080c, 0.022);
  const cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 40);
  const CAM = V(0, 2.15, 9.1),
    KZ = V(0, 1.42, -0.8);
  cam.position.copy(CAM);
  cam.lookAt(KZ);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }),
    comp = new EffectComposer(ren, rt);
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.55, 0.75, 0.8);
  comp.addPass(bloom);
  const clip = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      t: { value: 0 },
      s: { value: 0 },
      u: { value: 0 },
      px: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
    },
    vertexShader: 'varying vec2 u_;void main(){u_=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u_;uniform sampler2D tDiffuse;uniform float t,s,u;uniform vec2 px;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  // Smooth the edges (FXAA): on the phone it costs a fraction of multisampling
  vec3 T(vec2 p){return min(texture2D(tDiffuse,p).rgb,vec3(6.));}float L(vec3 c){float l=dot(c,vec3(.3,.59,.11));return sqrt(l/(l+.35));}
  vec3 smoothed(vec2 p,vec3 m){float a=L(T(p+px*vec2(-1.,-1.))),b=L(T(p+px*vec2(1.,-1.))),c=L(T(p+px*vec2(-1.,1.))),d=L(T(p+px)),e=L(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.1))return m;
  vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d));r=clamp(r/(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*px;vec3 x=.5*(T(p-r/6.)+T(p+r/6.)),y=x*.5+.25*(T(p-r*.5)+T(p+r*.5));float l=L(y);return l<lo||l>hi?x:y;}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=u_-.5;float r=dot(c*vec2(1.,.8),c*vec2(1.,.8));vec2 p=u_-c*r*(.02+s*.05);vec2 d=c*(.0012+.006*s+.0016*u)*(1.+r*5.);
  vec3 m=T(p),o=max(smoothed(p,m)+vec3(T(p+d).r-m.r,0.,T(p-d).b-m.b),0.);o=aces(o*1.38);float l=dot(o,vec3(.3,.59,.11));o=mix(vec3(l)*vec3(.93,.99,1.05),o,.93-.35*u);
  o*=smoothstep(.62+.1*(1.-u),.06,r*(1.35+.7*u+s*.6));o=pow(max(o,0.),vec3(1./2.2));o+=(h(u_*vec2(917.,731.)+fract(t)*13.)-.5)*(.045+.03*u);gl_FragColor=vec4(o,1.);}`,
  });
  clip.renderToScreen = true;
  comp.addPass(clip);
  let qual = Math.min(devicePixelRatio || 1, 1.75, Math.max(1, 1920 / innerWidth));
  function onResize() {
    const w = innerWidth,
      h = innerHeight;
    ren.setPixelRatio(qual);
    ren.setSize(w, h, false);
    comp.setPixelRatio(qual);
    comp.setSize(w, h);
    bloom.setSize((w * qual) / 2, (h * qual) / 2);
    clip.uniforms.px.value.set(1 / (w * qual), 1 / (h * qual));
    cam.aspect = w / h;
    cam.fov =
      w / h > 1.7
        ? 36
        : clamp((2 * Math.atan((Math.tan((18 * Math.PI) / 180) * 1.7778) / (w / h)) * 180) / Math.PI, 36, 78);
    cam.updateProjectionMatrix();
  }
  onResize();

  /* ================= Network ================= */
  const sendAll = (id, m) => {
    if (!dead) api.sendToPhone({ type: 't', z: m }, id);
  };
  const S = {
    phase: 'lobby',
    ghosts: new Map(),
    people: [],
    time: 0,
    sentenceUntil: 0,
    showAll: 0,
    u: 0,
    shake: 0,
    dollLives: 0,
    paintingLives: 0,
    best: null,
    scareCount: {},
    afterMatch: [],
  };
  const sound = (S.sound = new Tone(sendAll));
  sound.seats = () => [...S.ghosts.values()].filter((g) => g.id !== 'self' && g.connected); // the host hears everything from the TV: their phone plays no sound of its own while AirPlay is running
  timer('picture');
  const W = (S.W = await buildWorld(scene));
  timer('world');
  W.sound = (n, o, l, who) => sound.playing(n, who || o, l);
  W.event = (a, o, s, P) => S.people.forEach((e) => e.remembers(a, o, s, null, P));
  const olds = new Resident(W);
  function newGhost(id) {
    const p = who(id);
    if (!p) return null;
    const g = {
      id,
      tint: p.tint,
      fname: p.name,
      x: 0,
      y: 0,
      sx: 0,
      sy: 0,
      roll: 0,
      sr: 0,
      below: 0,
      depthOf: 0,
      ear: 0,
      seat: 0,
      roles: [],
      hand: new GhostHand(W, p.tint),
      haltAt: null,
      scorch: 0,
      light: 0,
      pos: V(0, 1, 1),
      scare: 0,
      thinkT: 0,
      connected: true,
      inside: true,
      loadScript: 0,
      lockUntil: 0,
    };
    S.ghosts.set(id, g);
    return g;
  }
  function receive(id, m) {
    if (m[0] === 'p') return sendAll(id, ['P', m[1], performance.now()]);
    const g = S.ghosts.get(id);
    if (!g) return;
    if (m[0] === 'hello') {
      g.seat = clamp(+m[1] || 0, -1, 1);
      g.isNew = false;
      return role(g);
    }
    if (m[0] === 's') {
      g.x = clamp(+m[1] || 0, -1, 1);
      g.y = clamp(+m[2] || 0, -1, 1);
      g.roll = +m[3] || 0;
      g.below = m[4] ? 1 : 0;
      g.depthOf = clamp(+m[5] || 0, -3, 3);
      g.ear = m[6] ? 1 : 0;
    }
  }
  // Who belongs to the round? The console knows, here everybody gets a ghost hand.
  function roster() {
    let different = false;
    for (const g of [...S.ghosts.values()]) {
      const p = who(g.id);
      g.connected = !!p && !p.gone;
      if (!g.connected) g.below = 0;
      if (!p) {
        removeOne(g);
        different = true;
      }
    }
    for (const p of player()) if (!S.ghosts.has(p.id) && S.ghosts.size < 4 && newGhost(p.id)) different = true;
    if (different) distribute();
    else lobbyText();
  }
  function removeOne(g) {
    letGo(g);
    g.hand.gone();
    S.ghosts.delete(g.id);
  }
  function distribute() {
    const l = [...S.ghosts.values()],
      t = DIVISIONS[clamp(l.length, 1, 4) - 1];
    l.forEach((g, i) => {
      g.roles = t[i % t.length];
      role(g);
    });
    lobbyText();
  }
  function role(g) {
    sendAll(g.id, ['role', g.tint, g.roles, S.phase]);
  }
  function lobbyText() {
    const l = [...S.ghosts.values()];
    $('#haunted-hint').classList.remove('waiting');
    $('#haunted-ghosts').innerHTML = l
      .map((g) => `<div style="color:${g.tint};opacity:${g.connected ? 1 : 0.4}"></div>`)
      .join('');
    l.forEach((g, i) => {
      $('#haunted-ghosts').children[i].textContent =
        `${g.fname}: ${g.roles.length === 4 ? t('lobby.allPowers') : g.roles.map((r) => t(`roles.${r}.name`)).join(t('and'))}`;
    });
    $('#haunted-hint').textContent = l.length > 1 ? t('lobby.together') : t('lobby.alone');
  }

  /* ================= Grabbing ================= */
  const ray = new THREE.Raycaster(),
    n2 = new THREE.Vector2(),
    t1 = V(),
    t2 = V(),
    q1 = new THREE.Quaternion(),
    q2 = new THREE.Quaternion(),
    e1 = new THREE.Euler();
  const can = (g, r) => g.roles.includes(r);
  function targets(g) {
    const l = [];
    for (const P of W.props)
      if (!P.gone) {
        t1.copy(P.centre).applyQuaternion(P.g.quaternion).add(P.g.position);
        l.push({ kind: 'thing', P, p: t1.clone(), r: P.radius });
      }
    if (can(g, 'shadowOf'))
      for (const L of W.lightsOf)
        if (!L.broken) {
          L.p.getWorldPosition(t1);
          l.push({ kind: 'light', L, p: t1.clone(), r: L.radius * 0.75, bonus: 0.62 });
        }
    if (can(g, 'puppet')) {
      l.push(
        { kind: 'puppet', p: W.dollHead.getWorldPosition(V()).add(V(0, 0.05, 0)), r: 0.3, bonus: 0.5 },
        { kind: 'picture', p: W.picture.position.clone(), r: 0.62, bonus: 0.8 },
      );
    }
    if (can(g, 'voice') || can(g, 'shadowOf'))
      for (const e of S.people)
        if (e.here && e.m.viewOf) l.push({ kind: 'human', e, p: e.p.clone().setY(1.25), r: 0.55, bonus: 0.55 });
    l.push({ kind: 'door', p: V(3.25, 1.15, -3.95), r: 0.6, bonus: 1.25 });
    return l;
  }
  function searchFor(g) {
    let b = null,
      bs = 1;
    for (const z of targets(g)) {
      t2.copy(z.p).project(cam);
      const d = z.p.distanceTo(cam.position),
        rr = z.r / (d * Math.tan((cam.fov * Math.PI) / 360));
      const s =
        (Math.hypot((t2.x - g.sx) * cam.aspect, t2.y - g.sy) / Math.max(rr, 0.045)) *
        (z.bonus || 1) *
        (z.p.z < -3 ? 1 : 0.96);
      if (s < bs) {
        bs = s;
        b = z;
        b.d = d;
      }
    }
    return b;
  }
  const countdownBox = (a, b) => a && b && a.kind === b.kind && a.P === b.P && a.L === b.L && a.e === b.e;
  function beam(g, d, o) {
    ray.setFromCamera(n2.set(g.sx, g.sy), cam);
    return o.copy(ray.ray.origin).addScaledVector(ray.ray.direction, d);
  }
  function grab(g) {
    const z = g.target;
    g.start = { x: g.sx, y: g.sy, roll: g.sr, t: W.t };
    if (!z) {
      sound.playing('hiss', g.pos, 0.12);
      return;
    }
    const h = (g.haltAt = { ...z, d: z.d });
    sendAll(g.id, ['v', 25, 'grab', 0.3]);
    if (z.kind === 'thing') {
      const P = z.P;
      P.holder.push(g);
      P.lastHolder = g;
      P.b.wakeUp();
      h.q = P.g.quaternion.clone();
      h.off = V().copy(P.centre);
      P.b.setGravityScale(0.0, true);
      sound.playing('grab', P.g.position, 0.3);
    }
    if (z.kind === 'light') h.s0 = z.L.target;
    if (z.kind === 'puppet') {
      S.dollLives = 1;
      h.y0 = W.dollHead.rotation.y;
      h.x0 = W.dollHead.rotation.x;
    }
    if (z.kind === 'door') h.w0 = W.doorTarget;
    if (z.kind === 'picture') h.b0 = W.imageGaze.clone();
  }
  function letGo(g) {
    const h = g.haltAt;
    if (!h) return;
    g.haltAt = null;
    const short = W.t - (g.start?.t || 0) < 0.32;
    if (h.kind === 'thing') {
      const P = h.P,
        i = P.holder.indexOf(g);
      if (i >= 0) P.holder.splice(i, 1);
      if (!P.holder.length && !P.gone) {
        P.b.setGravityScale(1, true);
        const v = P.b.linvel(),
          l = Math.hypot(v.x, v.y, v.z);
        if (l > 2) {
          const k = can(g, 'poltergeist') ? 1.45 : 1.15;
          P.b.setLinvel({ x: v.x * k, y: v.y * k + 0.5, z: v.z * k }, true);
          sound.playing('hiss', P.g.position, 0.5);
        }
      }
    }
    if (h.kind === 'light') {
      if (short) {
        h.L.tremble = 1.3;
        W.event('light', h.p, 1);
        if (h.L.electric) sound.playing('lowPowerOn', h.p, 0.5);
      } else if (Math.abs(h.L.target - h.s0) > 0.3) W.event('light', h.p, 1);
    }
    if (h.kind === 'puppet') S.dollLives = 0;
    if (h.kind === 'human' && (short || !can(g, 'voice')) && can(g, 'shadowOf')) {
      const e = h.e;
      if ((e.lampLock || 0) < W.t) {
        e.lampLock = W.t + 8;
        e.m.lampJam = 1.5;
        sound.playing('lowPowerOn', e.p, 0.5);
        e.restless += 9;
        e.scare(11, 'darkness', e.p.clone().addScaledVector(e.m.beam, 1).setY(1.4), g);
      }
    }
  }
  function whisper(g, e) {
    if ((e.earLock || 0) > W.t) return;
    e.earLock = W.t + 5.5;
    g.fl = (g.fl || 0) + 1;
    const name = `g_${e.who}${1 + ((g.fl - 1) % 3)}`,
      rear = e.p
        .clone()
        .add(V(-Math.sin(e.m.ry), 0, -Math.cos(e.m.ry)).multiplyScalar(0.9))
        .setY(1.5);
    sound.playing(name, rear, 0.55);
    sound.phone(g.id, name, 0.7);
    S.sentence('', sound.list[name][2], 2);
    S.afterMatch.push([
      W.t + 0.85,
      () => {
        if (e.here) e.scare(15, 'voice', rear, g);
      },
    ]);
  }
  S.nextHand = (p) => {
    let b = null,
      d = 9;
    for (const g of S.ghosts.values()) {
      if (g.ear) continue;
      const q = g.pos.distanceTo(p);
      if (q < d) {
        d = q;
        b = g.pos;
      }
    }
    return b;
  };

  function hand(g, dt) {
    g.sx = damp(g.sx, g.x, 42, dt);
    g.sy = damp(g.sy, g.y, 42, dt);
    g.sr = damp(g.sr, g.roll, 20, dt);
    g.scorch = Math.max(0, g.scorch - dt);
    g.hand.burnt = clamp(g.scorch);
    const presses = g.below && !g.ear && !g.scorch;
    if (!g.haltAt) {
      const z = searchFor(g);
      if (z && !countdownBox(z, g.target)) sendAll(g.id, ['v', 8, 'tick', 0.1]);
      g.target = z;
    }
    if (presses && !g.previously) grab(g);
    if (!presses && g.previously) letGo(g);
    g.previously = presses;
    const h = g.haltAt;
    if (h) {
      const dr = g.sr - g.start.roll;
      let r = Math.atan2(Math.sin(dr), Math.cos(dr));
      if (h.kind === 'thing') {
        const P = h.P;
        if (P.gone) {
          g.haltAt = null;
          g.pos.lerp(beam(g, 8, t1), 0.2);
        } else thing(g, h, P, r, dt);
      } else if (h.kind === 'light') {
        h.L.p.getWorldPosition(t1);
        if (!h.L.broken) h.L.target = clamp(h.s0 + r / 1.15, 0, 1.0);
        if (Math.abs(r) > 0.1) S.lastShadow = g;
        h.p.copy(t1);
        g.pos.lerp(t1.add(V(0, 0, 0.18)), 1 - Math.exp(-dt * 14));
      } else if (h.kind === 'puppet') {
        const yo = h.y0 + (g.sx - g.start.x) * 4.2,
          a = W.dollHead.rotation.y;
        W.dollHead.rotation.y = damp(a, clamp(yo, -2.4, 2.4), 12, dt);
        W.dollHead.rotation.x = damp(W.dollHead.rotation.x, clamp(h.x0 - (g.sy - g.start.y) * 1.8, -0.5, 0.5), 12, dt);
        W.dollHead.rotation.z = damp(W.dollHead.rotation.z, clamp(-r, -0.6, 0.6), 10, dt);
        W.bobV = (W.bobV || 0) + (g.sr - (h.lr ?? g.sr)) * 1.1;
        if (Math.abs(g.sr - (h.lr ?? g.sr)) / dt > 5 && (S.giggleT || 0) < W.t) {
          S.giggleT = W.t + 7;
          sound.phone(g.id, 'giggle', 0.8);
          sound.playing('giggle', V(3.9, 1, -1.7), g.id === 'self' ? 0.7 : 0.3);
          S.people.forEach((e) => {
            e.restless += 9;
            if (e.freeSpot()) {
              e.st = 'listenBtn';
              e.time = 1.4;
              e.target = V(3.9, 0.9, -1.7);
              e.tell('noise');
            }
          });
        }
        h.lr = g.sr;
        S.lastDoll = g;
        g.pos.lerp(W.dollHead.getWorldPosition(t1).add(V(0, 0.3, 0.12)), 1 - Math.exp(-dt * 14));
      } else if (h.kind === 'picture') {
        const v = Math.hypot(g.sx - (h.lx ?? g.sx), g.sy - (h.ly ?? g.sy));
        h.lx = g.sx;
        h.ly = g.sy;
        S.paintingLives = Math.min(1, S.paintingLives + v * 2.2);
        S.lastDoll = g;
        W.imageGaze.set((g.sx - 0.0) * 4, (g.sy - 0.3) * 4, 0);
        for (const i of W.imageEyes) i.material.emissiveIntensity = damp(i.material.emissiveIntensity, 1.6, 4, dt);
        g.pos.lerp(t1.set(0, 2.98, -3.7), 1 - Math.exp(-dt * 14));
      } else if (h.kind === 'door') {
        const a = clamp(h.w0 + (g.sx - g.start.x) * 3.2 * 1, 0, 1);
        if (Math.abs(a - W.doorTarget) > 0.1 && (S.doorT || 0) < W.t) {
          S.doorT = W.t + 2.4;
          sound.playing('creak' + ((Math.random() * 3) | 0), h.p, 0.7);
          W.event('crash', h.p, 0.35);
        }
        W.doorTarget = a < 0.12 ? 0 : a;
        g.pos.lerp(t1.set(2.8 + Math.cos(W.doorW * 1.75) * 0.95, 1.05, -3.85 - Math.sin(-W.doorW * 1.75) * 0.95), 0.3);
      } else if (h.kind === 'human') {
        h.p.copy(h.e.p).setY(1.62);
        if (can(g, 'voice')) {
          g.loadScript += dt;
          if (g.loadScript > 0.75 && !h.finished) {
            h.finished = true;
            whisper(g, h.e);
          }
        }
        g.pos.lerp(
          t1.copy(h.p).add(V(-Math.sin(h.e.m.ry) * 0.3, 0.05, -Math.cos(h.e.m.ry) * 0.3 + 0.1)),
          1 - Math.exp(-dt * 10),
        );
      }
    } else {
      g.loadScript = 0;
      const d = g.target ? g.target.d - 0.35 : clamp((9.1 - 0.9) / 1, 4, 9);
      g.dist = damp(g.dist ?? 8, d, 9, dt);
      beam(g, g.dist, t1);
      t1.y = Math.max(0.08, t1.y);
      g.pos.lerp(t1, 1 - Math.exp(-dt * 60));
    }
    g.hand.g.position.copy(g.pos);
    g.hand.g.visible = !g.ear && !(S.phase === 'towards');
    g.hand.animateFrame(dt, presses, g.sr, W.t);
    shining(g);
    // the flashlight hits the hand: power gone
    let on = false;
    for (const e of S.people)
      if (e.here && e.m.lampBright > 0.5 && e.m.nozzle && e.st !== 'escapeRun') {
        t1.subVectors(g.pos, e.m.nozzle);
        const l = t1.length();
        if (l < 6.5 && l > 0.35 && t1.angleTo(e.m.beam) < 0.15) {
          on = e;
          break;
        }
      }
    g.light = on && !g.ear ? g.light + dt : Math.max(0, g.light - dt * 2);
    if (on && g.light > 0.38 && !g.scorch) {
      g.scorch = 1.7;
      g.light = 0;
      letGo(g);
      g.previously = false;
      sendAll(g.id, ['v', [60, 40, 90], 'hiss', 0.7, 0.7]);
      sound.playing('hiss', g.pos, 0.7, { rate: 0.7 });
      on.restless += 6;
    }
    // to the ear: thoughts
    if (g.ear && S.phase === 'playing') {
      if ((g.thinkT -= dt) < 0) {
        const near = S.people.filter((e) => e.here && e.st !== 'escapeRun');
        const e = g.note && near.includes(g.note) ? g.note : near[0];
        if (e) {
          g.thinkN = (g.thinkN || 0) + 1;
          const i = [...S.ghosts.keys()].indexOf(g.id);
          const k =
              e.fear > 62
                ? 'panic'
                : g.thinkN % 3 === 0
                  ? 'calmDown'
                  : e.fears[S.ghosts.size === 1 ? (g.thinkN >> 1) % 2 : i % 2],
            n = `${e.who}_t_${k}`;
          g.thinkT = (sound.list[n]?.[1] || 3) + 1.6;
          if (g.id === 'self') {
            sound.playing(n, null, 0.8);
            sendAll(g.id, ['think', sound.list[n][2]]);
          } else {
            sound.phone(g.id, n, 0.9, { ear: 1 });
            sendAll(g.id, ['think', sound.list[n][2]]);
          }
          g.heardIt = n;
        } else g.thinkT = 0.5;
      }
    } else g.thinkT = 0.15;
    if (!g.ear && g.target?.kind === 'human') g.note = g.target.e;
    else if (!g.ear) {
      for (const e of S.people) {
        t2.copy(e.p).setY(1.2).project(cam);
        if (Math.abs(t2.x - g.sx) < 0.1 && Math.abs(t2.y - g.sy) < 0.35) g.note = e;
      }
    }
  }
  function thing(g, h, P, r, dt) {
    if (P.holder[0] !== g && P.holder.includes(g)) {
      t1.copy(P.centre).applyQuaternion(P.g.quaternion).add(P.g.position);
      g.pos.lerp(t1.add(V(0.2, 0, 0.25)), 0.3);
      h.targetP = beam(g, clamp(h.d + g.depthOf * 2.6, 4.2, 13.2), V());
      return;
    }
    const strength = P.holder.reduce((s, x) => s + (can(x, 'poltergeist') ? 2 : 1), 0),
      closed = P.heavy || P === W.crown;
    const d = clamp(h.d + g.depthOf * 2.6, 4.2, 13.2);
    beam(g, d, t1);
    for (const o of P.holder) if (o !== g && o.haltAt?.targetP) t1.lerp(o.haltAt.targetP, 0.5);
    t1.x = clamp(t1.x, -4.7, 4.7);
    t1.y = clamp(t1.y, 0.08, 3.2);
    t1.z = clamp(t1.z, -3.75, 4.2);
    t2.copy(P.centre).applyQuaternion(P.g.quaternion).add(P.g.position);
    g.pos.lerp(
      V()
        .copy(t2)
        .add(V(0, 0.1, 0.22)),
      1 - Math.exp(-dt * 30),
    );
    if (P === W.crown && W.chandelierJoint) {
      P.b.setGravityScale(1, true);
      t1.sub(t2).clampLength(0, 1.6);
      P.b.applyImpulse({ x: t1.x * 0.5, y: Math.min(0, t1.y) * 0.5, z: t1.z * 0.5 }, true);
      const tug = -t1.y;
      if (tug > 0.35 && strength >= 2) {
        h.tug = (h.tug || 0) + dt * tug;
        if ((h.ks || 0) < W.t) {
          h.ks = W.t + 0.5;
          sound.playing('chain', P.g.position, 0.5);
          W.event('crash', P.g.position, 0.16, P);
        }
        if (h.tug > 0.9) {
          W.chandelierDown();
          letGo(g);
        }
      }
      return;
    }
    if (closed && strength < 2) {
      P.b.setGravityScale(1, true);
      const k = P.kg * 0.035;
      P.b.applyImpulse({ x: rnd(-k, k), y: k * 0.8, z: rnd(-k, k) }, true);
      if ((h.ks || 0) < W.t) {
        h.ks = W.t + 0.7;
        sound.playing('creak' + ((Math.random() * 3) | 0), P.g.position, 0.6);
        sendAll(g.id, ['v', 60]);
        W.event('crash', P.g.position, 0.22, P);
      }
      return;
    }
    P.b.setGravityScale(0, true);
    const max = P.heavy ? 4.2 : 9.5;
    t1.sub(t2)
      .multiplyScalar(P.heavy ? 5 : 11)
      .clampLength(0, max);
    const v = P.b.linvel(),
      k = 1 - Math.exp(-dt * (P.heavy ? 7 : 20));
    P.b.setLinvel({ x: lerp(v.x, t1.x, k), y: lerp(v.y, t1.y, k), z: lerp(v.z, t1.z, k) }, true);
    q1.setFromAxisAngle(V(0, 0, 1), -r * 1.25).multiply(h.q);
    q2.copy(P.g.quaternion).invert();
    q1.multiply(q2);
    if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
    const a = 2 * Math.acos(clamp(q1.w, -1, 1)),
      s = Math.sqrt(Math.max(1e-6, 1 - q1.w * q1.w)),
      f = a > 0.01 ? (a / s) * (P.heavy ? 4 : 9) : 0;
    P.b.setAngvel({ x: q1.x * f, y: q1.y * f, z: q1.z * f }, true);
    if (P === W.musicBox) {
      const dr = Math.abs(g.sr - (h.lr ?? g.sr));
      h.lr = g.sr;
      W.crank.rotation.x += dr * 3;
      h.open = (h.open || 0) + dr;
      if (h.open > 2.2 && (S.clockT || 0) < W.t) {
        S.clockT = W.t + 14;
        sound.phone(g.id, 'musicBox', 0.5);
        sound.playing('musicBox', P.g.position, 0.6);
        S.people.forEach((e) => {
          e.restless += 14;
          if (e.freeSpot()) {
            e.st = 'listenBtn';
            e.time = 2;
            e.target = P.g.position.clone();
            e.tell('noise');
          }
        });
      }
    }
  }
  /* Highlighting: clone the material once per thing */
  function shining(g) {
    const P = g.haltAt
      ? g.haltAt.kind === 'thing'
        ? g.haltAt.P
        : null
      : g.target?.kind === 'thing'
        ? g.target.P
        : null;
    if (P) ((P.bright = Math.max(P.bright, g.haltAt ? 0.5 : 0.32)), (P.brightF = g.hand.tint));
    const z = g.haltAt || g.target;
    if (z?.kind === 'light') z.L.tremble = Math.max(z.L.tremble, 0.12);
  }
  function shineTick(dt) {
    for (const P of W.props) {
      if (P.bright < 0.005 && !P.hm) continue;
      if (!P.hm) {
        P.hm = [];
        P.g.traverse((o) => {
          if (o.isMesh && o.material.isMeshStandardMaterial && !W.dollEyes.includes(o)) {
            const m = o.material.clone();
            if (P.light?.glowing.includes(o.material)) P.light.glowing = [m];
            o.material = m;
            P.hm.push([m, m.emissive.clone(), m.emissiveIntensity, P.light?.glowing.includes(m)]);
          }
        });
      }
      for (const [m, e, i, gl] of P.hm) {
        if (gl) continue;
        m.emissive.copy(e).multiplyScalar(i);
        if (P.brightF) m.emissive.add(new THREE.Color(P.brightF).multiplyScalar(P.bright * 0.13));
        m.emissiveIntensity = 1;
      }
      P.bright = damp(P.bright, 0, 12, dt);
    }
  }

  /* ================= Events, director ================= */
  S.sentence = (who, text, d) => {
    const s = $('#haunted-line');
    s.textContent = (who ? who + ': ' : '') + text;
    s.style.opacity = 1;
    S.sentenceUntil = performance.now() + d * 1000 + 350;
    clearTimeout(S.sz);
    S.sz = setTimeout(() => (s.style.opacity = 0), d * 1000 + 700);
  };
  S.scareMoment = (e, s, kind, g) => {
    S.showAll = Math.min(1, 0.25 + s / 32);
    S.shake = Math.min(1, s / 30);
    if (s > 9) sound.playing('scare' + (s > 24 ? 0 : (1 + Math.random() * 2) | 0), e.p, clamp(s / 42, 0.15, 0.75));
    if (g && g.tint) {
      S.scareCount[g.tint] = (S.scareCount[g.tint] || 0) + s;
      if (!S.best || s > S.best.s) S.best = { s, kind, g, e };
      sendAll(g.id, ['v', [30, 30, 80]]);
    }
    if (s > 19) S.slowMotion = 0.55;
    S.protocolLog?.push([S.time.toFixed(1), e.who, kind, s.toFixed(0), e.fear.toFixed(0), e.restless.toFixed(0)]);
  };
  S.escaped = (e) => {
    S.showAll = 1;
    S.shake = 1;
    sound.playing('scare0', e.p, 0.6);
    for (const L of W.lightsOf) L.tremble = 1.5;
  };
  function launchGame() {
    const n = S.ghosts.size >= 2 ? 2 : 1;
    S.people.forEach((e) => e.m.gone());
    S.people = [new Burglar(S, 'k', 0)];
    if (n === 2) S.people.push(new Burglar(S, 'j', 1.3));
    S.phase = 'playing';
    $('#haunted-pulse').style.opacity = 1;
    S.time = -3.5;
    S.director = 0;
    S.best = null;
    S.scareCount = {};
    S.foreign?.gone();
    S.foreign = null;
    $('#haunted-lobby').style.opacity = 0;
    $('#haunted-end').style.opacity = 0;
    $('#haunted-black').style.opacity = 0;
    sound.playing('bell', V(-4, 1, -3), 0.5);
    pulseMesh();
    S.people.forEach((e) => (e.waitFor += 3.5));
  }
  function pulseMesh() {
    $('#haunted-pulse').innerHTML = S.people
      .map((e) => `<div><canvas width="340" height="100"></canvas>${NAME[e.who]}</div>`)
      .join('');
    S.people.forEach((e, i) => {
      e.cv = $('#haunted-pulse').children[i].firstChild.getContext('2d');
      e.ekg = new Array(85).fill(0);
      e.hp = 0;
    });
  }
  function pulse(dt) {
    for (const e of S.people) {
      if (!e.cv) continue;
      const f = e.here ? 1.0 + e.fear / 42 : 0;
      const prior = e.hp;
      e.hp += dt * f;
      if (e.here && Math.floor(prior) !== Math.floor(e.hp) && e.fear + e.restless > 50)
        sound.playing('heart', null, clamp((e.fear + e.restless - 50) / 190, 0.05, 0.6));
      e.et = (e.et || 0) + dt;
      if (e.et < 1 / 30) continue;
      e.et = 0;
      const u = e.hp % 1,
        w =
          u < 0.06
            ? (u / 0.06) * -0.25
            : u < 0.11
              ? 1
              : u < 0.17
                ? -0.55
                : u > 0.32 && u < 0.45
                  ? 0.22 * Math.sin(((u - 0.32) / 0.13) * Math.PI)
                  : 0;
      e.ekg.push(f ? w * (0.45 + e.fear / 130) : 0);
      e.ekg.shift();
      const c = e.cv,
        a = e.fear / 100;
      c.clearRect(0, 0, 340, 100);
      c.strokeStyle = `rgb(${(190 + 65 * a) | 0},${(205 - 165 * a) | 0},${(212 - 175 * a) | 0})`;
      c.lineWidth = 3 + a * 2;
      c.lineJoin = 'round';
      c.globalAlpha = e.here ? 1 : 0.3;
      c.beginPath();
      e.ekg.forEach((v, i) => c.lineTo(i * 4 + 2, 54 - v * 42));
      c.stroke();
    }
  }
  function flashes(skill = 1, distort) {
    W.b0 = W.t;
    W.bs = skill;
    sound.playing('thunder' + (skill > 1 ? 0 : (Math.random() * 2) | 0), V(-3, 2, -4), 0.75 * Math.min(1, skill), {
      leadIn: (distort ?? rnd(0.5, 1.8)) * 1000,
    });
  }
  function director(dt) {
    const T = S.time;
    W.flashT -= dt;
    if (W.flashT < 0 && S.phase !== 'towards') {
      W.flashT = rnd(11, 22);
      const figure = S.phase === 'playing' && T > 24 && S.director < 1;
      if (figure) {
        S.director = 1;
        W.night.uniforms.s.value = 1;
        S.afterMatch.push([W.t + 1.3, () => (W.night.uniforms.s.value = 0)]);
      }
      flashes(figure ? 1.25 : rnd(0.6, 1));
    }
    {
      const a = W.t - (W.b0 ?? -9);
      W.flash =
        a < 1.6
          ? (W.bs || 1) *
            (smooth(0, 0.05, a) * Math.exp(-a * 5) +
              0.55 * smooth(0.32, 0.4, a) * Math.exp(-Math.max(0, a - 0.4) * 3.2))
          : 0;
    }
    if (S.phase !== 'playing') return;
    const s = sound.seats(),
      one = () => s[(Math.random() * s.length) | 0];
    if (S.director < 2 && T > 40) {
      S.director = 2;
      if (s.length) sound.phone(one().id, 'h_a1', 0.9);
      else sound.playing('h_a1', null, 0.45);
    }
    if (S.director < 3 && T > 60) {
      S.director = 3;
      if (W.doorTarget < 0.5) {
        W.doorTarget = 1;
        sound.playing('door', V(3.2, 1, -4), 0.8);
      }
      S.stands = 1.9;
    }
    if (S.stands > 0 && (S.stands -= dt) <= 0) {
      olds.spotOf(V(3.3, 0, -5.0), V(1, 0, 4), 3.4);
      flashes(0.8, 1.2);
      S.people.forEach((e) => {
        if (e.here && e.sees(V(3.3, 1.5, -4.6), 8, 1.1)) e.scare(20, 'sightOf', V(3.3, 1.5, -4.6), null);
      });
    }
    if (S.director < 4 && T > 82) {
      S.director = 4;
      foreignHand();
      S.sentence('', sound.list.h_a5?.[2] || '', 4.5);
      sound.wander('h_a5', 0.95);
    }
    if (S.director < 5 && T > 108) {
      S.director = 5;
      if (s.length) sound.phone(one().id, 'h_a4', 0.95);
      else sound.playing('h_a4', null, 0.4);
    }
    if (S.director < 6 && T > 130) {
      S.director = 6;
      foreignHand();
      sound.wander('breath', 0.8);
    }
    if (S.director < 7 && T > 160) {
      S.director = 7;
      sound.wander('h_a3', 0.9);
    }
    if (S.foreign) foreignTick(dt);
    if (!S.people.some((e) => e.here)) {
      S.phase = 'towards';
      S.towards = 0;
      S.victory = S.people.filter((e) => !e.loot).length;
      S.duration = T;
      S.activity = 0;
    }
  }
  /* One hand too many: grey, too long, belongs to nobody */
  function foreignHand() {
    if (S.foreign) return;
    const h = (S.foreign = new GhostHand(W, '#8d9688', true));
    const l = W.props.filter(
      (P) =>
        !P.gone &&
        !P.heavy &&
        !P.hangs &&
        !P.holder.length &&
        P.kg < 6 &&
        P.name !== 'Book' &&
        Math.abs(P.g.position.x) < 4.7,
    );
    h.P = l[(Math.random() * l.length) | 0];
    h.t = 0;
    h.g.position.set(h.P?.g.position.x > 0 ? 4.6 : -4.6, 2.9, 1.8);
    h.from = h.g.position.clone();
  }
  function foreignTick(dt) {
    const h = S.foreign,
      P = h.P;
    h.t += dt;
    if (!P || P.gone || h.t > 11) {
      h.g.position.y -= dt * 1.4;
      h.animateFrame(dt, false, 0, W.t);
      if (h.t > 13 || h.g.position.y < -0.6) {
        h.gone();
        S.foreign = null;
      } else if (h.t < 11) h.t = 11;
      return;
    }
    t1.copy(P.centre).applyQuaternion(P.g.quaternion).add(P.g.position);
    if (h.t < 5)
      h.g.position
        .lerpVectors(h.from, t2.copy(t1).add(V(0, 0.16, 0.2)), smooth(0.3, 4.8, h.t))
        .add(V(Math.sin(h.t * 7) * 0.015, 0, 0));
    else if (h.t < 8.4) {
      if (P.holder.length) {
        h.t = 11;
        return;
      }
      P.lastHolder = undefined;
      const z = V(h.from.x * 0.25, 2.1, 0.4);
      P.b.setGravityScale(0, true);
      t2.subVectors(z, t1).clampLength(0, 1.1);
      P.b.setLinvel(t2, true);
      h.g.position.copy(t1).add(V(0, 0.16, 0.2));
    } else if (!h.start) {
      h.start = 1;
      P.b.setGravityScale(1, true);
      const e = S.people.find((e) => e.here);
      t2.subVectors(e ? e.p.clone().setY(1.2) : V(0, 1, -3), t1)
        .normalize()
        .multiplyScalar(6.5);
      P.b.setLinvel({ x: t2.x, y: t2.y + 1, z: t2.z }, true);
      sound.playing('hiss', t1, 0.6);
    } else if (h.t > 9.4) h.t = 11;
    h.animateFrame(dt, h.t > 4.7 && h.t < 8.4, Math.sin(h.t) * 0.2, W.t);
  }
  /* Aftermath: the house belongs to somebody else after all */
  function aftermath(dt) {
    const t = (S.towards += dt),
      s = sound.seats();
    if (S.activity < 1) {
      S.activity = 1;
      $('#haunted-pulse').style.opacity = 0;
      if (S.victory) $('#haunted-line').style.opacity = 0;
      for (const g of S.ghosts.values()) letGo(g);
    }
    if (!S.victory) {
      if (S.activity < 9 && t > 2.2) {
        S.activity = 9;
        $('#haunted-black').style.opacity = 1;
        ending();
      }
      return;
    }
    const L = W.lightsOf;
    const i = Math.floor((t - 1.2) / 0.55);
    if (i >= 0 && i < L.length && L[i].target > 0) {
      L[i].target = 0;
      sound.playing('hiss', L[i].p.getWorldPosition(V()), 0.25);
    }
    if (S.activity < 2 && t > 5) {
      S.activity = 2;
      olds.spotOf(V(0.35, 0, -1.9), V(0, 0, 9), 2.4);
      flashes(0.55, 0.8);
    }
    if (S.activity < 3 && t > 7.6) {
      S.activity = 3;
      sound.wander('h_a6', 1);
      if (s.length) sound.playing('h_a6', null, 0.12);
    }
    if (S.activity < 4 && t > 10.4) {
      S.activity = 4;
      olds.spotOf(V(0.02, 0.1, 7.62), V(0, 0, 9.1), 9);
      olds.scream = 1;
      flashes(1.2, 0);
      sound.playing('scare0', null, 1);
      sound.playing('j_scream', null, 0.5, { rate: 0.8 });
      s.forEach((g) => sendAll(g.id, ['v', [200, 40, 300], 'scare1', 0.8]));
      S.shake = 1;
      S.showAll = 1;
    }
    if (S.activity < 5 && t > 11.3) {
      S.activity = 5;
      $('#haunted-black').style.opacity = 1;
      olds.g.visible = false;
      ending();
    }
  }
  const secured = (text) => String(text).replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
  function ending() {
    if (S.victory) api.highscore(S.victory, true);
    S.phase = 'ending';
    S.endTime = 0;
    const m = Math.floor(S.duration / 60),
      z = `${m}:${String(Math.floor(S.duration % 60)).padStart(2, '0')}`,
      everyone = S.victory === S.people.length;
    $('#haunted-end h2').textContent = everyone
      ? S.people.length > 1
        ? t('end.bothGone')
        : t('end.gone', { name: NAME[S.people[0].who] })
      : S.victory
        ? t('end.oneEscaped')
        : t('end.safeEmpty');
    const b = S.best,
      z2 = [];
    if (S.victory) z2.push(t('end.quietAfter', { time: z }));
    else z2.push(t('end.notScared'));
    if (b)
      z2.push(
        t(S.ghosts.size > 1 ? 'end.biggestScareBy' : 'end.biggestScare', {
          scare: t(`scares.${b.kind}`),
          name: secured(b.g?.fname),
        }),
      );
    for (const e of S.people) z2.push(t('end.fearsMost', { name: NAME[e.who], fear: t(`fears.${e.fears[0]}`) }));
    z2.push('<br>' + t('end.nextNight'));
    $('#haunted-end p').innerHTML = z2.join('<br>');
    setTimeout(() => ($('#haunted-end').style.opacity = 1), 1400);
    setTimeout(() => {
      $('#haunted-black').style.opacity = 0;
      W.comeBack();
    }, 3000);
  }

  /* ================= Loop ================= */
  let rest = 0;
  S.holding = 0;
  function tick(rawData) {
    const dt = Math.min(rawData, 0.05);
    S.slowMotion = Math.max(0, (S.slowMotion || 0) - dt);
    const sp = dt * (S.slowMotion ? 0.45 : 1);
    if (S.phase !== S.reported) {
      S.reported = S.phase;
      for (const g of S.ghosts.values()) sendAll(g.id, ['phase', S.phase]);
    }
    if (S.phase === 'playing') S.time += sp;
    W.curtainPush = [...S.ghosts.values()].map((g) => g.pos);
    for (const e of S.people) if (e.here && e.m.viewOf) W.curtainPush.push(e.p.clone().setY(1.2));
    for (const g of S.ghosts.values()) hand(g, dt);
    if (S.phase === 'playing') for (const e of S.people) e.tick(sp);
    if (S.phase === 'towards' || S.phase === 'ending') for (const e of S.people) if (e.m.viewOf) e.m.pointing(false);
    rest += sp;
    let n = 0;
    while (rest >= 1 / 60 && n++ < 4) {
      W.stride(1 / 60);
      rest -= 1 / 60;
    }
    if (n > 4) rest = 0;
    W.bobV = (W.bobV || 0) * Math.exp(-dt * 0.9) - (W.bobA || 0) * dt * 14;
    W.bobA = clamp((W.bobA || 0) + W.bobV * dt, -0.22, 0.22);
    W.bob.rotation.x = W.bobA;
    for (const a of W.dollEyes)
      a.material.emissiveIntensity = damp(a.material.emissiveIntensity, S.dollLives ? 1.5 : 0, 5, dt);
    S.paintingLives = Math.max(0, S.paintingLives - dt * 0.25);
    if (![...S.ghosts.values()].some((g) => g.haltAt?.kind === 'picture'))
      for (const i of W.imageEyes) i.material.emissiveIntensity = damp(i.material.emissiveIntensity, 0, 3, dt);
    S.afterMatch = S.afterMatch.filter(([t, f]) => t > W.t || (f(), false));
    director(sp);
    if (S.phase === 'towards') aftermath(dt);
    olds.animateFrame(dt);
    W.updateImage(sp);
    shineTick(dt);
    pulse(dt);
    // lobby and restart: everybody holds the thumb down
    const l = [...S.ghosts.values()].filter((g) => g.connected);
    if (S.phase === 'ending') S.endTime += dt;
    const ready =
      l.length && l.every((g) => g.below) && (S.phase === 'lobby' || (S.phase === 'ending' && S.endTime > 3.4));
    S.holding = ready ? S.holding + dt : 0;
    $('#haunted-hold').style.width = S.phase === 'lobby' ? clamp(S.holding / 1.6) * 100 + '%' : 0;
    if (S.holding > 1.6) {
      S.holding = 0;
      launchGame();
    }
    // mood
    const unVal =
        S.people.length && S.phase === 'playing'
          ? Math.max(...S.people.map((e) => (e.here ? Math.max(e.restless * 0.8, e.fear) : 0))) / 100
          : 0,
      silent = S.phase === 'towards' ? 0 : S.phase === 'ending' ? 0.4 : 1;
    S.u = damp(S.u, unVal, 1, dt);
    if (sound.finished) {
      sound.bowTie('rain', 0.16 * (S.phase === 'towards' ? 0.35 : 1));
      sound.bowTie('wind', 0.13 * silent);
      sound.bowTie('drone', (0.22 + 0.3 * S.u) * silent);
      sound.bowTie('violins', 0.12 * smooth(0.3, 0.95, S.u) * silent);
    }
    sound.tick(performance.now());
    S.showAll = damp(S.showAll, 0, 3.2, dt);
    S.shake = damp(S.shake, 0, 5, dt);
    clip.uniforms.t.value = W.t;
    clip.uniforms.s.value = S.showAll;
    clip.uniforms.u.value = S.u * 0.8;
    const t = W.t,
      r = S.shake * 0.05,
      closed = S.phase === 'towards' && S.victory ? smooth(2, 9, S.towards) * 0.5 : S.u * 0.35;
    cam.position.set(
      CAM.x + Math.sin(t * 0.23) * 0.1 + Math.sin(t * 61) * r,
      CAM.y + Math.sin(t * 0.31) * 0.05 + Math.cos(t * 53) * r,
      CAM.z - closed,
    );
    cam.lookAt(KZ.x + Math.sin(t * 0.19) * 0.04, KZ.y, KZ.z);
  }
  let mt = 0,
    mn = 0,
    slowly = 0;
  const measureAt = {
    firm: false,
    qual: (q) => {
      qual = q;
      onResize();
    },
  };
  function picture(dt) {
    tick(dt);
    comp.render();
    mt += dt;
    mn++;
    if (mt > 1.5) {
      const f = mn / mt;
      slowly = f < 50 && f > 3 ? slowly + 1 : 0;
      if (slowly >= 2 && qual > 0.6 && !measureAt.firm) {
        qual = Math.max(0.6, qual * 0.85);
        slowly = 0;
        onResize();
      } else if (slowly >= 3 && f < 45 && !measureAt.firm) bloom.enabled = false;
      mt = 0;
      mn = 0;
    }
  } // if it gets too slow the resolution drops
  // Build shaders in advance, so the first appearance does not stutter
  {
    const a = new Burglar(S, 'k'),
      b = new Burglar(S, 'j');
    for (const e of [a, b]) e.m.animateFrame(0.016);
    olds.g.visible = true;
    ren.setRenderTarget(comp.readBuffer);
    await Promise.race([ren.compileAsync(scene, cam), new Promise((good) => setTimeout(good, 12000))]);
    if (dead) return null;
    ren.setRenderTarget(null);
    timer('prepared'); // in the background, the title page stays alive meanwhile
    comp.render();
    olds.g.visible = false;
    b.m.gone();
    a.m.gone();
  }
  timer('shaders');
  roster();
  sound.list = LIST;
  sound.isOn();
  return {
    measureAt,
    bloom,
    clipFilm: clip,
    THREE,
    S,
    W,
    sound,
    tick,
    picture,
    ren,
    cam,
    scene,
    comp,
    olds,
    launchGame,
    flashes,
    receive,
    roster,
    onResize,
    V,
    qual: () => qual,
  };
}
// When the game stands still (pause, another app) the house is silent as well
let last = 0;
const guard = setInterval(() => {
  const ac = H?.sound.ac;
  if (ac && performance.now() - last > 300 && ac.state === 'running') ac.suspend();
}, 200);
export default {
  onFrame(dt) {
    if (!H) return;
    last = performance.now();
    if (H.sound.ac?.state === 'suspended') H.sound.ac.resume();
    H.picture(Math.min(dt, 0.1));
  },
  onMessage(m, from) {
    if (m.type === 's' && Array.isArray(m.z)) H?.receive(from, m.z);
  },
  onGuestInput(id, m) {
    if (m.m) this.onMessage(m.m, id);
  }, // the fast way without a detour over the host's phone
  onPlayers() {
    H?.roster();
  },
  onResize() {
    H?.onResize();
  },
  dispose() {
    dead = true;
    clearInterval(guard);
    if (H) {
      H.sound.ending();
      H.ren.dispose();
      H.ren.forceContextLoss();
      H.W.phys.free();
    }
    H = null;
    stage.innerHTML = '';
  },
  get _debug() {
    return H;
  },
};
// Let the title page draw first, then build: that takes a moment
setTimeout(async () => {
  try {
    await Promise.all([loadAudioPack('haunted', 'effects'), loadAudioPack('haunted', 'loops')]);
    if (dead) return;
    const h = await house();
    if (dead) {
      h?.ren.dispose();
      return;
    }
    H = h;
    api.sendToPhone({ type: 'here' });
    for (const p of api.players()) if (p.id !== 'self') api.sendToPhone({ type: 'here' }, p.id);
  } catch (e) {
    console.error('Haunted', e);
    const hint = stage.querySelector('#haunted-hint');
    if (hint) hint.textContent = t('broken');
  }
}, 60);
