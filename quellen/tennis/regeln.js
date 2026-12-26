// Die wichtigsten Tennisregeln, mehr nicht: 15, 30, 40, Einstand, Vorteil. Einer schlaegt das ganze Spiel auf, abwechselnd
// von rechts und links, diagonal ins Aufschlagfeld, mit einem zweiten Versuch. Keine Saetze, kein Tiebreak, kein Netzaufschlag.
// Mannschaft 0 ist NAH (vorne), 1 ist FERN.
export class Stand {
  constructor({ laenge = 1, erster = 0 } = {}) { Object.assign(this, { laenge, erster, pts: [0, 0], spiele: [0, 0], versuch: 1 }); }
  get gespielt() { return this.pts[0] + this.pts[1]; }
  get aufschlag() { return (this.erster + this.spiele[0] + this.spiele[1]) % 2; }
  // 1: von rechts, -1: von links, immer aus Sicht des Aufschlaegers
  get seite() { return this.gespielt % 2 ? -1 : 1; }
  // Aufschlag daneben. true: Doppelfehler, der Punkt ist weg
  fehler() { if (this.versuch === 1) { this.versuch = 2; return false; } return true; }
  punkt(team) {
    this.versuch = 1; const p = this.pts; p[team]++;
    if (p[team] < 4 || p[team] - p[1 - team] < 2) return { spiel: false, match: false };
    this.spiele[team]++; this.pts = [0, 0]; return { spiel: true, match: this.spiele[team] >= this.laenge };
  }
  get matchball() { return [0, 1].some((t) => this.pts[t] >= 3 && this.pts[t] > this.pts[1 - t] && this.spiele[t] + 1 >= this.laenge); }
}
