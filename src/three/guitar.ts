/**
 * A guitar, built from your choices. One unit is 10 cm. The bridge is at x = 0 and the nut at x = 6.48,
 * the thick string is on the +y side, and the face of the body is z = 0 looking towards +z.
 */
import * as T from 'three';
import { mix, type GuitarSpec } from '../lib/look.ts';
import { add, bar, flatUV, mirror, outline, slab, tube, type Pt } from './build.ts';
import { canvas, drawPearl, drawTortoise, grain, pearl, rng, shared, toTexture, wood, WOODS } from './textures.ts';

export const SCALE = 6.48;
const fretX = (n: number) => SCALE / 2 ** (n / 12);
const TAU = Math.PI * 2;

type Body = { pts: Pt[]; depth: number; bevel: number; neckTo: number; guard?: Pt[]; knobs: [number, number][]; jack: [number, number, number]; bridge: 'trem' | 'tom' | 'plate' | 'pin'; straps: [Pt, Pt]; switch?: [number, number]; screws?: [number, number][] };
const BODIES: Record<string, Body> = {
  double: {
    pts: [[-1.62, 0], [-1.54, 0.78], [-1.14, 1.42], [-0.42, 1.68], [0.42, 1.45], [1.05, 1.16], [1.62, 1.18], [2.2, 1.42], [2.8, 1.52], [3.24, 1.36], [3.2, 1.04], [2.82, 0.76], [2.48, 0.46], [2.4, 0.2], [2.4, -0.2], [2.3, -0.5], [2.34, -0.78], [2.62, -1.06], [2.72, -1.34], [2.46, -1.5], [1.98, -1.4], [1.4, -1.17], [0.86, -1.12], [0.18, -1.34], [-0.52, -1.62], [-1.2, -1.38], [-1.56, -0.76]],
    depth: 0.45, bevel: 0.13, neckTo: 2.4, bridge: 'trem', straps: [[3.2, 1.2], [-1.62, 0]], jack: [-1.08, -0.42, 0], knobs: [[0.12, -0.72], [-0.28, -0.98], [-0.72, -1.14]], switch: [0.62, -0.72],
    guard: [[0.3, 0.42], [0.62, 0.86], [1.2, 0.98], [1.7, 1.02], [2.2, 1.2], [2.62, 1.22], [2.72, 0.96], [2.42, 0.62], [2.3, 0.3, 1], [1.86, 0.3, 1], [1.86, -0.3, 1], [2.24, -0.32, 1], [2.16, -0.62], [2.26, -0.92], [2.42, -1.14], [2.16, -1.24], [1.6, -1.04], [0.96, -0.96], [0.4, -1.06], [-0.2, -1.28], [-0.72, -1.4], [-1.04, -1.24], [-0.9, -0.94], [-0.44, -0.72], [0.1, -0.44], [0.3, -0.36, 1]],
    screws: [[0.72, 0.8], [1.6, 0.94], [2.52, 1.12], [2.12, -1.14], [1.2, -0.92], [0.14, -1.14], [-0.92, -1.24], [-0.3, -0.62]],
  },
  offset: {
    pts: [[-1.72, 0.2], [-1.5, 0.95], [-0.98, 1.5], [-0.24, 1.62], [0.5, 1.36], [1.12, 1.12], [1.7, 1.2], [2.3, 1.46], [2.86, 1.5], [3.16, 1.26], [3.04, 0.94], [2.66, 0.7], [2.44, 0.42], [2.4, 0.2], [2.4, -0.2], [2.3, -0.5], [2.4, -0.8], [2.66, -1.06], [2.66, -1.36], [2.32, -1.52], [1.82, -1.4], [1.26, -1.16], [0.68, -1.12], [-0.04, -1.38], [-0.82, -1.66], [-1.5, -1.38], [-1.78, -0.62]],
    depth: 0.45, bevel: 0.13, neckTo: 2.4, bridge: 'trem', straps: [[3.1, 1.1], [-1.75, -0.2]], jack: [-1.12, -0.42, 0], knobs: [[-0.2, -0.98], [-0.62, -1.16]], switch: [1.98, -0.98],
    guard: [[0.36, 0.42], [0.6, 0.8], [1.16, 0.92], [1.76, 1.02], [2.3, 1.24], [2.66, 1.16], [2.56, 0.86], [2.36, 0.56], [2.3, 0.3, 1], [1.86, 0.3, 1], [1.86, -0.3, 1], [2.24, -0.32, 1], [2.18, -0.62], [2.32, -0.94], [2.38, -1.18], [2.06, -1.24], [1.46, -1.02], [0.8, -0.96], [0.1, -1.12], [-0.6, -1.4], [-1.14, -1.36], [-1.18, -1.06], [-0.74, -0.84], [0.02, -0.5], [0.36, -0.36, 1]],
    screws: [[0.7, 0.74], [1.7, 0.92], [2.5, 1.06], [2.1, -1.12], [0.9, -0.88], [-0.3, -1.24], [-1.06, -1.22], [-0.3, -0.7]],
  },
  slab: {
    pts: [[-1.56, 0], [-1.5, 0.82], [-1.1, 1.44], [-0.4, 1.64], [0.36, 1.44], [0.98, 1.24], [1.56, 1.3], [2.12, 1.46], [2.52, 1.36], [2.7, 1.02], [2.7, 0.3, 1], [2.7, -0.22], [2.5, -0.42], [2.22, -0.62], [2.2, -0.88], [2.44, -1.1], [2.48, -1.34], [2.2, -1.48], [1.74, -1.4], [1.2, -1.2], [0.72, -1.2], [0.1, -1.42], [-0.55, -1.64], [-1.16, -1.42], [-1.52, -0.8]],
    depth: 0.44, bevel: 0.05, neckTo: 2.7, bridge: 'plate', straps: [[2.72, 0.9], [-1.56, 0]], jack: [-0.75, -1.6, 1], knobs: [[-0.1, -0.98], [-0.55, -0.98]], switch: [0.36, -0.98],
    guard: [[0.92, 0.36, 1], [0.92, 0.7], [1.2, 1.06], [1.7, 1.16], [2.16, 1.26], [2.42, 1.12], [2.5, 0.8], [2.5, 0.3, 1], [1.86, 0.3, 1], [1.86, -0.3, 1], [2.36, -0.32, 1], [2.08, -0.56], [2.02, -0.84], [2.14, -1.1], [1.9, -1.2], [1.38, -1.04], [0.92, -0.8], [0.92, -0.4, 1]],
    screws: [[1.02, 0.9], [2.3, 1.12], [2.38, 0.42], [2.0, -1.1], [1.04, -0.78]],
  },
  single: {
    pts: [[-1.6, 0], [-1.54, 0.8], [-1.16, 1.42], [-0.46, 1.64], [0.26, 1.42], [0.84, 1.14], [1.34, 1.1], [1.88, 1.2], [2.36, 1.12], [2.62, 0.82], [2.62, 0.4], [2.6, 0.1], [2.6, -0.24], [2.4, -0.4], [2.08, -0.58], [2.04, -0.8], [2.28, -0.98], [2.34, -1.18], [2.08, -1.28], [1.64, -1.2], [1.2, -1.1], [0.8, -1.16], [0.2, -1.44], [-0.5, -1.64], [-1.18, -1.42], [-1.55, -0.8]],
    depth: 0.56, bevel: 0.17, neckTo: 2.62, bridge: 'tom', straps: [[2.62, 0.75], [-1.6, 0]], jack: [-1.05, -1.48, 1], knobs: [[0.02, -0.98], [-0.34, -1.24], [-0.5, -0.72], [-0.86, -0.98]], switch: [2.02, 0.82],
    guard: [[0.72, -0.4, 1], [1.82, -0.4, 1], [1.9, -0.72], [1.94, -0.94], [1.6, -1.0], [1.14, -0.88], [0.78, -0.72]],
  },
  horns: {
    pts: mirror([[-1.52, 0], [-1.44, 0.72], [-1.02, 1.3], [-0.36, 1.5], [0.3, 1.34], [0.84, 1.06], [1.4, 1.0], [1.96, 1.18], [2.44, 1.28, 1], [2.3, 0.92], [2.06, 0.62], [2.1, 0.3]]),
    depth: 0.36, bevel: 0.12, neckTo: 2.1, bridge: 'tom', straps: [[2.1, 0.75], [-1.52, 0]], jack: [-1.18, -0.24, 0], knobs: [[-0.02, -0.82], [-0.42, -1.06], [-0.56, -0.64], [-0.92, -0.72]], switch: [0.4, -0.96],
    guard: [[0.28, -0.36, 1], [0.5, -0.36, 1], [1.98, -0.36, 1], [1.94, -0.6], [1.98, -0.9], [1.5, -0.86], [0.86, -0.92], [0.4, -0.72]],
  },
  vee: {
    pts: mirror([[-0.62, 0, 1], [-1.18, 0.62], [-2.16, 1.62], [-2.24, 1.92], [-1.96, 2.04], [0.2, 1.24], [1.9, 0.62], [2.16, 0.42]]),
    depth: 0.42, bevel: 0.12, neckTo: 2.16, bridge: 'tom', straps: [[1.9, 0.55], [-2.2, 1.7]], jack: [-1.66, -1.58, 0], knobs: [[-0.42, -0.72], [-0.8, -1.02], [-1.16, -1.32]], switch: [0.2, -0.72],
    guard: [[0.46, -0.36, 1], [1.9, -0.36, 1], [1.5, -0.62], [0.2, -1.06], [-1.4, -1.66, 1], [-0.9, -1.02], [-0.02, -0.46]],
  },
  bolt: {
    pts: [[-1.9, 1.72, 1], [-0.4, 1.5], [1.6, 1.3], [3.0, 1.4, 1], [2.5, 0.72], [2.36, 0.2], [2.36, -0.24], [2.02, -0.5], [1.96, -0.86], [2.3, -1.36, 1], [0.9, -1.24], [-0.4, -1.4], [-1.86, -2.0, 1], [-1.36, -0.72], [-1.24, 0.1]],
    depth: 0.42, bevel: 0.1, neckTo: 2.36, bridge: 'tom', straps: [[2.9, 1.3], [-1.24, 0.1]], jack: [-1.28, -1.52, 0], knobs: [[-0.16, -0.82], [-0.52, -1.02], [-0.88, -1.22]], switch: [0.9, -0.98],
    guard: [[0.3, -0.4, 1], [1.86, -0.4, 1], [1.8, -0.7], [1.94, -1.12, 1], [0.8, -1.06], [-0.3, -1.2], [-1.4, -1.66, 1], [-0.7, -0.86], [0.0, -0.5]],
  },
  hollow: {
    pts: [[-2.02, 0], [-1.94, 0.86], [-1.5, 1.6], [-0.7, 1.94], [0.2, 1.72], [0.86, 1.36], [1.42, 1.3], [2.0, 1.46], [2.54, 1.42], [2.78, 1.14], [2.62, 0.84], [2.36, 0.56], [2.36, 0.2], [2.36, -0.2], [2.36, -0.56], [2.62, -0.84], [2.78, -1.14], [2.54, -1.42], [2.0, -1.46], [1.42, -1.3], [0.86, -1.36], [0.2, -1.72], [-0.7, -1.94], [-1.5, -1.6], [-1.94, -0.86]],
    depth: 0.56, bevel: 0.16, neckTo: 2.36, bridge: 'tom', straps: [[2.4, 0.6], [-2.02, 0]], jack: [-1.42, -1.58, 1], knobs: [[0.16, -1.12], [-0.3, -1.32], [-0.46, -0.86], [-0.94, -1.02]], switch: [1.96, -1.0],
    guard: [[0.7, -0.4, 1], [1.9, -0.4, 1], [2.0, -0.66], [1.86, -0.86], [1.3, -0.82], [0.74, -0.72]],
  },
  acoustic: {
    pts: mirror([[-1.72, 0], [-1.64, 0.92], [-1.16, 1.74], [-0.36, 2.02], [0.5, 1.72], [1.1, 1.36], [1.62, 1.32], [2.2, 1.48], [2.72, 1.36], [3.06, 0.92], [3.16, 0.36]]),
    depth: 1.05, bevel: 0.05, neckTo: 3.16, bridge: 'pin', straps: [[3.1, 0.5], [-1.72, 0]], jack: [-1.72, 0, 1], knobs: [],
    guard: [[1.22, -0.52], [1.86, -0.58], [1.9, -0.86], [1.62, -1.12], [1.02, -1.3], [0.5, -1.28], [0.42, -1.0], [0.72, -0.86], [0.92, -0.62]],
  },
};
const F_HOLE: Pt[] = [[0.62, 1.2], [0.7, 1.12], [0.6, 1.04], [0.36, 1.02], [-0.3, 1.24], [-0.46, 1.18], [-0.5, 1.28], [-0.4, 1.38], [-0.2, 1.38], [0.42, 1.14], [0.52, 1.18]];

/** The painted face of the body. The outline comes in so bursts and wear can follow the edge. */
function paint(s: GuitarSpec, pts: T.Vector2[], photo?: CanvasImageSource & { width: number; height: number }) {
  const b = new T.Box2().setFromPoints(pts), W = 1024, H = Math.round((W * (b.max.y - b.min.y)) / (b.max.x - b.min.x)), k = W / (b.max.x - b.min.x);
  const [c, g] = canvas(W, H), r = rng(77);
  const trace = () => { g.beginPath(); pts.forEach((p) => g.lineTo((p.x - b.min.x) * k, H - (p.y - b.min.y) * k)); g.closePath(); };
  const ribs = (n: number, a: number) => { // flame maple: soft bands across the grain, matched down the middle
    for (let i = 0; i < n; i++) { const x = (i + r() * 0.5) * (W / n), w = W / n * (0.35 + r() * 0.4), lean = (r() - 0.5) * 60; for (const top of [0, 1]) { const f = g.createLinearGradient(x - w, 0, x + w, 0); f.addColorStop(0, '#0000'); f.addColorStop(0.5, r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,235,190,${a})`); f.addColorStop(1, '#0000'); g.fillStyle = f; g.save(); g.beginPath(); g.rect(0, top ? H / 2 : 0, W, H / 2); g.clip(); g.transform(1, 0, top ? lean / H : -lean / H, 1, 0, 0); g.fillRect(x - w - 40, 0, w * 2 + 80, H); g.restore(); } }
  };
  g.fillStyle = s.color; g.fillRect(0, 0, W, H);
  const f = s.finish;
  if (f === 'natural' || f === 'burst' || f === 'flame') {
    const [base, dark, light] = WOODS[s.body === 'acoustic' ? 'spruce' : f === 'flame' ? 'maple' : 'ash'];
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    grain(g, W, H, { dark, light, n: s.body === 'acoustic' ? 300 : 190, wave: s.body === 'acoustic' ? 2 : 26, seed: 8 });
    if (f === 'flame') ribs(26, 0.34);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = s.color; g.globalAlpha = f === 'natural' ? 0.55 : 0.94; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (f === 'natural') { g.globalAlpha = 0.18; g.fillStyle = s.color; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }
  if (f === 'burst' || f === 'flame') { g.save(); trace(); g.clip(); g.strokeStyle = s.color2; g.lineJoin = 'round'; for (let i = 0; i < 34; i++) { g.globalAlpha = 0.085; g.lineWidth = 20 + i * 9.5; trace(); g.stroke(); } g.globalAlpha = 0.75; g.lineWidth = 34; trace(); g.stroke(); g.restore(); g.globalAlpha = 1; }
  if (f === 'sparkle') for (let i = 0; i < 26000; i++) { g.fillStyle = ['#fff', s.color2, mix(s.color, '#ffffff', 0.5), mix(s.color, '#000000', 0.35)][i % 4]; g.globalAlpha = 0.35 + r() * 0.65; const z = 1 + r() * 3; g.fillRect(r() * W, r() * H, z, z); }
  if (f === 'stripes') { g.strokeStyle = s.color2; for (let i = 0; i < 26; i++) { g.lineWidth = 8 + r() * 26; const x = r() * W, y = r() * H, a = r() * 3, d = W; g.beginPath(); g.moveTo(x - Math.cos(a) * d, y - Math.sin(a) * d); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.stroke(); if (i % 3 === 0) { g.strokeStyle = '#fbfaf3'; g.lineWidth *= 0.4; g.stroke(); g.strokeStyle = s.color2; } } }
  if (f === 'checker') { const q = W / 14; g.fillStyle = s.color2; for (let y = 0; y * q < H; y++) for (let x = y % 2; x * q < W; x += 2) g.fillRect(x * q, y * q, q, q); }
  if (f === 'photo') { if (photo) { const m = Math.max(W / photo.width, H / photo.height); g.drawImage(photo, (W - photo.width * m) / 2, (H - photo.height * m) / 2, photo.width * m, photo.height * m); } else { drawPearl(g, W, H, '#c9d1d6'); } }
  if (f === 'metallic') for (let i = 0; i < 9000; i++) { g.fillStyle = '#fff'; g.globalAlpha = r() * 0.14; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
  g.globalAlpha = 1;
  if (s.wear) { // bare wood where an arm, a buckle and time have rubbed through
    const n = Math.round((s.wear / 100) * 90), [base, dark] = WOODS.ash;
    const chip = (x: number, y: number, z: number) => { const e = Array.from({ length: 11 }, () => 0.45 + r() * 0.75); const draw = (m: number, col: string) => { g.fillStyle = col; g.beginPath(); e.forEach((v, i) => g.lineTo(x + Math.cos(i * 0.571) * z * v * m, y + Math.sin(i * 0.571) * z * v * m * 0.8)); g.closePath(); g.fill(); }; draw(1.22, mix(s.color, '#ffffff', 0.55)); draw(1, base); g.save(); g.clip(); g.strokeStyle = dark; g.globalAlpha = 0.35; for (let i = -6; i < 7; i++) { g.lineWidth = 1; g.beginPath(); g.moveTo(x - z * 2, y + i * 5); g.lineTo(x + z * 2, y + i * 5 + 3); g.stroke(); } g.restore(); };
    for (let i = 0; i < n; i++) { const p = pts[Math.floor(r() * pts.length)]; chip((p.x - b.min.x) * k + (r() - 0.5) * 22, H - (p.y - b.min.y) * k + (r() - 0.5) * 22, 4 + r() * r() * (14 + s.wear * 0.34)); }
    if (s.wear > 35) for (let i = 0; i < s.wear / 6; i++) chip(W * (0.22 + r() * 0.16), H * (0.1 + r() * 0.13), 10 + r() * s.wear * 0.42);
    g.strokeStyle = mix(s.color, '#ffffff', 0.5); for (let i = 0; i < s.wear; i++) { g.globalAlpha = 0.1 + r() * 0.25; g.lineWidth = 0.6 + r(); const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 130, y + (r() - 0.5) * 50); g.stroke(); }
    g.globalAlpha = 1;
  }
  return toTexture(c);
}

function guardTexture(kind: string) {
  return shared(`guard-${kind}`, () => {
    const [c, g] = canvas(512, 512);
    if (kind === 'pearl') drawPearl(g, 512, 512); else if (kind === 'tortoise') drawTortoise(g, 512, 512); else { g.fillStyle = { white: '#f6f4ea', mint: '#d6ead2', black: '#17191a', gold: '#d2a044' }[kind] ?? '#fff'; g.fillRect(0, 0, 512, 512); }
    return toTexture(c);
  });
}
/** Numbers round the skirt of a volume knob. */
const knobFace = (ink: string, on: string) => shared(`knob-${ink}-${on}`, () => { const [c, g] = canvas(256, 256); g.fillStyle = on; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = ink; g.font = '700 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 10; i++) { g.save(); g.translate(128, 128); g.rotate((i - 5.5) * 0.52); g.fillText(String(i), 0, -104); g.fillRect(-1.5, -88, 3, 10); g.restore(); } return toTexture(c); });

export type Guitar = T.Group & { pluck: (i: number, amount?: number) => void; tick: (now: number) => boolean; buttons: [T.Vector3, T.Vector3]; /** Where each string runs, thin to thick */ strings: [T.Vector3, T.Vector3][] };

export function makeGuitar(s: GuitarSpec, o: { photo?: CanvasImageSource & { width: number; height: number }; low?: boolean } = {}): Guitar {
  const root = new T.Group() as Guitar, B = BODIES[s.body] ?? BODIES.double, seg = o.low ? 8 : 24;
  const M = (p: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial(p);
  const metal = M({ color: { chrome: '#e4e8ea', gold: '#e8b84c', black: '#2a2c2f', copper: '#d98a5c' }[s.metal] ?? '#e4e8ea', metalness: 1, roughness: s.metal === 'black' ? 0.34 : 0.13 });
  const steel = M({ color: '#d5dadd', metalness: 1, roughness: 0.28 });
  const plastic = M({ color: s.pickupColor, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const dark = M({ color: '#141516', roughness: 0.55 });
  const isAc = s.body === 'acoustic', pts = outline(B.pts, o.low ? 4 : 9);

  // ---- body
  const satin = s.finish === 'satin' || s.finish === 'natural', shiny = s.finish === 'metallic' || s.finish === 'sparkle';
  const face = M({ map: paint(s, pts, o.photo), roughness: satin ? 0.5 : shiny ? 0.3 : 0.42, metalness: shiny ? 0.55 : 0, clearcoat: s.finish === 'satin' ? 0.12 : 1, clearcoatRoughness: s.finish === 'satin' ? 0.5 : 0.04 + s.wear * 0.0022 });
  const box = new T.Box3(new T.Vector3(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), 0), new T.Vector3(Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y)), 1));
  if (isAc) {
    const back = M({ map: wood('mahogany', [0.3, 0.3]), roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.08 }), cream = M({ color: '#f1e3c0', roughness: 0.4 });
    const hole = Array.from({ length: 36 }, (_, i) => new T.Vector2(1.42 + Math.cos(-i / 36 * TAU) * 0.5, Math.sin(-i / 36 * TAU) * 0.5));
    add(root, slab(pts, B.depth - 0.03, 0.06, 3), back, [0, 0, -0.03]);
    add(root, flatUV(slab(pts, 0.05, 0.02, 2, [hole]), box), face);
    add(root, new T.CircleGeometry(0.52, 40), M({ color: '#1a0f08', roughness: 1 }), [1.42, 0, -0.024]);
    for (const [r, w, m] of [[0.55, 0.016, dark], [0.61, 0.03, M({ map: pearl('#bfe3d8'), roughness: 0.2, clearcoat: 1 })], [0.67, 0.016, dark]] as const) add(root, new T.TorusGeometry(r, w, 6, 60), m, [1.42, 0, 0], [0, 0, 0], [1, 1, 0.25]);
    const rim = pts.map((p) => [p.x, p.y, -0.02] as [number, number, number]).filter((_, i) => i % 2 === 0);
    add(root, tube(rim, 0.035, 160, 6, true), cream); add(root, tube(rim.map(([x, y]) => [x, y, -B.depth + 0.05]), 0.035, 160, 6, true), cream);
  } else {
    add(root, flatUV(slab(pts, B.depth, B.bevel, o.low ? 3 : 7), box), face);
    if (s.body === 'single' || s.body === 'hollow') { const n = pts.length, rim = pts.map((p, i) => { const a = pts[(i - 2 + n) % n], c = pts[(i + 2) % n], d = c.clone().sub(a).normalize(); return [p.x + d.y * 0.035, p.y - d.x * 0.035, -B.bevel * 0.62] as [number, number, number]; }).filter((_, i) => i % 2 === 0); add(root, tube(rim, 0.032, o.low ? 90 : 200, 6, true), M({ color: '#f3e6c4', roughness: 0.35 })); }
    if (s.body === 'hollow') for (const m of [1, -1]) add(root, new T.ShapeGeometry(new T.Shape(outline(F_HOLE.map(([x, y]) => [x - 0.1, y * m] as Pt), 6))), M({ color: '#0a0604', roughness: 1, side: T.DoubleSide }), [-0.1, 0, 0.004]);
  }

  // ---- pickguard: coloured top on a pale layer, so the edge shows its plies
  if (s.guard !== 'none' && B.guard) {
    const gp = outline(B.guard, o.low ? 3 : 8), lift = s.body === 'single' || s.body === 'hollow' ? 0.1 : 0.004;
    const top = M({ map: guardTexture(s.guard), color: '#fff', roughness: 0.28, metalness: s.guard === 'gold' ? 0.9 : 0, clearcoat: 0.8, clearcoatRoughness: 0.1 });
    if (!isAc) add(root, slab(gp, 0.03, 0.012, 2), M({ color: s.guard === 'white' || s.guard === 'pearl' || s.guard === 'mint' ? '#2a2c2e' : '#f3efe2', roughness: 0.5 }), [0, 0, lift + 0.028]);
    add(root, flatUV(slab(gp, 0.02, 0.008, 2)), top, [0, 0, lift + 0.042]);
    if (!o.low) for (const [x, y] of B.screws ?? []) { add(root, new T.SphereGeometry(0.032, 10, 6), metal, [x, y, lift + 0.038], [0, 0, 0], [1, 1, 0.5]); add(root, new T.BoxGeometry(0.05, 0.007, 0.006), dark, [x, y, lift + 0.054], [0, 0, x * 5]); }
  }

  // ---- pickups
  const yAt = (i: number, x: number) => (i - 2.5) * -(0.104 - 0.034 * (x / SCALE)); // string 0 = high e, on -y
  const poles = (to: T.Object3D, x: number, z: number, m: T.Material) => { for (let i = 0; i < 6; i++) add(to, new T.CylinderGeometry(0.03, 0.03, 0.03, o.low ? 6 : 14), m, [0, yAt(i, x), z], [Math.PI / 2, 0, 0]); };
  const pill = (w: number, h: number, e = 0) => { const a: T.Vector2[] = []; for (let i = 0; i < 28; i++) { const t = (i / 28) * TAU, c = Math.cos(t), d = Math.sin(t), n = 2 / (e || 2); a.push(new T.Vector2(Math.sign(c) * Math.abs(c) ** n * w, Math.sign(d) * Math.abs(d) ** n * h)); } return a; };
  const single = (x: number, tilt = 0) => { const p = new T.Group(); p.position.set(x, 0, 0.04); p.rotation.z = tilt; root.add(p); add(p, slab(pill(0.13, 0.42, 5), 0.13, 0.03, 3), plastic, [0, 0, 0.1]); poles(p, x, 0.1, steel); if (!o.low) for (const y of [0.5, -0.5]) add(p, new T.SphereGeometry(0.03, 8, 6), metal, [0, y, 0.01], [0, 0, 0], [1, 1, 0.5]); };
  const hum = (x: number) => { const p = new T.Group(); p.position.set(x, 0, 0.03); root.add(p); add(p, slab(pill(0.3, 0.5, 9), 0.07, 0.02, 2), s.metal === 'chrome' ? dark : plastic, [0, 0, 0.05]); const covered = s.metal === 'gold' || s.metal === 'copper'; if (covered) add(p, slab(pill(0.21, 0.38, 9), 0.12, 0.03, 3), metal, [0, 0, 0.13]); else for (const d of [-0.1, 0.1]) add(p, slab(pill(0.09, 0.37, 7), 0.12, 0.02, 3), plastic, [d, 0, 0.13]); const q = new T.Group(); q.position.x = covered ? 0.1 : 0.1; p.add(q); poles(q, x, 0.13, steel); if (!covered) { const w = new T.Group(); w.position.x = -0.1; p.add(w); poles(w, x, 0.128, steel); } };
  const soap = (x: number) => { const p = new T.Group(); p.position.set(x, 0, 0.03); root.add(p); add(p, slab(pill(0.22, 0.43, 6), 0.14, 0.05, 4), plastic, [0, 0, 0.12]); poles(p, x, 0.12, steel); };
  if (!isAc) {
    const nx = Math.min(1.62, B.neckTo - 0.5);
    const set: Record<string, () => void> = { sss: () => { single(0.42, 0.2); single(1.0); single(nx); }, hss: () => { hum(0.44); single(1.02); single(nx); }, hh: () => { hum(0.46); hum(nx - 0.08); }, hhh: () => { hum(0.42); hum(1.0); hum(1.6); }, p90: () => { soap(0.44); soap(nx - 0.04); }, h: () => hum(0.46) };
    (set[s.pickups] ?? set.sss)();
  }

  // ---- bridge
  if (B.bridge === 'pin') {
    const eb = M({ map: wood('ebony', [0.5, 0.5]), roughness: 0.45 });
    add(root, slab(outline([[-0.34, 0.2], [-0.26, 0.62], [-0.16, 0.92], [0.06, 0.92], [0.12, 0.56], [0.12, -0.56], [0.06, -0.92], [-0.16, -0.92], [-0.26, -0.62], [-0.34, -0.2]]), 0.1, 0.03, 3), eb, [0, 0, 0.1]);
    add(root, new T.BoxGeometry(0.035, 0.66, 0.08), M({ color: '#f5ecd6', roughness: 0.4 }), [0, 0, 0.13], [0, 0, 0.05]);
    for (let i = 0; i < 6; i++) add(root, new T.SphereGeometry(0.036, 10, 8), M({ color: '#f5ecd6', roughness: 0.3, clearcoat: 1 }), [-0.2, yAt(i, 0), 0.11]);
  } else if (B.bridge === 'tom') {
    add(root, slab(pill(0.075, 0.44, 5), 0.07, 0.02, 3), metal, [0, 0, 0.17]);
    for (const y of [0.4, -0.4]) { add(root, new T.CylinderGeometry(0.055, 0.055, 0.14, seg), metal, [0, y, 0.07], [Math.PI / 2, 0, 0]); add(root, new T.CylinderGeometry(0.075, 0.075, 0.025, seg), metal, [0, y, 0.08], [Math.PI / 2, 0, 0]); }
    for (let i = 0; i < 6; i++) add(root, new T.ConeGeometry(0.045, 0.06, 4), metal, [0, yAt(i, 0), 0.185], [Math.PI / 2, 0, 0]);
    add(root, tube([[-0.62, -0.42, 0.1], [-0.64, -0.2, 0.14], [-0.65, 0, 0.15], [-0.64, 0.2, 0.14], [-0.62, 0.42, 0.1]], 0.062, 24, 12), metal, [0, 0, 0], [0, 0, 0], [1, 1, 1]);
    for (const y of [0.42, -0.42]) add(root, new T.CylinderGeometry(0.1, 0.1, 0.07, seg), metal, [-0.62, y, 0.09], [Math.PI / 2, 0, 0]);
  } else {
    const plate = B.bridge === 'plate';
    add(root, slab(pill(plate ? 0.56 : 0.24, 0.44, 12), 0.045, 0.012, 2), metal, [plate ? 0.12 : -0.13, 0, 0.05]);
    for (let i = 0; i < 6; i++) { const y = yAt(i, 0); add(root, slab(pill(0.13, 0.045, 7), 0.07, 0.015, 2), metal, [-0.08, y, 0.13]); if (!o.low) { bar(root, new T.Vector3(-0.36, y, 0.085), new T.Vector3(-0.18, y, 0.085), 0.013, steel); for (const d of [-0.022, 0.022]) add(root, new T.CylinderGeometry(0.01, 0.01, 0.07, 8), steel, [-0.02, y + d, 0.13], [Math.PI / 2, 0, 0]); } }
    if (!plate) { for (let i = 0; i < 6; i++) add(root, new T.SphereGeometry(0.034, 10, 6), metal, [0.07, yAt(i, 0) * 1.02, 0.05], [0, 0, 0], [1, 1, 0.6]);
      add(root, tube([[-0.1, -0.32, 0.05], [-0.06, -0.36, 0.26], [0.16, -0.46, 0.36], [0.7, -0.68, 0.42], [1.16, -0.86, 0.46]], 0.028, 40, 10), metal); add(root, new T.CapsuleGeometry(0.052, 0.13, 6, 14), plastic, [1.2, -0.876, 0.464], [0, 0, 1.2]); }
  }

  // ---- knobs, switch, jack, strap buttons
  const kt = M({ color: s.pickupColor, roughness: 0.35, clearcoat: 0.7 });
  B.knobs.forEach(([x, y]) => {
    const z = s.guard !== 'none' && B.guard && ['double', 'offset', 'vee', 'bolt'].includes(s.body) ? 0.045 : 0, h = new T.Group(); h.position.set(x, y, z); h.rotation.z = x * 3; root.add(h);
    const light = parseInt(s.pickupColor.slice(1, 3), 16) > 110;
    add(h, new T.CylinderGeometry(0.135, 0.17, 0.05, seg), kt, [0, 0, 0.035], [Math.PI / 2, 0, 0]);
    add(h, new T.RingGeometry(0.1, 0.165, seg), M({ map: knobFace(light ? '#1b1b1b' : '#f3e9cf', s.pickupColor), roughness: 0.4 }), [0, 0, 0.061]);
    add(h, new T.CylinderGeometry(0.095, 0.11, 0.14, seg), kt, [0, 0, 0.11], [Math.PI / 2, 0, 0]);
    if (!o.low) for (let i = 0; i < 22; i++) add(h, new T.BoxGeometry(0.012, 0.012, 0.12), kt, [Math.cos((i / 22) * TAU) * 0.104, Math.sin((i / 22) * TAU) * 0.104, 0.11]);
    add(h, new T.CylinderGeometry(0.08, 0.08, 0.012, seg), metal, [0, 0, 0.182], [Math.PI / 2, 0, 0]);
  });
  if (B.switch) { const [x, y] = B.switch; add(root, slab(pill(0.045, 0.16, 6), 0.012, 0.004, 1), dark, [x, y, 0.056]); add(root, new T.CylinderGeometry(0.018, 0.024, 0.2, 8), metal, [x, y + 0.04, 0.12], [1.2, 0, 0]); add(root, new T.CapsuleGeometry(0.04, 0.07, 4, 12), plastic, [x, y + 0.075, 0.215], [1.2, 0, 0]); }
  { const [x, y, side] = B.jack; if (side) { const d = new T.Vector3(x + 0.2, y, 0).normalize(); const p = add(root, new T.CylinderGeometry(0.13, 0.13, 0.05, seg), metal, [x, y, -B.depth / 2]); p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), isAc ? new T.Vector3(-1, 0, 0) : d); } else { add(root, slab(pill(0.26, 0.13, 3), 0.05, 0.022, 3), metal, [x, y, 0.045], [0, 0, 0.5]); add(root, new T.CylinderGeometry(0.06, 0.06, 0.05, seg), dark, [x, y, 0.05], [Math.PI / 2, 0, 0]); add(root, new T.TorusGeometry(0.065, 0.016, 8, 20), metal, [x, y, 0.074]); } }
  root.buttons = B.straps.map(([x, y]) => new T.Vector3(x, y, -B.depth / 2)) as [T.Vector3, T.Vector3];
  for (const v of root.buttons) { const d = new T.Vector3(v.x - 0.3, v.y * 0.9, 0).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d); for (const [r, h, at] of [[0.05, 0.12, 0.04], [0.095, 0.035, 0.11]]) { const m = add(root, new T.CylinderGeometry(r, r, h, seg), metal); m.position.copy(v).addScaledVector(d, at); m.quaternion.copy(q); } }

  // ---- neck, fingerboard, frets, markers
  const N = { half: (x: number) => 0.21 + (1 - x / SCALE) * 0.1 };
  const back = M({ map: wood('maple', [0.5, 0.4]), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.18 }), from = isAc ? 3.1 : B.neckTo - 0.12, end = fretX(isAc ? 20 : 22) - 0.08;
  { const rings = 24, arc = 14, pos: number[] = [], idx: number[] = [], uv: number[] = [];
    for (let i = 0; i <= rings; i++) { const x = from + (SCALE + 0.02 - from) * (i / rings), w = N.half(x), heel = Math.max(0, 1 - (x - from) / 0.35), d = 0.2 + heel * heel * (isAc ? 0.75 : 0.18); for (let j = 0; j <= arc; j++) { const a = (j / arc) * Math.PI; pos.push(x, Math.cos(a) * w, 0.075 - Math.sin(a) ** 0.8 * d); uv.push(x / 4, j / arc); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < arc; j++) { const a = i * (arc + 1) + j, b = a + arc + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(root, g, new T.MeshPhysicalMaterial({ ...back, map: back.map, roughness: 0.42, clearcoat: 0.55, side: T.DoubleSide } as T.MeshPhysicalMaterialParameters)); }
  const board = new T.Shape([[end, -N.half(end)], [SCALE, -N.half(SCALE)], [SCALE, N.half(SCALE)], [end, N.half(end)]].map(([x, y]) => new T.Vector2(x, y)));
  const bg = flatUV(new T.ExtrudeGeometry(board, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2 }));
  add(root, bg, M({ map: wood(s.neck), roughness: s.neck === 'maple' ? 0.3 : 0.55, clearcoat: s.neck === 'maple' ? 0.9 : 0.15, clearcoatRoughness: 0.12 }), [0, 0, 0.06]);
  if (!isAc) add(root, new T.BoxGeometry(B.neckTo - end, N.half(end) * 2 - 0.04, 0.09), back, [(B.neckTo + end) / 2, 0, 0.035]);
  const TOP = 0.147;
  for (let n = 1; n <= (isAc ? 20 : 22); n++) { const x = fretX(n), w = N.half(x) - 0.012; add(root, new T.CapsuleGeometry(0.017, w * 2 - 0.03, 3, 8), steel, [x, 0, TOP], [0, 0, 0], [0.9, 1, 0.85]); }
  if (s.inlay !== 'none') {
    const pm = M({ map: s.neck === 'maple' && s.inlay === 'dots' ? null : pearl(), color: s.neck === 'maple' && s.inlay === 'dots' ? '#15110e' : '#ffffff', roughness: 0.18, clearcoat: 1 });
    for (const n of [3, 5, 7, 9, 12, 15, 17, 19, 21]) { if (isAc && n > 19) continue; const a = fretX(n), b = fretX(n - 1), x = (a + b) / 2, w = N.half(x), l = b - a, z = TOP + 0.0015;
      if (s.inlay === 'dots') for (const y of n === 12 ? [0.11, -0.11] : [0]) add(root, new T.CircleGeometry(0.036, 18), pm, [x, y, z]);
      else if (s.inlay === 'blocks') add(root, new T.PlaneGeometry(l * 0.62, w * 1.4), pm, [x, 0, z]);
      else if (s.inlay === 'fins') add(root, new T.ShapeGeometry(new T.Shape([[-l * 0.36, -w * 0.72], [l * 0.36, -w * 0.72], [l * 0.36, w * 0.72], [l * 0.1, w * 0.1]].map(([p, q]) => new T.Vector2(p, q)))), pm, [x, 0, z]);
      else for (const y of n === 12 ? [0.12, -0.12] : [0]) add(root, new T.ShapeGeometry(new T.Shape(Array.from({ length: 10 }, (_, i) => new T.Vector2(Math.cos(i * 0.628) * (i % 2 ? 0.032 : 0.075), Math.sin(i * 0.628) * (i % 2 ? 0.032 : 0.075))))), pm, [x, y, z]);
      add(root, new T.SphereGeometry(0.016, 8, 6), M({ color: s.neck === 'maple' ? '#15110e' : '#f1e8d2' }), [x, w - 0.002, 0.11]);
    }
  }
  add(root, new T.BoxGeometry(0.05, N.half(SCALE) * 2 - 0.01, 0.13), M({ color: '#f3ead3', roughness: 0.35, clearcoat: 0.5 }), [SCALE + 0.025, 0, 0.115]);

  // ---- headstock and tuners
  const H = new T.Group(); H.position.set(SCALE + 0.05, 0, 0.055); H.rotation.y = s.head === 'inline' ? 0.03 : 0.16; root.add(H);
  const n = N.half(SCALE);
  const heads: Record<string, { pts: Pt[]; posts: [number, number, number][] }> = {
    inline: { pts: [[0, n, 1], [0.2, n + 0.09], [0.45, 0.38], [1.0, 0.44], [1.5, 0.5], [1.82, 0.46], [1.98, 0.24], [1.84, 0.02], [1.6, -0.04], [1.46, -0.22], [1.34, -0.46], [1.02, -0.56], [0.74, -0.46], [0.6, -0.3], [0.34, -0.26], [0, -n, 1]], posts: [5, 4, 3, 2, 1, 0].map((i, k) => [0.34 + k * 0.262, 0.2 + k * 0.022, i]) },
    three: { pts: [[0, n, 1], [0.16, n + 0.06], [0.42, 0.42], [0.9, 0.44], [1.36, 0.52], [1.54, 0.42], [1.52, 0.2], [1.6, 0], [1.52, -0.2], [1.54, -0.42], [1.36, -0.52], [0.9, -0.44], [0.42, -0.42], [0.16, -n - 0.06], [0, -n, 1]], posts: [[0.44, 0.24, 5], [0.84, 0.25, 4], [1.24, 0.28, 3], [0.44, -0.24, 0], [0.84, -0.25, 1], [1.24, -0.28, 2]] },
    point: { pts: [[0, n, 1], [0.24, 0.36, 1], [1.9, 0.62, 1], [2.3, 0.1, 1], [1.5, -0.02], [0.72, -0.3], [0.3, -n - 0.02], [0, -n, 1]], posts: [5, 4, 3, 2, 1, 0].map((i, k) => [0.36 + k * 0.27, 0.18 + k * 0.045, i]) },
    vee: { pts: [[0, n, 1], [0.2, n + 0.06], [0.5, 0.4], [1.1, 0.46], [1.94, 0.6, 1], [1.62, 0.2], [1.44, 0, 1], [1.62, -0.2], [1.94, -0.6, 1], [1.1, -0.46], [0.5, -0.4], [0.2, -n - 0.06], [0, -n, 1]], posts: [[0.44, 0.24, 5], [0.84, 0.26, 4], [1.24, 0.3, 3], [0.44, -0.24, 0], [0.84, -0.26, 1], [1.24, -0.3, 2]] },
  };
  const hd = heads[s.head] ?? heads.inline;
  const hm = s.headPaint ? M({ color: s.color, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, metalness: shiny ? 0.5 : 0 }) : M({ map: wood('maple', [0.6, 0.6]), roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  add(H, slab(outline(hd.pts, o.low ? 4 : 8), 0.17, 0.03, 3), hm, [0, 0, 0.02]);
  const strMat = M({ color: '#dfe3e4', metalness: 1, roughness: 0.3 }), bronze = M({ color: s.metal === 'gold' || isAc ? '#d9a860' : '#c3c8ca', metalness: 1, roughness: 0.38 });
  const live: { mesh: T.Mesh; base: Float32Array; amp: number; at: number; dir: T.Vector3 }[] = [];
  H.updateMatrix();
  for (const [x, y, i] of hd.posts) {
    const up = y > 0 ? 1 : -1, edge = s.head === 'inline' ? 0.5 + x * 0.02 : s.head === 'point' ? 0.42 + x * 0.13 : 0.5;
    add(H, new T.CylinderGeometry(0.075, 0.075, 0.03, seg), metal, [x, y, 0.035], [Math.PI / 2, 0, 0]);
    add(H, new T.CylinderGeometry(0.04, 0.046, 0.16, seg), metal, [x, y, 0.11], [Math.PI / 2, 0, 0]);
    add(H, slab(pill(0.1, 0.12, 4), 0.09, 0.03, 3), metal, [x, y + up * 0.03, -0.15]);
    add(H, new T.CylinderGeometry(0.022, 0.022, edge - Math.abs(y) + 0.08, 8), metal, [x, (up * (edge + Math.abs(y) + 0.04)) / 2, -0.1]);
    add(H, new T.CylinderGeometry(0.05, 0.05, 0.04, seg), metal, [x, up * (edge + 0.05), -0.1]);
    add(H, new T.SphereGeometry(0.1, seg, 10), s.metal === 'gold' && isAc ? M({ map: pearl(), roughness: 0.2, clearcoat: 1 }) : metal, [x, up * (edge + 0.15), -0.1], [0, 0, 0], [0.98, 1.12, 0.4]);
    // the string from the nut to its post, with a few turns round it
    const nut = new T.Vector3(SCALE + 0.03, yAt(i, SCALE), 0.182), post = new T.Vector3(x, y - up * 0.035, 0.1).applyMatrix4(H.matrix), r = 0.0065 + i * 0.0021;
    bar(root, nut, post, r, i > 2 ? bronze : strMat, r, 6);
    if (!o.low) for (let k = 0; k < 3; k++) add(H, new T.TorusGeometry(0.044, r, 6, 16), i > 2 ? bronze : strMat, [x, y, 0.085 + k * 0.012]);
    const a = new T.Vector3(B.bridge === 'pin' ? 0 : -0.02, yAt(i, 0), 0.2), m = bar(root, a, nut, r, i > 2 ? bronze : strMat, r, 6, o.low ? 1 : 28);
    if (B.bridge === 'tom') bar(root, a, new T.Vector3(-0.6, yAt(i, 0), 0.13), r, i > 2 ? bronze : strMat); else if (B.bridge === 'pin') bar(root, a, new T.Vector3(-0.2, yAt(i, 0), 0.1), r, i > 2 ? bronze : strMat);
    live[i] = { mesh: m, base: (m.geometry.attributes.position.array as Float32Array).slice(), amp: 0, at: 0, dir: new T.Vector3(0, 1, 0.25).applyQuaternion(m.quaternion.clone().invert()) };
  }
  if (!o.low) { // a small decal
    const [c, g] = canvas(256, 64); g.fillStyle = s.headPaint ? '#f3e6c4' : '#2a1a10'; g.font = '44px Shrikhand, serif'; g.textAlign = 'center'; g.fillText('Player', 128, 46);
    const spot = s.head === 'inline' ? [1.02, -0.2, 0.0225] : [1.02, 0, 0.0225];
    add(H, new T.PlaneGeometry(0.6, 0.15), M({ map: toTexture(c), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }), spot as [number, number, number], [0, 0, s.head === 'inline' ? 0.1 : -Math.PI / 2]).castShadow = false;
    for (const y of s.head === 'inline' ? [0] : [0.07, -0.07]) if (!isAc) add(H, new T.CylinderGeometry(0.03, 0.03, 0.02, 10), dark, [0.12, y, 0.03], [Math.PI / 2, 0, 0]);
  }
  root.strings = live.map((_, i) => [new T.Vector3(0, yAt(i, 0), 0.2), new T.Vector3(SCALE, yAt(i, SCALE), 0.182)]);
  root.pluck = (i, amount = 0.06) => { live[i].amp = amount; live[i].at = performance.now(); };
  root.tick = (now) => {
    let busy = false;
    live.forEach((l, i) => {
      if (l.amp < 0.0012 && l.amp !== -1) { if (l.amp > 0) { (l.mesh.geometry.attributes.position.array as Float32Array).set(l.base); l.mesh.geometry.attributes.position.needsUpdate = true; l.amp = 0; } return; }
      busy = true;
      const p = l.mesh.geometry.attributes.position, arr = p.array as Float32Array, half = (l.mesh.geometry as T.CylinderGeometry).parameters.height / 2, w = Math.sin((now - l.at) * (0.16 - i * -0.012)) * l.amp;
      for (let k = 0; k < p.count; k++) { const u = (l.base[k * 3 + 1] + half) / (half * 2), d = Math.sin(u * Math.PI) * w; arr[k * 3] = l.base[k * 3] + l.dir.x * d; arr[k * 3 + 2] = l.base[k * 3 + 2] + l.dir.z * d; }
      p.needsUpdate = true;
      l.amp *= 0.965;
    });
    return busy;
  };
  return root;
}
