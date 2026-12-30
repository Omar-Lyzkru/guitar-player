/** Surfaces drawn in code: wood, cloth, tolex, pearl. Nothing to download. */
import * as T from 'three';

export function rng(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const canvas = (w: number, h: number) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d')!] as const; };
export const toTexture = (c: HTMLCanvasElement, o: { repeat?: [number, number]; color?: boolean } = {}) => {
  const t = new T.CanvasTexture(c);
  if (o.color !== false) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.repeat); }
  return t;
};

const kept = new Map<string, T.Texture>();
/** Shared surfaces are drawn once and never thrown away. */
export const shared = (key: string, make: () => T.Texture) => { let t = kept.get(key); if (!t) { t = make(); t.userData.shared = true; kept.set(key, t); } return t; };

/** Long wavering grain lines over whatever is already there. */
export function grain(g: CanvasRenderingContext2D, w: number, h: number, o: { dark: string; light?: string; n?: number; seed?: number; wave?: number; alpha?: number }) {
  const r = rng(o.seed ?? 5), n = o.n ?? 150, wave = o.wave ?? 14;
  const a1 = r() * 6, a2 = r() * 6;
  for (let i = 0; i < n; i++) {
    const y0 = r() * h, amp = wave * (0.4 + r()), ph = a1 + (y0 / h) * 3;
    g.strokeStyle = r() < 0.72 || !o.light ? o.dark : o.light;
    g.globalAlpha = (0.05 + r() * 0.24) * (o.alpha ?? 1);
    g.lineWidth = 0.5 + r() * r() * 5;
    g.beginPath();
    for (let x = 0; x <= w; x += w / 40) g.lineTo(x, y0 + Math.sin((x / w) * 4 + ph) * amp + Math.sin((x / w) * 11 + a2 + y0 * 0.02) * amp * 0.25);
    g.stroke();
  }
  // Pores
  for (let i = 0; i < n * 9; i++) { g.globalAlpha = (0.1 + r() * 0.3) * (o.alpha ?? 1); g.fillStyle = o.dark; g.fillRect(r() * w, r() * h, 3 + r() * 12, 0.8); }
  g.globalAlpha = 1;
}

export const WOODS: Record<string, [string, string, string]> = {
  maple: ['#e2b678', '#a86f33', '#f3d7a4'], rosewood: ['#5b3222', '#22100a', '#87543a'], ebony: ['#231d1b', '#070606', '#433934'],
  mahogany: ['#7f4227', '#3b190d', '#a8633e'], spruce: ['#e6bf85', '#b07f42', '#f5dcae'], stage: ['#7a4a2b', '#2c160b', '#a5693f'], ash: ['#d8ad74', '#7d5226', '#efd2a0'],
};
export const wood = (kind: string, repeat: [number, number] = [1, 1]) => shared(`wood-${kind}-${repeat}`, () => {
  const [c, g] = canvas(1024, 256), [a, b, l] = WOODS[kind] ?? WOODS.maple;
  g.fillStyle = a; g.fillRect(0, 0, 1024, 256);
  grain(g, 1024, 256, { dark: b, light: l, n: 130, seed: kind.length * 7 + 3 });
  return toTexture(c, { repeat });
});

/** Boards with gaps, nails and scuffs. */
export const planks = () => shared('planks', () => {
  const S = 1024, [c, g] = canvas(S, S), r = rng(11), [a, b, l] = WOODS.stage;
  for (let i = 0; i < 8; i++) {
    const y = i * 128, [p, q] = canvas(S, 128);
    q.fillStyle = a; q.fillRect(0, 0, S, 128); q.fillStyle = r() < 0.5 ? '#000' : '#ffd9a0'; q.globalAlpha = r() * 0.2; q.fillRect(0, 0, S, 128); q.globalAlpha = 1;
    grain(q, S, 128, { dark: b, light: l, n: 70, seed: i * 13 + 4, wave: 7 });
    const cut = r() * S;
    g.drawImage(p, 0, y);
    g.fillStyle = '#0d0603'; g.fillRect(0, y, S, 4); g.fillRect(cut, y, 4, 128);
    for (const x of [cut - 16, cut + 20]) for (const d of [30, 98]) { g.beginPath(); g.arc(x, y + d, 3.5, 0, 7); g.fill(); }
  }
  g.strokeStyle = '#ffe9c8';
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.04 + r() * 0.08; g.lineWidth = 0.6 + r() * 2; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 240, y + (r() - 0.5) * 100); g.stroke(); }
  g.globalAlpha = 1;
  return toTexture(c, { repeat: [2, 2] });
});

/** Bump maps for cloth, plastic and leather. */
export const bump = (kind: 'knit' | 'denim' | 'leather' | 'fur' | 'felt', repeat: [number, number] = [4, 4]) => shared(`bump-${kind}-${repeat}`, () => {
  const S = 256, [c, g] = canvas(S, S), r = rng(kind.length + 2);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  if (kind === 'knit') for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) {
    for (const k of [0, 1]) { g.save(); g.translate(x + 8 + k * 16, y + 16); g.rotate(k ? -0.42 : 0.42); const f = g.createRadialGradient(0, 0, 1, 0, 0, 16); f.addColorStop(0, '#fff'); f.addColorStop(1, '#2a2a2a'); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, 7.5, 18, 0, 0, 7); g.fill(); g.restore(); }
  }
  if (kind === 'denim') { g.lineWidth = 3; for (let i = -S; i < S; i += 8) { g.strokeStyle = i % 16 ? '#a8a8a8' : '#505050'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); } }
  if (kind === 'leather') for (let i = 0; i < 900; i++) { g.strokeStyle = r() < 0.5 ? '#606060' : '#a4a4a4'; g.lineWidth = 1 + r(); g.beginPath(); g.ellipse(r() * S, r() * S, 3 + r() * 7, 3 + r() * 5, r() * 3, 0, 7); g.stroke(); }
  if (kind === 'fur') for (let i = 0; i < 3200; i++) { const v = 60 + r() * 180; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.6; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 9, y + 14 + r() * 12); g.stroke(); }
  if (kind === 'felt') for (let i = 0; i < 9000; i++) { const v = 90 + r() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * S, r() * S, 2, 2); }
  return toTexture(c, { repeat, color: false });
});

/** The tough, pebbled covering on amps and cases. */
export const tolex = (color: string) => shared(`tolex-${color}`, () => {
  const S = 256, [c, g] = canvas(S, S), r = rng(9);
  g.fillStyle = color; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.globalAlpha = 0.05 + r() * 0.12; g.beginPath(); g.ellipse(r() * S, r() * S, 1.5 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  return toTexture(c, { repeat: [3, 2] });
});
export const grille = (a: string, b: string) => shared(`grille-${a}-${b}`, () => {
  const S = 128, [c, g] = canvas(S, S);
  g.fillStyle = a; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < S; x += 8) { g.fillStyle = (x + y) % 32 < 8 ? b : '#0006'; g.fillRect(x, y, 5, 5); }
  return toTexture(c, { repeat: [5, 4] });
});

export function drawPearl(g: CanvasRenderingContext2D, w: number, h: number, hue = '#eef2f0', seed = 3) {
  const r = rng(seed);
  g.fillStyle = hue; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, s = w * (0.03 + r() * 0.13), f = g.createRadialGradient(x, y, 0, x, y, s);
    f.addColorStop(0, ['#ffffffcc', '#bfe0e855', '#f3c9d955', '#cfd6e666', '#9aa7a555'][i % 5]); f.addColorStop(1, '#ffffff00');
    g.fillStyle = f; g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(1, 0.4 + r() * 0.5); g.translate(-x, -y); g.fillRect(x - s, y - s, s * 2, s * 2); g.restore();
  }
}
export const pearl = (hue?: string) => shared(`pearl-${hue}`, () => { const [c, g] = canvas(256, 256); drawPearl(g, 256, 256, hue); return toTexture(c); });
export function drawTortoise(g: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(21);
  g.fillStyle = '#7a2411'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { g.fillStyle = ['#1c0704', '#b8501c', '#e08a34', '#3a0e07', '#93300f'][i % 5]; g.globalAlpha = 0.25 + r() * 0.35; g.beginPath(); const x = r() * w, y = r() * h, s = w * (0.01 + r() * 0.045); for (let k = 0; k < 8; k++) { const d = s * (0.5 + r()); g.lineTo(x + Math.cos(k * 0.785) * d * 1.6, y + Math.sin(k * 0.785) * d); } g.closePath(); g.fill(); }
  g.globalAlpha = 1;
}
/** Soft round glow, for lamps and dust. */
export const glow = () => shared('glow', () => { const [c, g] = canvas(128, 128), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(0.25, '#ffffff99'); f.addColorStop(1, '#ffffff00'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return toTexture(c); });
export const beam = () => shared('beam', () => { const [c, g] = canvas(4, 256), f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#fff'); f.addColorStop(0.5, '#555'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, 0, 4, 256); return toTexture(c); });
