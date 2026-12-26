// What the console has to know about the game before it starts. All fields: docs/creating-a-game.md
export default {
  order: 100, // position on the start screen, small numbers first
  tint: '#41c8ff', // color of the card
  deep: '#14305f', // background behind it
  multiplayer: true, // may friends join?
  motion: 'pointer', // 'pointer': the phone moves a pointer, 'raw': the phone page gets all sensor data, 'none': only touch
};
