// Vibration in the browser.

// Android: built in. iPhone: up to iOS 26.4 via a switch, after that Apple no longer allows it.
export class Haptics {
  constructor() {
    this.real = typeof navigator.vibrate === 'function';
    if (this.real) return;
    const box = document.createElement('div');
    box.innerHTML = '<input type="checkbox" switch id="hapticSwitch" tabindex="-1"><label for="hapticSwitch"></label>';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
    document.body.append(box);
    this.label = box.lastChild;
  }
  tick() {
    this.hit({ power: 0.2 });
  }
  hit({ power = 0.5, smash, dull }) {
    if (navigator.vibrate)
      return navigator.vibrate(smash ? [70, 25, 45] : dull ? [12, 30, 12] : Math.round(18 + 34 * power));
    const n = smash ? 4 : dull ? 1 : 2;
    for (let i = 0; i < n; i++) setTimeout(() => this.label.click(), i * 28);
  }
}
