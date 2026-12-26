// What can be changed about the avatar. Used by phone, TV and games (@console/avatar). The names are in the shell's language pack: avatar.<id>
// Every choice is a number. With tint it shows colored dots, otherwise pictures from avatar/<id>-<nr>.png. gaze: where the camera moves
const PARTS = [
  {
    id: 'skinTone',
    gaze: 'face',
    tint: ['#fbd9bd', '#f2b98f', '#e9a77c', '#c98a5e', '#a9694a', '#7d4a30', '#56321f', '#9fd08a'],
  },
  { id: 'hairstyle', gaze: 'head', num: 8 },
  {
    id: 'hairColor',
    gaze: 'head',
    tint: ['#251a2e', '#5b2f1c', '#96582c', '#e0b04e', '#c2452d', '#d8dde6', '#3f7be0', '#ff6fb1'],
  },
  { id: 'eyeStyle', gaze: 'face', num: 4 },
  { id: 'mouth', gaze: 'face', num: 4 },
  { id: 'extra', gaze: 'head', num: 8 },
  {
    id: 'jersey',
    gaze: 'above',
    tint: ['#2f6fd6', '#e02d43', '#2fae94', '#ffb02e', '#7a4fd0', '#ff6fb1', '#f4f7fc', '#1f2747'],
  },
  { id: 'pattern', gaze: 'above', num: 4 },
  {
    id: 'pants',
    gaze: 'below',
    tint: ['#1f2747', '#3f7be0', '#f4f7fc', '#6b7690', '#2fae94', '#e02d43', '#ffb02e', '#7a4fd0'],
  },
  {
    id: 'shoeColor',
    gaze: 'shoeColor',
    tint: ['#f4f7fc', '#e02d43', '#ff7a1a', '#ffd84a', '#2fae94', '#3f7be0', '#7a4fd0', '#1f2747'],
  },
];
const DEFAULTS = {
  skinTone: 2,
  hairstyle: 0,
  hairColor: 1,
  eyeStyle: 0,
  mouth: 0,
  extra: 0,
  jersey: 0,
  pattern: 1,
  pants: 0,
  shoeColor: 0,
};

export { PARTS, DEFAULTS };
