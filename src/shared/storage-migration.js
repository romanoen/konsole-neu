// The first versions of the console stored everything under German names. This copies the old entries once,
// so nobody loses their character, their records or what the game has learned about their swing. Import it before anything that reads the storage.

const AVATAR = {
  haut: 'skinTone',
  frisur: 'hairstyle',
  haar: 'hairColor',
  augen: 'eyeStyle',
  mund: 'mouth',
  trikot: 'jersey',
  muster: 'pattern',
  hose: 'pants',
  schuhe: 'shoeColor',
};
const HISTORY = { obst: 'fruit', spuk: 'haunted', zuletzt: 'lastTime', sek: 'secs', wert: 'value', einheit: 'unit' };
const SWING_FORM = {
  tempoVoll: 'tempoFull',
  voll: 'full',
  hebel: 'leverArm',
  ausholen: 'backswing',
  sitzend: 'seated',
  schwelle: 'swingThreshold',
  kalib: 'calibration',
  mitte: 'centre',
  je: 'perKind',
  oben: 'above',
  unten: 'below',
  mass: 'measure',
  steil: 'steep',
  muster: 'pattern',
  gespielt: 'playedOnce',
  fest: 'fixed',
};

// [old key, new key, names inside the stored JSON (key: new name), changed values]
const MOVES = [
  ['name', 'player.name'],
  ['avatar', 'player.avatar', AVATAR],
  ['rolle', 'player.role'],
  ['verlauf', 'player.history', HISTORY],
  ['cursor', 'player.cursor', null, { immer: 'always', halten: 'holding' }],
  ['gid', 'guest.id'],
  ['gastname', 'guest.name'],
  ['gastfigur', 'guest.avatar', AVATAR],
  ['app', 'guest.app'],
  ['obst-best', 'fruit.best'],
  ['links', 'tennis.leftHanded'],
  ['nahton', 'tennis.phoneSound'],
  ['tennis3', 'tennis.learned', { eingespielt: 'warmedUp' }],
  [
    'tennis-menue',
    'tennis.menu',
    { ort: 'venue', art: 'mode', staerke: 'skill', laenge: 'matchLength' },
    { stadion: 'stadium', strand: 'beach', locker: 'relaxed', profi: 'proLevel' },
  ],
  ['schwungform', 'tennis.swingForm', SWING_FORM],
];

function translate(node, names, values) {
  if (Array.isArray(node)) return node.map((item) => translate(item, names, values));
  if (node && typeof node === 'object')
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) => [names[key] ?? key, translate(value, names, values)]),
    );
  return values?.[node] ?? node;
}

for (const [oldKey, newKey, names, values] of MOVES)
  try {
    const old = localStorage.getItem(oldKey);
    if (old === null || localStorage.getItem(newKey) !== null) continue;
    localStorage.setItem(
      newKey,
      names ? JSON.stringify(translate(JSON.parse(old), names, values)) : (values?.[old] ?? old),
    );
  } catch {
    // Unreadable or no storage: the console simply starts fresh
  }
