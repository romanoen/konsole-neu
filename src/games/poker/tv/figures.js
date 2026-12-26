// The figures at the table.
import { t } from '@console/i18n';
import T from '@console/three';
import { $badge, PEOPLE, PI, PLACE, SELF, STAFF, alone, max, random } from './people.js';
import { R3, mat, rand, scene, thing } from './room.js';
import { hostName } from './index.js';

/* ---------- Opponents ---------- */
const sphere = new T.SphereGeometry(1, 28, 20);
function k3(x, y, z, sx, sy, sz, m, r = R3) {
  const e = thing(sphere, m, null);
  e.position.set(x, y, z);
  e.scale.set(sx, sy, sz);
  if (r) {
    const o = new T.Mesh(sphere, rand(0.04 / max(sx, sy, sz)));
    e.add(o);
  }
  return e;
}
export const figures = STAFF.map((l, i) => {
  if (!i) return null;
  const g = new T.Group(),
    head = new T.Group(),
    h = mat(l.skinTone),
    f = mat(l.hairColor),
    s = mat(l.shirtOf),
    black = new T.MeshBasicMaterial({ color: 0x1a1430 }),
    whiteOf = new T.MeshBasicMaterial({ color: 0xffffff });
  g.add(
    k3(0, 0.15, 0, 0.92, 0.95, 0.6, s),
    k3(-0.82, 0.05, 0.42, 0.24, 0.5, 0.26, s),
    k3(0.82, 0.05, 0.42, 0.24, 0.5, 0.26, s),
    k3(-0.66, -0.28, 0.95, 0.19, 0.17, 0.19, h),
    k3(0.66, -0.28, 0.95, 0.19, 0.17, 0.19, h),
  );
  head.position.y = 1.62;
  g.add(head);
  head.add(
    k3(0, 0, 0, 0.72, 0.74, 0.68, h),
    k3(-0.72, -0.02, 0, 0.13, 0.17, 0.1, h),
    k3(0.72, -0.02, 0, 0.13, 0.17, 0.1, h),
    k3(0, -0.06, 0.68, 0.1, 0.09, 0.1, h),
  );
  const eyeStyle = [-1, 1].map((q) => {
      const a = k3(q * 0.26, 0.08, 0.6, 0.095, 0.14, 0.06, black, null),
        w = k3(q * 0.26 + 0.03, 0.14, 0.655, 0.03, 0.04, 0.02, whiteOf, null);
      head.add(a, w);
      return a;
    }),
    brows = [-1, 1].map((q) => {
      const b = k3(q * 0.27, 0.32, 0.6, 0.15, 0.035, 0.05, f, null);
      head.add(b);
      return b;
    });
  const mouth = thing(new T.TorusGeometry(0.17, 0.032, 8, 20, PI), black, null, false);
  mouth.position.set(0, -0.24, 0.63);
  mouth.rotation.z = PI;
  head.add(mouth);
  const cap = k3(0, 0.16, -0.09, 0.77, 0.7, 0.7, f);
  head.add(cap);
  if (l.hairstyle === 'braid')
    head.add(k3(-0.78, -0.05, -0.2, 0.2, 0.34, 0.2, f), k3(0.78, -0.05, -0.2, 0.2, 0.34, 0.2, f));
  if (l.hairstyle === 'bun') head.add(k3(0, 0.95, -0.1, 0.3, 0.28, 0.3, f));
  if (l.hairstyle === 'beard') {
    head.add(
      k3(0, -0.42, 0.34, 0.42, 0.26, 0.34, f),
      k3(-0.13, -0.15, 0.67, 0.15, 0.055, 0.06, f, null),
      k3(0.13, -0.15, 0.67, 0.15, 0.055, 0.06, f, null),
    );
    mouth.position.set(0, -0.26, 0.69);
    mouth.scale.setScalar(0.7);
  }
  const p = PLACE[i],
    w = [0, PI / 2 - 0.35, 0, -PI / 2 + 0.35][i];
  g.position.set(p.x * 1.27, 0.1, i === 2 ? -4.35 : -0.55);
  g.rotation.y = w;
  g.scale.setScalar(0.94);
  scene.add(g);
  return {
    guest: null,
    g,
    head: head,
    eyeStyle,
    brows,
    mouth,
    t: random() * 9,
    blink: 2 + random() * 3,
    prior: 0,
    mood: 0,
    target: 0,
  };
});

// If a friend sits there, their avatar is shown instead of the computer figure
export function changeOutfit() {
  $badge[SELF].querySelector('span').textContent = alone() ? t('you') : hostName();
  figures.forEach((f, i) => {
    if (!f) return;
    if (f.guest) {
      scene.remove(f.guest.hull);
      f.guest.freeSpot();
      f.guest = null;
    }
    const k = PEOPLE[i].config;
    f.g.visible = !k;
    if (k && window.AVATAR) {
      const a = (f.guest = window.AVATAR.figure()),
        o = new T.Group();
      a.setAll(k);
      o.add(a.g);
      o.position.set(f.g.position.x, -1.18, f.g.position.z);
      o.rotation.y = f.g.rotation.y;
      o.scale.setScalar(1.02);
      a.hull = o;
      scene.add(o);
    }
    $badge[i].querySelector('span').textContent = PEOPLE[i].name;
  });
}
