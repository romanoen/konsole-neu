import { loadAudioPack } from '@console/audio';
// Music in the intro, in the menu, between games and after the match. It is off during rallies.
// The TV says several times per second how loud it should be (`music` in the game). If it stops doing so (pause), the music goes silent.
// Every music file is a loop cut exactly to the beat, with 0.25 s of lead-in before and after, so the jump cannot be heard.
const PRIOR = 0.25,
  LOUD = 0.5; // LOUD: share at full level, so cheering and hits have room above it
export const TRACKS = {
  disco: { name: 'Disco', matchLength: 66.54546 },
  house: { name: 'House', matchLength: 45 },
  party: { name: 'Party', matchLength: 46.82927 },
  stadium: { name: 'Stadium', matchLength: 85.81819 },
};
const SOLID = 'house'; // This track is chosen for now. The others are in assets/raw/unused-music/. To ship one, move it to assets/audio/music-<name>/.

export class Music {
  constructor(sounds) {
    this.sounds = sounds;
    this.buffers = {};
    this.goal = [0, 1];
    this.choice = SOLID;
    this.loadTrack(this.choice);
  }
  // Only the chosen track is loaded: unpacked, each one needs 15 to 30 MB of memory
  loadTrack(id) {
    if (!TRACKS[id]) return Promise.resolve();
    return (this.buffers[id] ||= loadAudioPack('tennis', 'music-' + id)
      .then((pack) => {
        const z = atob(pack[id]),
          a = Uint8Array.from(z, (c) => c.charCodeAt(0));
        return this.sounds.ctx.decodeAudioData(a.buffer);
      })
      .then((b) => {
        if (this.choice === id) {
          this.readySet = { id, b };
          if (this.goal[0] > 0 && !this.isRunning) this.playSound(true);
        }
      })
      .catch(() => {
        delete this.buffers[id];
      }));
  }
  // level 0..1, bright 0..1 (0 sounds like through a wall), fresh: from the start on the one, duration: length of the transition in s
  setAll(level, bright = 1, isNew = false, duration = 0.5) {
    level *= LOUD;
    this.goal = [level, bright];
    clearTimeout(this.silent);
    if (level > 0) this.silent = setTimeout(() => this.stopShot(0.4), 1500);
    if (isNew && level > 0) {
      this.stopShot(0.03);
      return this.playSound(true);
    }
    if (!this.isRunning) {
      if (level > 0) this.playSound(false);
      return;
    }
    if (level <= 0) return this.stopShot(duration);
    const { g, f } = this.isRunning,
      t = this.sounds.ctx.currentTime;
    g.gain.setTargetAtTime(level, t, duration / 3);
    f.frequency.setTargetAtTime(this.boundary(bright), t, duration / 3);
  }
  boundary(bright) {
    return 420 * (19000 / 420) ** bright;
  }
  playSound(isNew) {
    const c = this.sounds.ctx;
    if (!this.readySet || !c || c.state === 'closed') return;
    const { id, b } = this.readySet,
      L = TRACKS[id].matchLength,
      [level, bright] = this.goal,
      t = c.currentTime + 0.01,
      startAt = isNew ? 0 : this.spotOf || 0;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = b;
    s.loop = true;
    s.loopStart = PRIOR;
    s.loopEnd = PRIOR + L;
    f.type = 'lowpass';
    f.Q.value = 0.5;
    f.frequency.value = this.boundary(bright);
    g.gain.setValueAtTime(isNew ? level : 0, t);
    if (!isNew) g.gain.setTargetAtTime(level, t, 0.25);
    s.connect(f).connect(g).connect(this.sounds.outlets.target);
    s.start(t, PRIOR + startAt);
    this.isRunning = { s, g, f, t: t - startAt, L };
  }
  // Fade out and remember the position. It continues there, unless somebody wants it from the start.
  stopShot(duration) {
    const l = this.isRunning;
    if (!l) return;
    this.isRunning = null;
    const t = this.sounds.ctx.currentTime;
    this.spotOf = (t - l.t) % l.L;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setTargetAtTime(0, t, duration / 3);
    l.s.stop(t + duration * 1.6 + 0.02);
  }
}
