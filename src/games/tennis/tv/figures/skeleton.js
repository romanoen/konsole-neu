// Bones and body sizes of the figures.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0),
  X = V(1, 0, 0),
  Z = V(0, 0, 1);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// The shadow falls to the front left: this many meters sideways per meter of height
export const SUN = { x: -0.36, z: 0.3 }; // The floodlight is high up, shadows are short

/* ---------- Bones: origin in the rest pose (upright, arms hanging) ---------- */
export const B = {
  pelvis: 0,
  chest: 1,
  head: 2,
  thighL: 3,
  thighR: 4,
  shinL: 5,
  shinR: 6,
  footL: 7,
  footR: 8,
  upL: 9,
  upR: 10,
  foreL: 11,
  foreR: 12,
  handL: 13,
  racket: 14,
  t1: 15,
  t2: 16,
  t3: 17,
};
export const HIP = 0.95;
export const KNEE = 0.5;
const ANKLE = 0.085;
export const SH = 1.4;
export const ELB = 1.115;
export const WRI = 0.845;
export const NECK = 1.485;
export const BRAID = V(0, 1.86, 0.19);
// Builds: width of shoulders and hips, size of hands and shoes
export const BUILD = {
  normal: { sx: 0.2, hx: 0.098, hand: 1.04, footPart: 1 },
  tender: { sx: 0.182, hx: 0.092, hand: 0.94, footPart: 0.93 },
  giant: { sx: 0.245, hx: 0.112, hand: 1.2, footPart: 1.13 },
};
export const ground = ({ sx, hx }) => ({
  pelvis: [0, HIP, 0],
  chest: [0, 1.12, 0],
  head: [0, NECK, 0],
  thighL: [-hx, HIP, 0],
  thighR: [hx, HIP, 0],
  shinL: [-hx, KNEE, 0],
  shinR: [hx, KNEE, 0],
  footL: [-hx, ANKLE, 0],
  footR: [hx, ANKLE, 0],
  upL: [-sx, SH, 0],
  upR: [sx, SH, 0],
  foreL: [-sx, ELB, 0],
  foreR: [sx, ELB, 0],
  handL: [-sx, WRI, 0],
  racket: [0, 0, 0],
  t1: [0, BRAID.y, BRAID.z],
  t2: [0, BRAID.y - 0.12, BRAID.z],
  t3: [0, BRAID.y - 0.24, BRAID.z],
});
export const THIGH = HIP - KNEE,
  SHIN = KNEE - ANKLE,
  UPARM = SH - ELB,
  FORE = ELB - WRI;
export const HEAD_AT = 0.6; // Distance from the grip to the middle of the racket face
