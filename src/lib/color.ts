/**
 * Clareia uma cor até ela aparecer bem no fundo escuro, sem mudar o tom (azul continua azul).
 * As cores das categorias ficam guardadas como sempre; isto vale só na hora de mostrar.
 */
export function onDark(hex: string, minLight = 0.68): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (l >= minLight) return hex;
  let s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (s > 0.15) s = Math.max(s, 0.6); // cinza continua cinza
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const c = (1 - Math.abs(2 * minLight - 1)) * s;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const o = minLight - c / 2;
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
  return `#${rgb.map((v) => Math.round((v + o) * 255).toString(16).padStart(2, '0')).join('')}`;
}
