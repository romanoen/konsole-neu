// An even clock for the pictures. The page starts computing a picture a few milliseconds earlier or later each time, but the screen
// shows them evenly. Whoever moves things by the raw time makes the ball jump unevenly, and that looks like stuttering at 60 fps.
let clock = 0;
let previous = 0;
let period = 1000 / 60;
let recent = [];

/** now: raw time of this picture in ms. Returns the time to move things by. */
export function steady(now) {
  const passed = now - previous;
  previous = now;
  if (passed <= 0 || passed > 250) return (clock = now); // just started or in the background
  recent.push(passed);
  if (recent.length === 41) {
    period = recent.sort((a, b) => a - b)[20]; // the usual time between two pictures, single late ones do not count
    recent = [];
  }
  const pictures = Math.max(1, Math.round(passed / period)); // 2: one was left out, then things really have to move twice as far
  clock += pictures * period;
  clock += (now - clock) * 0.05; // never drifts away from the real time
  if (Math.abs(now - clock) > 25) clock = now;
  return clock;
}
