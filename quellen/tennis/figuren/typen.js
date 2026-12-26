// Wer auf dem Platz steht: Trikots der beiden Mannschaften, die Rivalen je Schwierigkeit und der Avatar eines Menschen.
const BLAU = { shirt: 0x1f6bff, zwei: 0xf7fafe, accent: 0xff8a1f, bottom: 0xf4f7fc, head: 0xff8a1f, band: 0xffffff, shoe: 0x2f7bff, racket: 0xf26a21, grip: 0x222838 };
const ROT = { shirt: 0xe8283f, zwei: 0x1a1d2b, accent: 0xffc21a, bottom: 0x1d2030, head: 0xffffff, band: 0xffffff, shoe: 0xe8283f, racket: 0xe8283f, grip: 0xffffff };
// ruhe: Gesicht, wenn gerade nichts los ist (Mund offen, Laecheln, Brauen hoch, grimmig)
const RIVALEN = {
  locker: [{ name: 'Kiki', statur: 'zart', skin: 0xf2b98f, hair: 0xff6fb1, eyes: 0x4a9a5a, frisur: 3, wimpern: true, muster: 2, ruhe: [0.25, 0.9, 0.35, 0] }, { name: 'Momo', statur: 'normal', skin: 0x7d4a30, hair: 0x2a1b22, eyes: 0x5a3420, frisur: 5, extra: 'brille', muster: 1, ruhe: [0.1, 0.8, 0.2, 0] }],
  normal: [{ name: 'Blitz', statur: 'normal', skin: 0x8a5436, hair: 0x35c8ff, eyes: 0x3a2618, frisur: 6, sportbrille: true, muster: 4, ruhe: [0, 0.6, 0.2, 0.3] }, { name: 'Nova', statur: 'zart', skin: 0xe9a77c, hair: 0xf2f4fa, eyes: 0x6a5ad0, frisur: 8, wimpern: true, extra: 'stirnband', head: 0x1a1d2b, muster: 4, ruhe: [0, 0.35, 0, 0.35] }],
  profi: [{ name: 'Titan', statur: 'riese', kantig: true, skin: 0xc98a5e, hair: 0x1c1418, eyes: 0x6a4424, frisur: 9, bart: true, extra: 'stirnband', brauen: 1.5, muster: 5, ruhe: [0, -0.2, 0, 0.65] }, { name: 'Viper', statur: 'normal', skin: 0xf2c9a4, hair: 0x5ad04a, eyes: 0x2f9a4a, frisur: 0, extra: 'visier', head: 0x1a1d2b, brauen: 1.2, muster: 5, ruhe: [0, 0.3, 0, 0.6] }],
};
const PARTNER = [{ name: 'Mia', statur: 'zart', skin: 0xe9a77c, hair: 0xc2452d, eyes: 0x4a8a4a, frisur: 8, wimpern: true, muster: 0 }, { name: 'Sunny', statur: 'normal', skin: 0xf2b98f, hair: 0xe0b04e, eyes: 0x3f7bb0, frisur: 1, extra: 'visier', muster: 1, ruhe: [0.15, 0.85, 0.25, 0] }];
const EXTRA = [null, 'brille', 'sonnenbrille', 'stirnband', 'muetze', 'krone', null, 'hoerer'], AUGEN = [0x5a3a24, 0x3f7bb0, 0x4a8a4a, 0x7a5a30];

// nah: vorne oder hinten, i: Platz in der Mannschaft, mensch: { name, konf } oder nichts fuer den Computer
export function aussehen(nah, i, mensch, staerke, wahl = (nah ? 'p' : 'r') + i) {      // wahl: Computerspieler p0, p1 (Partner) oder r0, r1 (Rivalen der Stufe). Jeder kann auf beiden Seiten stehen.
  let typ = (wahl[0] === 'p' ? PARTNER : RIVALEN[staerke] || RIVALEN.normal)[wahl[1]]; const k = mensch?.konf, farbe = (id) => { const f = window.AVATARTEILE?.TEILE.find((e) => e.id === id)?.farbe; return f && parseInt((f[k[id]] ?? f[0]).slice(1), 16); };
  if (k && farbe('haut') !== undefined) { const zart = k.frisur === 2 || k.frisur === 3; typ = { statur: zart ? 'zart' : 'normal', wimpern: zart, skin: farbe('haut'), hair: farbe('haar'), shoe: farbe('schuhe'), eyes: AUGEN[k.augen] ?? AUGEN[0], frisur: k.frisur, extra: EXTRA[k.extra], bart: k.extra === 6, muster: k.muster }; }
  return { ...(nah ? BLAU : ROT), ...typ, name: mensch?.name || typ.name || '', no: String(i + 1), facing: nah ? 0 : Math.PI };
}
