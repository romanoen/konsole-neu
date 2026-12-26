// The clay court on the beach, painted.
import { t } from '@console/i18n';
import { random } from './shapes.js';

/* ---------- The court ---------- */
export const B = 24,
  T = 38; // size of the paved area, after that it blends into the beach
export function courtImage(FONT) {
  const w = 1280,
    h = 2026,
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    u = w / B,
    X = (x) => (x / B + 0.5) * w,
    Z = (z) => (z / T + 0.5) * h;
  g.fillStyle = '#c79c67';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0b87f';
  g.fillRect(X(-5.485), Z(-11.885), 10.97 * u, 23.77 * u);
  // Raking leaves fine tracks, plus bright and dark spots
  const blob = (x, z, rx, rz, f) => {
    g.save();
    g.translate(X(x), Z(z));
    g.scale(rx * u, rz * u);
    const k = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    k.addColorStop(0, f);
    k.addColorStop(1, f.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = k;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  for (let i = 0; i < 90; i++)
    blob(
      (random() - 0.5) * B,
      (random() - 0.5) * T,
      0.8 + random() * 2.6,
      0.6 + random() * 2,
      random() < 0.5 ? 'rgba(255,226,170,.09)' : 'rgba(122,70,30,.03)',
    );
  g.lineWidth = 1.2;
  for (let x = -B / 2; x < B / 2; x += 0.13) {
    g.strokeStyle = random() < 0.5 ? 'rgba(255,232,190,.13)' : 'rgba(110,62,26,.10)';
    g.beginPath();
    for (let z = -T / 2; z <= T / 2; z += 1) g.lineTo(X(x + Math.sin(z * 0.35 + x * 0.2) * 0.12), Z(z));
    g.stroke();
  }
  for (const s of [-1, 1]) {
    blob(0, s * 12.3, 3.6, 1.0, 'rgba(255,232,190,.34)');
    blob(-1.5, s * 11.5, 1.7, 0.7, 'rgba(120,68,28,.13)');
    blob(1.6, s * 12.7, 1.5, 0.6, 'rgba(120,68,28,.12)');
  }
  // Skid marks and ball marks
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const s = random() < 0.5 ? -1 : 1,
      x = (random() - 0.5) * 11,
      z = s * (9.5 + random() * 4),
      a = (random() - 0.5) * 0.8,
      l = 0.3 + random() * 0.8;
    g.strokeStyle = `rgba(116,66,28,${0.07 + random() * 0.09})`;
    g.lineWidth = (0.07 + random() * 0.07) * u;
    g.beginPath();
    g.moveTo(X(x), Z(z));
    g.lineTo(X(x + Math.cos(a) * l), Z(z + Math.sin(a) * l));
    g.stroke();
  }
  for (let i = 0; i < 120; i++) {
    g.save();
    g.translate(X((random() - 0.5) * 9.5), Z((random() - 0.5) * 23));
    g.rotate((random() - 0.5) * 0.8);
    g.fillStyle = `rgba(118,68,30,${0.1 + random() * 0.12})`;
    g.beginPath();
    g.ellipse(0, 0, 2.6, 5, 0, 0, 7);
    g.fill();
    g.restore();
  }
  g.fillStyle = 'rgba(255,240,208,.42)';
  g.font = `italic 900 ${1.9 * u}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const s of [-1, 1]) g.fillText(t('board.beach'), X(0), Z(s * 14.9), 11 * u);
  // Grain
  const b = g.getImageData(0, 0, w, h),
    q = b.data;
  for (let i = 0; i < q.length; i += 4) {
    const n = (random() - 0.5) * 26;
    q[i] += n;
    q[i + 1] += n;
    q[i + 2] += n * 0.8;
  }
  g.putImageData(b, 0, 0);
  // Lines: white, but slightly worn by the sand
  const lines = [
    [11.07, 0.13, 0, 11.885],
    [11.07, 0.13, 0, -11.885],
    [8.23, 0.09, 0, 6.4],
    [8.23, 0.09, 0, -6.4],
    [0.09, 12.8, 0, 0],
  ];
  for (const s of [-1, 1])
    lines.push([0.1, 23.87, s * 5.485, 0], [0.09, 23.8, s * 4.115, 0], [0.09, 0.32, 0, s * 11.7]);
  g.fillStyle = 'rgba(112,62,26,.24)';
  for (const [a, l, x, z] of lines) g.fillRect(X(x - a / 2) - 2, Z(z - l / 2) - 2, a * u + 4, l * u + 5);
  g.fillStyle = '#fffaf0';
  for (const [a, l, x, z] of lines) g.fillRect(X(x - a / 2), Z(z - l / 2), a * u, l * u);
  g.fillStyle = 'rgba(224,184,127,.5)';
  for (let i = 0; i < 700; i++) {
    const [a, l, x, z] = lines[Math.floor(random() * lines.length)];
    g.fillRect(X(x + (random() - 0.5) * a), Z(z + (random() - 0.5) * l), 1 + random() * 3, 1 + random() * 2);
  }
  // At the edge the beach blows over it
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 520; i++) {
    const k = random() * 2 * (B + T),
      [x, z] =
        k < B
          ? [k - B / 2, -T / 2]
          : k < 2 * B
            ? [k - B * 1.5, T / 2]
            : k < 2 * B + T
              ? [-B / 2, k - 2 * B - T / 2]
              : [B / 2, k - 2 * B - T * 1.5];
    blob(x, z, 0.7 + random() * 1.7, 0.7 + random() * 1.7, 'rgba(0,0,0,.9)');
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
