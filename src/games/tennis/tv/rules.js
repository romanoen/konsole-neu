// The most important rules of tennis, no more: 15, 30, 40, deuce, advantage. One player serves the whole game, alternating
// from the right and the left, diagonally into the service box, with a second attempt. No sets, no tie-break, no let.
// Team 0 is NEAR (front), 1 is FAR.
export class Score {
  constructor({ matchLength = 1, firstOne = 0 } = {}) {
    Object.assign(this, { matchLength, firstOne, pts: [0, 0], gamesWon: [0, 0], attempt: 1 });
  }
  get playedOnce() {
    return this.pts[0] + this.pts[1];
  }
  get serveBy() {
    return (this.firstOne + this.gamesWon[0] + this.gamesWon[1]) % 2;
  }
  // 1: from the right, -1: from the left, always as seen by the server
  get side() {
    return this.playedOnce % 2 ? -1 : 1;
  }
  // Serve missed. true: double fault, the point is lost
  mistakes() {
    if (this.attempt === 1) {
      this.attempt = 2;
      return false;
    }
    return true;
  }
  point(team) {
    this.attempt = 1;
    const p = this.pts;
    p[team]++;
    if (p[team] < 4 || p[team] - p[1 - team] < 2) return { gameOf: false, match: false };
    this.gamesWon[team]++;
    this.pts = [0, 0];
    return { gameOf: true, match: this.gamesWon[team] >= this.matchLength };
  }
  get matchball() {
    return [0, 1].some(
      (t) => this.pts[t] >= 3 && this.pts[t] > this.pts[1 - t] && this.gamesWon[t] + 1 >= this.matchLength,
    );
  }
}
