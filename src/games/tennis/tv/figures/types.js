// Who is on the court: jerseys of the two teams, the rivals per difficulty and the avatar of a human.
import { PARTS as AVATAR_PARTS } from '@console/avatar';
const BLUE = {
  shirt: 0x1f6bff,
  twoUp: 0xf7fafe,
  accent: 0xff8a1f,
  bottom: 0xf4f7fc,
  head: 0xff8a1f,
  ribbon: 0xffffff,
  shoe: 0x2f7bff,
  racket: 0xf26a21,
  grip: 0x222838,
};
const ROT = {
  shirt: 0xe8283f,
  twoUp: 0x1a1d2b,
  accent: 0xffc21a,
  bottom: 0x1d2030,
  head: 0xffffff,
  ribbon: 0xffffff,
  shoe: 0xe8283f,
  racket: 0xe8283f,
  grip: 0xffffff,
};
// calm: face when nothing is going on (mouth open, smile, brows up, grim)
const RIVALS = {
  relaxed: [
    {
      name: 'Kiki',
      build: 'tender',
      skin: 0xf2b98f,
      hair: 0xff6fb1,
      eyes: 0x4a9a5a,
      hairstyle: 3,
      lashes: true,
      pattern: 2,
      calmDown: [0.25, 0.9, 0.35, 0],
    },
    {
      name: 'Momo',
      build: 'normal',
      skin: 0x7d4a30,
      hair: 0x2a1b22,
      eyes: 0x5a3420,
      hairstyle: 5,
      extra: 'spectacles',
      pattern: 1,
      calmDown: [0.1, 0.8, 0.2, 0],
    },
  ],
  normal: [
    {
      name: 'Blitz',
      build: 'normal',
      skin: 0x8a5436,
      hair: 0x35c8ff,
      eyes: 0x3a2618,
      hairstyle: 6,
      sportGlasses: true,
      pattern: 4,
      calmDown: [0, 0.6, 0.2, 0.3],
    },
    {
      name: 'Nova',
      build: 'tender',
      skin: 0xe9a77c,
      hair: 0xf2f4fa,
      eyes: 0x6a5ad0,
      hairstyle: 8,
      lashes: true,
      extra: 'headband',
      head: 0x1a1d2b,
      pattern: 4,
      calmDown: [0, 0.35, 0, 0.35],
    },
  ],
  proLevel: [
    {
      name: 'Titan',
      build: 'giant',
      angular: true,
      skin: 0xc98a5e,
      hair: 0x1c1418,
      eyes: 0x6a4424,
      hairstyle: 9,
      beard: true,
      extra: 'headband',
      brows: 1.5,
      pattern: 5,
      calmDown: [0, -0.2, 0, 0.65],
    },
    {
      name: 'Viper',
      build: 'normal',
      skin: 0xf2c9a4,
      hair: 0x5ad04a,
      eyes: 0x2f9a4a,
      hairstyle: 0,
      extra: 'visor',
      head: 0x1a1d2b,
      brows: 1.2,
      pattern: 5,
      calmDown: [0, 0.3, 0, 0.6],
    },
  ],
};
const PARTNER = [
  {
    name: 'Mia',
    build: 'tender',
    skin: 0xe9a77c,
    hair: 0xc2452d,
    eyes: 0x4a8a4a,
    hairstyle: 8,
    lashes: true,
    pattern: 0,
  },
  {
    name: 'Sunny',
    build: 'normal',
    skin: 0xf2b98f,
    hair: 0xe0b04e,
    eyes: 0x3f7bb0,
    hairstyle: 1,
    extra: 'visor',
    pattern: 1,
    calmDown: [0.15, 0.85, 0.25, 0],
  },
];
const EXTRA = [null, 'spectacles', 'sunglasses', 'headband', 'hat', 'crownHat', null, 'headphones'],
  EYES = [0x5a3a24, 0x3f7bb0, 0x4a8a4a, 0x7a5a30];

// near: front or back, i: position in the team, human: { name, config } or nothing for the computer
export function looks(near, i, human, skill, choice = (near ? 'p' : 'r') + i) {
  // choice: computer player p0, p1 (partner) or r0, r1 (rivals of the level). Each can stand on both sides.
  let typeOf = (choice[0] === 'p' ? PARTNER : RIVALS[skill] || RIVALS.normal)[choice[1]];
  const k = human?.config,
    tint = (id) => {
      const f = AVATAR_PARTS.find((e) => e.id === id)?.tint;
      return f && parseInt((f[k[id]] ?? f[0]).slice(1), 16);
    };
  if (k && tint('skinTone') !== undefined) {
    const tender = k.hairstyle === 2 || k.hairstyle === 3;
    typeOf = {
      build: tender ? 'tender' : 'normal',
      lashes: tender,
      skin: tint('skinTone'),
      hair: tint('hairColor'),
      shoe: tint('shoeColor'),
      eyes: EYES[k.eyeStyle] ?? EYES[0],
      hairstyle: k.hairstyle,
      extra: EXTRA[k.extra],
      beard: k.extra === 6,
      pattern: k.pattern,
    };
  }
  return {
    ...(near ? BLUE : ROT),
    ...typeOf,
    name: human?.name || typeOf.name || '',
    no: String(i + 1),
    facing: near ? 0 : Math.PI,
  };
}
