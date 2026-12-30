/** Flat, thick-outlined little people. Everything is drawn from a short description, so any part can be swapped. */
import { useId, type CSSProperties, type ReactNode } from 'react';
import { mix, type GuitarSpec } from '../lib/look.ts';

export type Axe = Pick<GuitarSpec, 'body' | 'finish' | 'color' | 'color2' | 'guard' | 'neck' | 'head' | 'headPaint' | 'metal' | 'pickups' | 'pickupColor'>;
export type ChibiSpec = { skin: string; eyes: string; iris: string; mouth: string; beard: string; hair: string; hairColor: string; hat: string; hatColor: string; topStyle: string; top: string; top2: string; legs: string; shoes: string; extra?: string; axe: Axe };

const INK = '#1d1519';
const axe = (o: Partial<Axe>): Axe => ({ body: 'double', finish: 'gloss', color: '#e5402b', color2: '#4a0d0a', guard: 'white', neck: 'rosewood', head: 'inline', headPaint: false, metal: 'chrome', pickups: 'sss', pickupColor: '#f4eddc', ...o });
const who = (o: Partial<Omit<ChibiSpec, 'axe'>> & { axe?: Partial<Axe> }): ChibiSpec => ({ skin: '#f6d3b3', eyes: 'dots', iris: '#5b3a29', mouth: 'smile', beard: 'none', hair: 'none', hairColor: '#2a1c18', hat: 'none', hatColor: '#e5402b', topStyle: 'tee', top: '#e5402b', top2: '#fbfaf3', legs: '#35507e', shoes: '#fbfaf3', ...o, axe: axe(o.axe ?? {}) });

export const CAST: Record<string, ChibiSpec> = {
  patch: who({ skin: '#fbe9dc', eyes: 'sleepy', iris: '#1d1519', mouth: 'flat', hair: 'messy', hairColor: '#17161c', topStyle: 'sweater', top: '#dcd9ea', legs: '#5b6d95', shoes: 'skin', extra: 'cake', axe: { color: '#f7a8b8', guard: 'white' } }),
  spike: who({ eyes: 'fierce', iris: '#2f8f5b', mouth: 'shout', hair: 'spiky', hairColor: '#e2472f', hat: 'band', hatColor: '#24507a', topStyle: 'track', top: '#2f9e6a', top2: '#ffe08a', legs: '#24507a', shoes: '#24507a', extra: 'plaster', axe: { body: 'vee', color: '#ffc93a', guard: 'black' } }),
  marlo: who({ eyes: 'smoulder', iris: '#1f8f8a', mouth: 'smirk', hair: 'swoop', hairColor: '#5a3b9c', topStyle: 'coat', top: '#d8367f', top2: '#ffd23f', legs: '#2b2350', shoes: '#ffd23f', extra: 'menace', axe: { body: 'horns', finish: 'burst', color: '#ffd23f', color2: '#7a1f5c', guard: 'none', metal: 'gold', pickups: 'hh' } }),
  brine: who({ skin: '#eebd97', mouth: 'grin', beard: 'full', hair: 'short', hairColor: '#f1ecdf', hat: 'captain', hatColor: '#27406e', topStyle: 'stripes', top: '#fbfaf3', top2: '#27406e', legs: '#27406e', shoes: '#2a2430', extra: 'patch', axe: { body: 'offset', color: '#2aa198', guard: 'pearl', metal: 'gold' } }),
  wren: who({ skin: '#d59c70', eyes: 'lash', hair: 'pigtails', hairColor: '#5d2f1c', hat: 'flower', hatColor: '#fbfaf3', topStyle: 'poncho', top: '#e0812f', top2: '#ffe2a8', legs: '#6a4a86', shoes: '#7a4a2c', axe: { body: 'acoustic', color: '#e9b46a', guard: 'tortoise', head: 'three' } }),
  baron: who({ skin: '#fbe3d2', eyes: 'dots', iris: '#4c6fa0', mouth: 'smirk', hair: 'wig', hairColor: '#f3f0ea', topStyle: 'royal', top: '#a32638', top2: '#f0b93a', legs: '#f4efe0', shoes: '#2a2430', extra: 'mole', axe: { body: 'single', finish: 'burst', color: '#e8a040', color2: '#5a1a10', metal: 'gold', head: 'three', pickups: 'hh' } }),
  frost: who({ skin: '#8fc9ee', mouth: 'cat', iris: '#1b4d78', topStyle: 'fur', top: '#f4fafc', top2: '#d6e8f0', legs: '#f4fafc', shoes: '#8fc9ee', extra: 'yeti', axe: { body: 'offset', color: '#41a8ff' } }),
  dot: who({ skin: '#c9d4d8', eyes: 'none', mouth: 'none', topStyle: 'robot', top: '#e5402b', top2: '#c9d4d8', legs: '#7d8b91', shoes: '#4e5a60', extra: 'robot', axe: { body: 'bolt', color: '#2d4146', guard: 'mint', head: 'point', pickups: 'hh' } }),
  grim: who({ skin: '#f7f7f2', eyes: 'paint', iris: '#b01e2e', mouth: 'stitch', hair: 'long', hairColor: '#17161c', topStyle: 'jacket', top: '#26242c', top2: '#8e8a98', legs: '#17161c', shoes: '#3a3743', axe: { body: 'vee', finish: 'burst', color: '#c0202f', color2: '#12060a', guard: 'none', metal: 'black', head: 'point', headPaint: true, pickups: 'hh', pickupColor: '#0d0d0f' } }),
  nova: who({ skin: '#d59a6c', eyes: 'sparkle', iris: '#7a4bd0', mouth: 'open', hair: 'curls', hairColor: '#3a2418', topStyle: 'astro', top: '#f7fafa', top2: '#e5402b', legs: '#f1f5f5', shoes: '#e5402b', extra: 'astro', axe: { body: 'bolt', color: '#ff9440', head: 'point' } }),
  midnight: who({ skin: '#8d8a94', eyes: 'tired', iris: '#d8b52a', mouth: 'cat', topStyle: 'fur', top: '#8d8a94', top2: '#e6e2dc', legs: '#8d8a94', shoes: '#e6e2dc', extra: 'cat', axe: { body: 'horns', color: '#3b3347', guard: 'white', pickups: 'hh' } }),
  disco: who({ skin: '#8d5a36', eyes: 'stars', mouth: 'grin', hair: 'afro', hairColor: '#2e1a12', topStyle: 'disco', top: '#c8327a', top2: '#ffd23f', legs: '#c8327a', shoes: '#f4efe0', extra: 'medal', axe: { color: '#ffc93a', guard: 'pearl', metal: 'gold', neck: 'maple' } }),
  goldie: who({ skin: '#eec19c', eyes: 'glasses', iris: '#3d5a3a', mouth: 'flat', beard: 'stubble', hairColor: '#7a4f30', topStyle: 'hazmat', top: '#ffd21f', top2: '#e0a800', legs: '#ffd21f', shoes: '#3c4a42', extra: 'hazmat', axe: { body: 'slab', color: '#5cc8e8', guard: 'white', neck: 'maple', head: 'inline' } }),
  plunk: who({ skin: '#efc6a2', eyes: 'lash', mouth: 'smile', beard: 'long', hair: 'bun', hairColor: '#eeece6', topStyle: 'robe', top: '#2f7f78', top2: '#f3e3b8', legs: '#4a3a2c', shoes: '#8a5a34', axe: { body: 'acoustic', color: '#c98a48', guard: 'tortoise', head: 'three' } }),
  duck: who({ skin: '#ffd53d', mouth: 'none', eyes: 'wide', topStyle: 'fur', top: '#ffd53d', top2: '#ffe78a', legs: '#ff8a2a', shoes: '#ff8a2a', extra: 'duck', axe: { color: '#41a8ff', neck: 'maple' } }),
  boo: who({ skin: '#fbfdfb', mouth: 'open', eyes: 'dots', iris: '#1d1519', topStyle: 'none', extra: 'ghost', axe: { body: 'hollow', color: '#3ecb7c', head: 'three' } }),
  king: who({ skin: '#a8663c', eyes: 'tired', iris: '#3a2418', mouth: 'none', hair: 'mane', hairColor: '#f3dfae', topStyle: 'robe', top: '#e98bb0', top2: '#fbe3ec', legs: '#6a4bb0', shoes: '#4a2a1c', extra: 'horse', axe: { body: 'single', color: '#fbfaf3', guard: 'gold', metal: 'gold', head: 'three', pickups: 'hh' } }),
};

// ------------------------------------------------------------- small drawing tools

const n1 = (n: number) => Math.round(n * 10) / 10;
type Pt = [number, number];
/** Joins tips and valleys with slightly bent lines, which reads as locks of hair. */
const locks = (pts: Pt[], bend = 0.16) => pts.slice(1).map(([x, y], i) => { const [a, b] = pts[i], s = i % 2 ? -1 : 1; return `Q${n1((a + x) / 2 - (y - b) * bend * s)} ${n1((b + y) / 2 + (x - a) * bend * s)} ${x} ${y}`; }).join('');
/** A ring of spikes round the head, from one angle to another. */
const ring = (from: number, to: number, inner: number, tips: number[], cx = 130, cy = 112, turn = 0.5): Pt[] => { const step = (to - from) / tips.length, at = (a: number, r: number): Pt => { const t = (a * Math.PI) / 180; return [n1(cx + Math.cos(t) * r), n1(cy + Math.sin(t) * r * 0.94)]; }; return [at(from, inner), ...tips.flatMap((r, i) => [at(from + step * (i + turn), r), at(from + step * (i + 1), inner)])]; };
const S = (d: string, fill: string, w = 5) => <path d={d} fill={fill} strokeWidth={w} />;
const L = (d: string, w = 4.5, c?: string) => <path d={d} fill="none" strokeWidth={w} stroke={c} />;
const N = (d: string, fill: string, o = 1) => <path d={d} fill={fill} stroke="none" opacity={o} />;
const dark = (c: string, k = 0.2) => mix(c, '#2a1030', k), pale = (c: string, k = 0.35) => mix(c, '#ffffff', k);
const star = (cx: number, cy: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.48 : r; return `${n1(cx + Math.cos(a) * q)} ${n1(cy + Math.sin(a) * q)}`; }).join('L')}Z`;

const HEAD = 'M56 122C54 74 88 52 130 52 172 52 206 74 204 122 203 160 172 183 130 183 88 183 57 160 56 122Z';
const CAP = 'M54 126C46 66 88 42 130 42 172 42 214 66 206 126';

// ------------------------------------------------------------- hair

const BACK: Record<string, string> = {
  messy: `M${ring(158, 382, 86, [106, 112, 100, 114, 104, 112, 106, 116, 102, 112, 100, 108]).slice(0, 1).join()}${locks(ring(158, 382, 86, [106, 112, 100, 114, 104, 112, 106, 116, 102, 112, 100, 108]), 0.12)}Z`,
  spiky: `M${ring(186, 354, 80, [112, 126, 136, 128, 138, 128, 112]).slice(0, 1).join()}${locks(ring(186, 354, 80, [112, 126, 136, 128, 138, 128, 112]), 0.1)}Z`,
  long: 'M52 110C44 60 84 38 130 38 176 38 216 60 208 110 214 160 212 200 222 244L200 234 190 248 172 232 88 232 70 248 60 234 38 244C48 200 46 160 52 110Z',
  bob: 'M46 118C38 58 84 36 130 36 176 36 222 58 214 118 218 148 216 170 208 188 180 196 80 196 52 188 44 170 42 148 46 118Z',
  afro: 'M52 160C30 158 22 134 34 118 18 100 26 72 46 68 46 42 74 26 94 34 108 12 146 10 160 30 184 20 210 40 210 64 234 72 240 102 224 118 236 138 226 160 206 160Z',
  curls: 'M54 150C36 146 32 126 44 116 34 100 42 80 58 78 60 56 82 46 98 52 110 34 146 34 158 50 178 44 200 58 202 78 220 82 226 102 216 116 228 128 222 148 206 150Z',
  wig: 'M54 118C44 62 86 32 130 32 174 32 216 62 206 118 218 118 224 132 216 142 228 148 226 166 212 168 214 184 196 190 188 180L72 180C64 190 46 184 48 168 34 166 32 148 44 142 36 132 42 118 54 118Z',
  mane: 'M60 130C40 80 74 34 118 34L104 16 132 30 136 10 150 32 172 20 168 42C210 60 220 120 212 200L198 188 192 206 176 180Z',
};
const tail = (s: number) => { const x = (v: number) => 130 + s * v; return <g key={s}>{S(`M${x(72)} 118C${x(98)} 110 ${x(108)} 134 ${x(94)} 148 ${x(112)} 156 ${x(108)} 178 ${x(94)} 182 ${x(104)} 194 ${x(98)} 214 ${x(84)} 218 ${x(70)} 208 ${x(74)} 190 ${x(82)} 182 ${x(66)} 176 ${x(64)} 156 ${x(78)} 148 ${x(62)} 142 ${x(60)} 124 ${x(72)} 118Z`, 'var(--h)')}</g>; };
const fringe = (pts: Pt[], bend?: number) => `${CAP}${locks([[206, 126], ...pts, [54, 126]], bend)}Z`;
const FRONT: Record<string, string[]> = {
  messy: [fringe([[204, 150], [188, 108], [178, 140], [162, 100], [148, 134], [130, 98], [112, 138], [100, 102], [84, 144], [72, 110], [58, 152]], 0.1)],
  short: [fringe([[196, 104], [180, 112], [162, 92], [146, 110], [122, 90], [106, 110], [86, 94], [74, 116], [64, 104]], 0.1)],
  spiky: ['M60 118C54 78 84 60 130 60 176 60 206 78 200 118L190 98 178 118 164 92 148 120 132 90 114 120 98 92 84 118 72 98Z'],
  long: ['M54 150C44 70 84 40 130 40 176 40 216 70 206 150 196 132 188 112 174 98 158 90 142 76 134 58 124 80 104 92 88 100 74 112 64 132 54 150Z'],
  bob: ['M50 140C42 70 84 40 130 40 176 40 218 70 210 140L200 112C160 120 100 120 60 112Z'],
  pigtails: ['M54 124C46 66 88 42 130 42 172 42 214 66 206 124 190 114 154 98 134 62 116 98 74 112 54 124Z'],
  quiff: ['M58 124C52 104 56 90 66 80 50 58 74 26 112 30 150 14 208 26 206 62 212 78 208 104 202 124 196 104 190 92 180 86 150 100 110 98 84 84 72 92 64 106 58 124Z'],
  bun: ['M100 40C96 14 164 14 160 40 154 54 106 54 100 40Z', 'M54 124C46 66 88 42 130 42 172 42 214 66 206 124 188 102 160 88 130 86 100 88 72 102 54 124Z'],
  afro: ['M56 122C62 92 92 80 130 80 168 80 198 92 204 122 200 80 170 56 130 56 90 56 60 80 56 122Z'],
  curls: ['M56 118C46 100 60 84 74 90 76 70 98 66 106 80 114 62 142 62 150 80 160 66 182 72 184 90 200 84 214 102 204 118 194 118 188 110 184 102 172 112 156 106 150 94 142 106 116 106 108 94 102 108 86 112 76 102 72 112 66 118 56 118Z'],
  swoop: ['M58 116C48 66 92 28 146 30 200 28 228 74 210 160 206 172 196 176 190 168 200 140 196 116 180 100 150 116 100 104 86 92 74 98 64 106 58 116Z'],
  mohawk: ['M96 62C88 44 92 30 82 14L106 26 112 0 130 20 146-4 152 22 178 10C168 30 172 46 164 62 142 54 118 54 96 62Z'],
  wig: ['M56 118C50 74 88 50 130 50 172 50 210 74 204 118 190 96 160 84 130 84 100 84 70 96 56 118Z'],
  mane: ['M112 40C132 30 160 44 156 64 150 82 138 90 128 104 130 84 120 78 108 88 112 70 104 58 112 40Z'],
};
const SHINE: Record<string, string> = { messy: 'M84 76Q96 62 112 58M124 56h8', spiky: 'M92 78Q108 68 124 68', short: 'M80 82Q94 64 116 58', long: 'M76 104Q84 78 108 64M176 78Q186 88 190 100', bob: 'M74 92Q90 76 118 72M130 71h10', pigtails: 'M76 98Q88 74 110 62', quiff: 'M92 48Q116 36 144 42M156 46l8 4', bun: 'M80 90Q96 68 118 62', afro: 'M62 72Q76 48 98 48', curls: 'M72 78Q80 66 92 64', swoop: 'M86 72Q110 44 150 46M164 50l10 6', mohawk: 'M112 44Q114 30 120 26', wig: 'M84 82Q100 66 124 64', mane: 'M126 46Q136 46 142 54' };

// ------------------------------------------------------------- face

const EX = [98, 162];
function Eyes({ s }: { s: ChibiSpec }) {
  const y = 134, k = s.eyes, ir = s.iris;
  const glossy = (x: number, rx = 12, ry = 16) => <g key={x}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={INK} stroke="none" /><path d={`M${x - rx + 3} ${y + 3}a${rx - 3} ${ry - 5} 0 0 0 ${2 * rx - 6} 0Z`} fill={ir} stroke="none" /><ellipse cx={x - 3.5} cy={y - 6.5} rx="4.5" ry="5.5" fill="#fff" stroke="none" /><circle cx={x + 5} cy={y + 6} r="2.2" fill="#fff" stroke="none" /></g>;
  const ball = (x: number, r: number, p: number, dx = 0, dy = 0) => <g key={x}><circle cx={x} cy={y} r={r} fill="#fff" strokeWidth="4" /><circle cx={x + dx} cy={y + dy} r={p} fill={ir} strokeWidth="3" /><circle cx={x + dx - 1.5} cy={y + dy - 1.5} r="1.6" fill="#fff" stroke="none" /></g>;
  if (k === 'none') return null;
  if (k === 'lash') return <>{EX.map((x, i) => <g key={x}>{L(`M${x - 13} ${y - 1}Q${x} ${y + 12} ${x + 13} ${y - 1}`)}{L(i ? `M${x + 12} ${y}l7 4M${x + 8} ${y + 5}l5 6` : `M${x - 12} ${y}l-7 4M${x - 8} ${y + 5}l-5 6`, 3.5)}</g>)}</>;
  if (k === 'shades') return <>{S('M74 120H126C128 146 118 154 102 154 84 154 74 144 74 120ZM134 120H186C186 144 176 154 158 154 142 154 132 146 134 120Z', '#201c26')}{L('M58 124 74 122M124 124h12M186 122 202 124')}{L('M84 128 94 144M144 128 154 144', 4, '#8b87a0')}</>;
  if (k === 'stars') return <>{EX.map((x) => <g key={x}>{S(star(x, y, 27), '#ffd23f')}{N(star(x, y, 16), '#ff8a5c')}{N(`M${x - 8} ${y - 6}l7-7 3 3-7 7Z`, '#fff')}</g>)}{L('M120 128h20')}</>;
  if (k === 'cat') return <>{EX.map((x) => <g key={x}><ellipse cx={x} cy={y} rx="14" ry="15" fill={ir === '#5b3a29' ? '#8ee06a' : ir} strokeWidth="4" /><ellipse cx={x} cy={y} rx="4" ry="11" fill={INK} stroke="none" /><circle cx={x - 5} cy={y - 6} r="3" fill="#fff" stroke="none" /></g>)}</>;
  if (k === 'tired') return <>{EX.map((x, i) => <g key={x}>{ball(x, 16, 6, i ? -3 : 3, 3)}{S(`M${x - 17} ${y - 1}A17 17 0 0 1 ${x + 17} ${y - 1}Z`, dark(s.skin, 0.12), 4)}{L(`M${x - 11} ${y + 22}q11 6 22 0`, 3, dark(s.skin, 0.4))}</g>)}</>;
  if (k === 'sleepy') return <>{EX.map((x) => <g key={x}>{N(`M${x - 17} ${y + 8}q17 24 34 0 -2 22-17 22T${x - 17} ${y + 8}Z`, '#8c7a9c', 0.55)}{ball(x, 15, 8, 0, 1)}{L(`M${x - 17} ${y - 7}q17-10 34 0`, 6)}</g>)}</>;
  if (k === 'wide') return <>{EX.map((x, i) => ball(x, 16, 5, i ? -4 : 4, 1))}</>;
  if (k === 'fierce') return <>{EX.map((x) => glossy(x, 12, 14))}{L('M80 110 114 120M180 110 146 120', 7)}</>;
  if (k === 'smoulder') return <>{EX.map((x) => <g key={x}>{glossy(x, 12, 13)}{L(`M${x - 16} ${y - 8}q16-10 32 0`, 6)}</g>)}{L('M80 112q16-12 32-2M180 112q-16-12-32-2', 6)}{L('M178 130l9-4M82 130l-9-4', 3.5)}</>;
  if (k === 'glasses') return <>{EX.map((x) => <g key={x}><circle cx={x} cy={y} r="19" fill="#ffffffb0" strokeWidth="4.5" /><circle cx={x} cy={y + 1} r="5.5" fill={INK} stroke="none" />{L(`M${x - 12} ${y - 7}l6-6`, 3.5, '#fff')}</g>)}{L('M117 132q13-7 26 0')}{L('M84 108l24 5M176 108l-24 5', 5)}</>;
  if (k === 'paint') return <>{N('M98 96C106 112 118 118 120 134 118 150 104 154 98 180 92 154 78 150 76 134 78 118 90 112 98 96ZM162 96C170 112 182 118 184 134 182 150 168 154 162 180 156 154 142 150 140 134 142 118 154 112 162 96Z', INK)}{EX.map((x) => <g key={x}><circle cx={x} cy={y} r="11" fill="#fff" stroke="none" /><circle cx={x} cy={y} r="5" fill={ir} stroke="none" /></g>)}</>;
  return <>{EX.map((x) => glossy(x, k === 'sparkle' ? 15 : 12, k === 'sparkle' ? 18 : 16))}{k === 'sparkle' && EX.map((x) => <path key={x} d={star(x + 5, y - 9, 5)} fill="#fff" stroke="none" />)}{L('M88 111q10-6 20-1M172 111q-10-6-20-1', 4)}</>;
}
function Mouth({ s }: { s: ChibiSpec }) {
  const m = s.mouth, tongue = '#ff8a8a';
  if (m === 'none') return null;
  if (m === 'flat') return L('M122 162h16');
  if (m === 'cat') return L('M116 157q7 9 14 0 7 9 14 0');
  if (m === 'smirk') return L('M118 162q14 6 24-5');
  if (m === 'stitch') return <>{L('M106 164h48', 3.5)}{L('M112 159v10M121 159v10M130 159v10M139 159v10M148 159v10', 3)}</>;
  if (m === 'grin') return <>{S('M110 154H150Q148 174 130 174 112 174 110 154Z', '#fff', 4.5)}{L('M130 154v19M118 155v13M142 155v13', 2.5)}</>;
  if (m === 'open' || m === 'shout') { const w = m === 'open' ? 13 : 19, h = m === 'open' ? 18 : 24; return <>{S(`M${130 - w} 153H${130 + w}Q${130 + w} ${153 + h} 130 ${153 + h} ${130 - w} ${153 + h} ${130 - w} 153Z`, '#7a1f2c', 4.5)}{N(`M${134 - w} ${147 + h}q${w - 4}-10 ${2 * w - 8} 0-3 5-${w - 4} 5t-${w - 4}-5Z`, tongue)}</>; }
  return L('M118 156q12 12 24 0');
}
function Beard({ s }: { s: ChibiSpec }) {
  const h = s.hairColor;
  if (s.beard === 'stubble') return S('M118 170Q130 164 142 170 142 188 130 190 118 188 118 170Z', h, 4);
  if (s.beard === 'tash') return S('M130 150C120 142 104 146 98 158 112 162 124 160 130 154 136 160 148 162 162 158 156 146 140 142 130 150Z', h, 4);
  if (s.beard === 'full' || s.beard === 'long') return S(s.beard === 'full' ? 'M58 130C66 146 84 146 96 150 112 144 148 144 164 150 176 146 194 146 202 130 206 172 172 198 130 198 88 198 54 172 58 130Z' : 'M58 130C66 146 84 146 96 150 112 144 148 144 164 150 176 146 194 146 202 130 206 170 184 190 164 204L148 218 142 208 130 236 118 208 112 218 96 204C76 190 54 170 58 130Z', h);
  return null;
}

// ------------------------------------------------------------- hats

function Hat({ s }: { s: ChibiSpec }) {
  const c = s.hatColor, d = dark(c), l = pale(c);
  switch (s.hat) {
    case 'beanie': return <><circle cx="130" cy="20" r="14" fill={l} />{S('M58 92C54 48 90 28 130 28 170 28 206 48 202 92Z', c)}{L('M96 38Q88 60 88 80M130 30V80M164 38Q172 60 172 80', 3, d)}{S('M50 84Q130 64 210 84L206 108Q130 88 54 108Z', d)}</>;
    case 'fedora': return <>{S('M72 78C76 34 98 18 118 26 126 30 134 30 142 26 162 18 184 34 188 78Z', c)}{S('M71 66Q130 52 189 66L190 82Q130 68 70 82Z', INK, 3)}{S('M30 92C40 74 90 70 130 70 170 70 220 74 230 92 200 98 160 88 130 88 100 88 60 98 30 92Z', c)}</>;
    case 'cowboy': return <>{S('M80 76C80 34 96 14 112 22 122 28 138 28 148 22 164 14 180 34 180 76Z', c)}{S('M79 62Q130 50 181 62L181 76Q130 64 79 76Z', d, 4)}{S('M18 62C30 96 90 74 130 74 170 74 230 96 242 62 246 98 196 98 130 92 64 98 14 98 18 62Z', c)}</>;
    case 'cap': return <>{S('M58 94C54 48 90 30 130 30 170 30 206 48 202 94Q130 76 58 94Z', c)}{L('M130 30V80', 3, d)}{S('M128 82C170 74 220 84 244 104 216 112 170 104 132 104 122 98 122 88 128 82Z', d)}<circle cx="130" cy="29" r="6" fill={d} /></>;
    case 'captain': return <>{S('M50 62C48 34 90 18 130 18 170 18 212 34 210 62 198 78 180 80 174 82H86C80 80 62 78 50 62Z', '#fbfaf3')}{S('M72 78Q130 62 188 78V98Q130 82 72 98Z', c)}{S('M66 100Q130 78 194 100 186 116 130 100 74 116 66 100Z', INK, 3)}{S(star(130, 60, 12), '#ffc93a', 3)}</>;
    case 'crown': return <>{S('M78 76 68 22 100 48 130 10 160 48 192 22 182 76Q130 62 78 76Z', c)}{[[68, 20], [130, 10], [192, 20]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" fill="#fff" strokeWidth="4" />)}{S('M124 56l6-9 6 9-6 9Z', '#e5402b', 3)}</>;
    case 'top': return <>{S('M86 74 78 2Q130-10 182 2L174 74Z', c)}{S('M84 54Q130 44 176 54L174 74Q130 62 86 74Z', '#e5402b', 4)}{S('M46 82Q130 54 214 82 200 98 130 86 60 98 46 82Z', c)}</>;
    case 'phones': return <>{L('M50 126C40 10 220 10 210 126', 14)}{L('M50 126C40 10 220 10 210 126', 6, l)}{S('M56 104C38 100 34 112 34 128 34 144 38 156 56 152Z', c)}{S('M204 104C222 100 226 112 226 128 226 144 222 156 204 152Z', c)}</>;
    case 'horns': return <>{S('M76 70C50 62 40 38 48 12 58 34 80 40 98 52Z', c)}{S('M184 70C210 62 220 38 212 12 202 34 180 40 162 52Z', c)}</>;
    case 'cat': return <>{S('M62 84 60 24 108 50Z', c)}{S('M198 84 200 24 152 50Z', c)}{N('M72 66 71 42 90 53ZM188 66 189 42 170 53Z', '#ff9fb0')}</>;
    case 'flower': return <g>{[0, 1, 2, 3, 4].map((i) => { const a = (i * Math.PI * 2) / 5; return <circle key={i} cx={n1(184 + Math.cos(a) * 12)} cy={n1(74 + Math.sin(a) * 12)} r="9.5" fill={c} strokeWidth="4" />; })}<circle cx="184" cy="74" r="7" fill="#ffc93a" strokeWidth="3" /></g>;
    case 'band': return <>{S('M200 92 238 82 226 100 244 112 204 108Z', c, 4)}{S('M56 104Q130 72 204 104L205 122Q130 90 55 122Z', c)}{S('M106 88Q130 80 154 88V107Q130 99 106 107Z', '#dfe6ea', 4)}{S('M130 103C123 100 121 94 122 90 126 88 134 88 138 90 139 94 137 100 130 103Z', INK, 1)}</>;
  }
  return null;
}

// ------------------------------------------------------------- guitar

const BODY: Record<string, string> = {
  double: 'M-36 0C-38-22-22-27-10-20-2-16 6-17 12-24 20-30 34-24 27-15 23-10 24-6 30-5V5C25 6 24 9 26 13 30 20 20 25 12 20 4 15-4 15-12 21-26 28-37 20-36 0Z',
  single: 'M-36 0C-38-24-18-28-8-20 0-15 8-17 16-19 26-20 30-12 30-5V5C34 4 36 12 29 14 27 9 24 10 20 17 12 23 0 15-8 21-20 29-37 22-36 0Z',
  slab: 'M-36 0C-38-24-20-26-8-20 2-15 10-18 18-19 27-20 30-12 30-5V5C33 5 35 13 27 17 22 19 22 12 18 14 10 20 0 15-8 21-20 27-37 22-36 0Z',
  horns: 'M-34 0C-36-22-20-25-8-18 2-12 8-17 20-27 24-29 25-25 22-18 20-11 26-6 32-5V5C26 6 20 11 22 18 25 25 24 29 20 27 8 17 2 12-8 18-20 25-36 22-34 0Z',
  offset: 'M-38 4C-40-18-26-28-12-20-4-15 4-20 12-25 22-30 33-22 28-14 25-9 26-6 30-5V5C25 6 25 10 27 14 29 22 16 24 8 18 0 13-6 18-12 23-26 31-37 22-38 4Z',
  vee: 'M30-6-34-32C-42-34-44-26-38-22L-10 0-38 22C-44 26-42 34-34 32L30 6Z', bolt: 'M30-6 14-26 4-22-12-14-40-30-34 4-26 24-6 14 18 28 30 6Z',
  hollow: 'M-38 0C-38-28-18-30-6-21 2-16 10-24 20-22 32-19 34-8 32 0 34 8 32 19 20 22 10 24 2 16-6 21-18 30-38 28-38 0Z',
};
BODY.acoustic = BODY.hollow;
const GUARD: Record<string, string> = { white: '#fbfaf3', black: '#26242c', tortoise: '#7a2f1c', pearl: '#e8f1f2', mint: '#c9efd8', gold: '#e9b42e' }, WOOD: Record<string, string> = { rosewood: '#6a3b24', maple: '#efc47e', ebony: '#2c2530' }, METAL: Record<string, string> = { chrome: '#d3dbe0', gold: '#e9b42e', black: '#38343f' };
function Guitar({ g, photo, id }: { g: Axe; photo?: string; id: string }) {
  const b = BODY[g.body] ?? BODY.double, c = g.finish === 'natural' ? '#e2ab62' : g.color, c2 = g.color2, ac = g.body === 'acoustic', wood = WOOD[g.neck] ?? '#6a3b24', met = METAL[g.metal] ?? '#d3dbe0';
  return <>
    <clipPath id={id}><path d={b} /></clipPath>
    {S('M20-4.500H92V4.500H20Z', wood, 4)}{L('M42-4v8M52-4v8M61-4v8M69-4v8M76-4v8M83-4v8', 1.4, '#e9e2d2')}
    {S(g.head === 'point' ? 'M90-5 104-11 122-3 100 8 90 5Z' : g.head === 'three' ? 'M90-5 97-10H114V10H97L90 5Z' : 'M90-5C98-6 100-12 112-13 122-13 122-5 118-2 112 2 104 8 90 5Z', g.headPaint ? c : g.head === 'three' ? '#33262a' : '#efc47e', 4)}
    {[98, 105, 112].map((x) => <circle key={x} cx={x} cy={-15} r="2.6" fill={met} strokeWidth="2" />)}
    {S(b, c)}
    <g clipPath={`url(#${id})`} stroke="none">
      {(g.finish === 'burst' || g.finish === 'flame') && <><rect x="-60" y="-50" width="120" height="100" fill={c2} /><path d={b} fill={c} transform="scale(.78)" /></>}
      {g.finish === 'flame' && <path d="M-28-30v60M-18-30v60M-8-30v60M2-30v60M12-30v60M22-30v60" stroke={dark(c, 0.2)} strokeWidth="3" />}
      {g.finish === 'stripes' && <path d="M-44-20 30-40M-44 0 40-24M-30 30 0-34M-10 40 24-30M-46 14 34 14" stroke={c2} strokeWidth="5" />}
      {g.finish === 'checker' && Array.from({ length: 72 }, (_, i) => (((i % 9) + Math.floor(i / 9)) % 2 ? <rect key={i} x={-44 + (i % 9) * 9} y={-36 + Math.floor(i / 9) * 9} width="9" height="9" fill={c2} /> : null))}
      {g.finish === 'photo' && photo && <image href={photo} x="-44" y="-36" width="80" height="72" preserveAspectRatio="xMidYMid slice" />}
      <path d="M-50 16C-20 34 20 24 40 10V50H-50Z" fill={INK} opacity=".16" /><path d="M-32-6C-32-18-22-22-14-18" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".75" />
      {(g.finish === 'sparkle' || g.finish === 'metallic') && [[-24, 10], [-12, -14], [4, 14], [16, -16], [-30, -4], [22, 14]].map(([x, y]) => <path key={x} d={star(x, y, 4)} fill="#fff" />)}
    </g>
    {!ac && g.guard !== 'none' && S('M-14 4C-8-12 6-10 22-7V6C14 6 14 12 6 14-4 14-12 14-14 4Z', GUARD[g.guard] ?? '#fbfaf3', 2.5)}
    {ac ? <><circle cx="6" cy="0" r="8.5" fill="#3a2016" strokeWidth="2.5" />{S('M-24-7h5V7h-5Z', '#4a2a1a', 2)}</> : <>{(g.pickups.startsWith('h') ? [-6, 10] : [-8, 2, 12]).map((x) => <rect key={x} x={x} y="-6" width={g.pickups.startsWith('h') ? 6 : 3.5} height="12" rx="1.5" fill={g.pickupColor} strokeWidth="2" />)}{S('M-25-6h7V6h-7Z', met, 2)}<circle cx="-14" cy="13" r="3" fill={met} strokeWidth="2" /></>}
    {L('M-22-2.500H92M-22 0H92M-22 2.500H92', 0.9, '#f4f1ea')}
  </>;
}

// ------------------------------------------------------------- body

/** A thick outlined limb. */
const limb = (d: string, c: string, w = 17) => <>{L(d, w + 9)}{L(d, w, c)}</>;
function Clothes({ s }: { s: ChibiSpec }) {
  const { top: a, top2: b } = s, T = 'M103 178C96 200 92 226 94 250 116 258 144 258 166 250 168 226 164 200 157 178Z';
  const shade = N('M148 180C156 204 158 230 154 252 162 252 166 250 166 250 168 226 164 200 157 178Z', INK, 0.14);
  switch (s.topStyle) {
    case 'none': return null;
    case 'stripes': return <>{S(T, a)}{L('M100 200H160M97 217H163M96 234H165', 7, b)}{shade}{L('M103 178C96 200 92 226 94 250 116 258 144 258 166 250 168 226 164 200 157 178')}</>;
    case 'jacket': return <>{S(T, b)}{S('M103 178C96 200 92 226 94 250 102 254 112 255 118 255L122 182Z', a)}{S('M157 178C164 200 168 226 166 250 158 254 148 255 142 255L138 182Z', a)}{S('M108 180 124 184 114 204ZM152 180 136 184 146 204Z', pale(a, 0.14), 4)}</>;
    case 'suit': return <>{S(T, a)}{S('M116 180H144L130 224Z', '#fbfaf3', 4)}{S('M126 184h8l4 26-8 10-8-10Z', b, 3.5)}{shade}</>;
    case 'hoodie': return <>{S(T, a)}{S('M100 186Q130 210 160 186L156 176H104Z', dark(a), 4)}{L('M120 198v14M140 198v14', 3.5, b)}{shade}</>;
    case 'star': return <>{S(T, a)}{S(star(130, 208, 15), b, 3)}{shade}</>;
    case 'poncho': return <>{S('M106 176 70 236 90 240 102 256 118 244 130 260 142 244 158 256 170 240 190 236 154 176Z', a)}{L('M88 216 112 224 130 232 148 224 172 216', 6, b)}{L('M98 200 130 210 162 200', 4, b)}</>;
    case 'royal': return <>{S(T, a)}{S('M112 178Q130 206 148 178L142 220Q130 226 118 220Z', '#fbfaf3', 4)}{[204, 220, 236].map((y) => <g key={y}><circle cx="106" cy={y} r="4" fill={b} strokeWidth="2.5" /><circle cx="154" cy={y} r="4" fill={b} strokeWidth="2.5" /></g>)}</>;
    case 'coat': return <>{S(T, '#241c3c')}{S('M104 176C90 204 80 244 76 276L106 268 122 186ZM156 176C170 204 180 244 184 276L154 268 138 186Z', a)}{L('M108 184 100 262M152 184 160 262', 5, b)}{S('M100 172 122 190 106 204ZM160 172 138 190 154 204Z', b, 4)}</>;
    case 'sweater': return <>{S('M103 178C90 204 86 234 88 258 116 266 144 266 172 258 174 234 170 204 157 178Z', a)}{L('M92 250Q130 258 168 250', 3, dark(a))}{S('M108 178Q130 194 152 178L150 186Q130 202 110 186Z', dark(a, 0.12), 3.5)}</>;
    case 'track': return <>{S(T, a)}{L('M130 184V254', 3.5)}{S('M106 178 128 186 126 198 102 190ZM154 178 132 186 134 198 158 190Z', b, 3.5)}{shade}</>;
    case 'robe': return <>{S('M103 178C94 206 84 240 82 268L178 268C176 240 166 206 157 178Z', a)}{S('M112 178Q122 206 128 222L136 222Q142 204 148 178Z', s.skin, 4)}{L('M112 180Q120 206 130 224L128 266M148 180Q142 204 132 222', 8, b)}</>;
    case 'hazmat': return <>{S('M103 178C92 204 88 232 90 256 116 264 144 264 170 256 172 232 168 204 157 178Z', a)}{L('M130 186V258', 4)}{L('M98 236H162', 4, b)}{shade}</>;
    case 'fur': return <>{S(T, a)}<ellipse cx="130" cy="222" rx="24" ry="30" fill={b} stroke="none" /></>;
    case 'robot': return <>{S('M98 184H162L166 250H94Z', a)}<circle cx="130" cy="204" r="9" fill="#ffd23f" strokeWidth="4" /></>;
    case 'astro': return <>{S(T, a)}{S('M112 196h36v18h-36Z', b, 4)}{L('M97 236H163', 5, b)}{shade}</>;
    case 'disco': return <>{S(T, a)}{S('M112 178H148L130 216Z', s.skin, 4)}{S('M106 172 126 188 110 200ZM154 172 134 188 150 200Z', b, 4)}</>;
  }
  return <>{S(T, a)}{S('M112 178Q130 192 148 178Z', s.skin, 4)}{shade}</>;
}

// ------------------------------------------------------------- the whole figure

function Person({ s, photo, id }: { s: ChibiSpec; photo?: string; id: string }) {
  const x = s.extra, fur = s.topStyle === 'fur', sk = s.skin, bare = s.shoes === 'skin', shoe = bare ? sk : s.shoes, sleeve = s.topStyle === 'none' ? sk : s.top, hand = x === 'robot' ? '#7d8b91' : x === 'cat' ? s.top2 : x === 'hazmat' ? '#3c4a42' : sk, short = ['tee', 'star', 'stripes'].includes(s.topStyle);
  const wide = ['coat', 'robe', 'sweater', 'poncho'].includes(s.topStyle) ? 21 : 17, animal = ['cat', 'duck', 'horse', 'yeti', 'ghost', 'robot'].includes(x ?? '');
  const bigHat = ['beanie', 'fedora', 'cowboy', 'cap', 'captain', 'top'].includes(s.hat), front = FRONT[s.hair], tall = ['spiky', 'mohawk', 'quiff', 'afro', 'bun', 'curls'].includes(s.hair);
  const back = bigHat && ['spiky', 'afro', 'curls'].includes(s.hair) ? 'bob' : s.hair;
  const f: ReactNode = <>
    {/* behind */}
    <g className="c-head">{BACK[back] && S(BACK[back], 'var(--h-lo)')}{s.hair === 'pigtails' && [-1, 1].map(tail)}{x === 'cat' && <>{S('M60 96 50 20 112 54Z', sk)}{S('M200 96 210 20 148 54Z', sk)}{N('M72 70 66 42 94 56ZM188 70 194 42 166 56Z', '#f2a7a7')}</>}{x === 'horse' && <>{S('M84 66C68 50 66 26 74 8 92 18 104 36 104 54Z', sk)}{S('M176 66C192 50 194 26 186 8 168 18 156 36 156 54Z', sk)}</>}{x === 'yeti' && <>{S(`M${ring(100, 440, 90, [104, 108, 104, 110, 104, 108, 104, 110, 104, 108, 104, 110, 104, 108]).slice(0, 1).join()}${locks(ring(100, 440, 90, [104, 108, 104, 110, 104, 108, 104, 110, 104, 108, 104, 110, 104, 108], 130, 116), 0.12)}Z`, s.top)}{S('M72 46C56 40 50 22 56 8 66 22 80 24 92 36ZM188 46C204 40 210 22 204 8 194 22 180 24 168 36Z', '#f0dcb0')}</>}{x === 'duck' && S('M122 56C104 40 108 18 122 14 120 24 126 28 132 24 132 10 148 8 154 16 144 20 146 30 154 32 150 44 142 50 138 56Z', sk)}</g>
    {x === 'cat' && <g className="c-tail">{limb('M160 246C196 252 214 232 204 208 198 194 212 186 218 192', sk, 12)}</g>}{x === 'horse' && <g className="c-tail">{S('M164 236C196 232 214 254 206 286 200 278 194 282 188 288 190 266 180 254 162 252Z', s.hairColor)}</g>}
    {x !== 'ghost' && <>{limb('M116 246V278', s.legs, 19)}{limb('M144 246V278', s.legs, 19)}{bare ? <>{S('M102 280Q116 272 128 282 130 296 114 296 96 296 102 280ZM158 280Q144 272 132 282 130 296 146 296 164 296 158 280Z', sk)}{L('M106 289v4M112 290v4M148 290v4M154 289v4', 2.5)}</> : x === 'duck' ? S('M94 294Q104 276 122 280L128 296ZM166 294Q156 276 138 280L132 296Z', shoe) : <>{S('M96 292C94 276 112 272 126 278V296H98ZM164 292C166 276 148 272 134 278V296H162Z', shoe)}{L('M97 292H126M134 292H163', 3, INK)}</>}</>}
    {x === 'ghost' ? S('M92 170C80 204 74 246 78 284L94 272 108 290 122 274 136 292 150 274 166 288 182 272C186 236 178 200 168 170Z', sk) : <Clothes s={s} />}
    {/* fretting arm, guitar, strumming arm */}
    {limb('M156 196C172 200 184 208 178 214', sleeve, wide)}
    <g className="c-axe" transform="translate(112 234) rotate(-25)"><Guitar g={s.axe} photo={photo} id={id} /></g>
    <circle cx="177" cy="207" r="10" fill={hand} strokeWidth="4.5" />{L('M170 203h13M170 209h13', 2.5)}
    <g className="c-arm">{limb('M104 196C84 204 78 222 98 232', sleeve, wide)}{short && limb('M84 216C84 224 90 229 98 232', sk, 13)}{s.topStyle === 'track' && L('M100 192C78 202 74 222 92 234', 4, s.top2)}<circle cx="104" cy="234" r="10.5" fill={hand} strokeWidth="4.5" /></g>
    {/* head */}
    <g className="c-head">
      {x === 'hazmat' && S('M40 124C36 58 82 30 130 30 178 30 224 58 220 124 218 172 180 200 130 200 80 200 42 172 40 124Z', s.top)}
      {x === 'robot' ? <>{L('M130 50V24')}<circle cx="130" cy="18" r="9" fill="#ff5a4d" />{S('M46 108h16v40H46ZM198 108h16v40h-16Z', '#7d8b91')}{S('M74 50H186Q204 50 204 68V164Q204 182 186 182H74Q56 182 56 164V68Q56 50 74 50Z', sk)}{S('M80 82H180Q190 82 190 92V146Q190 156 180 156H80Q70 156 70 146V92Q70 82 80 82Z', '#20333a')}<g className="c-eyes">{L('M88 124q10-16 20 0M152 124q10-16 20 0', 6, '#7dffd2')}</g>{L('M118 138q12 9 24 0', 5, '#7dffd2')}{L('M84 60h18', 4, '#fff')}</> : S(x === 'yeti' ? 'M70 122C68 86 96 74 130 74 164 74 192 86 190 122 190 160 164 178 130 178 96 178 70 160 70 122Z' : HEAD, sk)}
      {!animal && x !== 'hazmat' && N('M196 100C200 150 168 172 118 178 170 186 206 160 201 120Z', INK, 0.09)}
      {x === 'horse' && <>{N('M118 54H142C148 90 148 120 142 140H118C112 120 112 90 118 54Z', '#fbf3e4')}{S('M84 160C84 140 106 136 130 136 154 136 176 140 176 160 176 184 154 194 130 194 106 194 84 184 84 160Z', '#e6bd94')}{L('M112 156v5M148 156v5', 6)}{L('M112 178Q130 184 150 174')}</>}
      {x === 'cat' && <>{L('M52 142 78 146M50 156 78 154M208 142 182 146M210 156 182 154', 3)}{L('M118 58v14M130 56v16M142 58v14', 5, dark(sk, 0.4))}{N('M122 148h16l-8 8Z', '#d77f86')}</>}
      {x === 'yeti' && L('M118 60l6 12 6-12 6 12 6-12', 4)}
      {x === 'grim' && null}
      {!['robot', 'horse'].includes(x ?? '') && N('M66 152q10-8 20 0-2 9-10 9t-10-9ZM174 152q10-8 20 0-2 9-10 9t-10-9Z', '#ff7d7d', s.eyes === 'paint' ? 0 : s.eyes === 'sleepy' ? 0.25 : 0.5)}
      <Beard s={s} /><g className="c-eyes"><Eyes s={s} /></g>{s.mouth !== 'none' && <Mouth s={s} />}{s.beard === 'full' || s.beard === 'long' ? <Mouth s={{ ...s, mouth: s.mouth === 'flat' ? 'flat' : s.mouth }} /> : null}
      {x === 'duck' && <>{S('M96 158C104 146 118 148 130 150 142 148 156 146 164 158 160 176 146 180 130 180 114 180 100 176 96 158Z', '#ff8a2a')}{L('M100 162Q130 172 160 162', 3.5)}</>}
      {x === 'patch' && <>{S('M144 116H182L176 146Q162 154 150 146Z', INK, 3)}{L('M60 104 146 118M182 118 202 112', 4)}</>}
      {x === 'plaster' && <>{S('M64 146l22-8 4 10-22 8Z', '#ffe0b0', 3)}{L('M75 145l3 6', 2.5)}</>}
      {x === 'mole' && <circle cx="150" cy="154" r="3" fill={INK} stroke="none" />}
      {x === 'horse' && S('M78 88H124C126 106 118 114 102 114 86 114 78 106 78 88ZM136 88H182C182 106 174 114 158 114 142 114 134 106 136 88Z', '#2a2438', 4)}
      {front && !bigHat && <g>{front.map((d) => <path key={d} d={d} fill="var(--h)" strokeWidth="5" />)}{SHINE[s.hair] && L(SHINE[s.hair], 5, 'var(--h-hi)')}</g>}
      {front && bigHat && !tall && s.hair !== 'none' && <path d={front[front.length - 1]} fill="var(--h)" strokeWidth="5" />}
      <Hat s={s} />
      {x === 'cat' && <g className="c-cig">{S('M140 162 176 172 174 180 138 170Z', '#fff', 3.5)}{S('M170 170 180 173 178 181 168 178Z', '#ff7a2f', 3)}<g className="c-smoke">{L('M184 168C196 158 180 148 192 136 202 126 190 116 200 104', 5, '#ffffffd9')}</g></g>}
      {x === 'hazmat' && <><path d="M40 124C36 58 82 30 130 30 178 30 224 58 220 124 218 172 180 200 130 200 80 200 42 172 40 124ZM66 126C66 160 94 178 130 178 166 178 194 160 194 126 194 94 166 82 130 82 94 82 66 94 66 126Z" fill={s.top} fillRule="evenodd" strokeWidth="5" />{L('M80 52Q100 40 126 40', 5, '#fff6b8')}{S('M112 180H148V200Q130 210 112 200Z', '#3c4a42', 4)}{L('M120 188h20M120 195h20', 3, '#9db0a5')}</>}
      {x === 'astro' && <><circle cx="130" cy="112" r="96" fill="#bfe9ff" fillOpacity=".2" strokeWidth="5" />{L('M58 84Q74 48 108 34M52 104v8', 7, '#ffffffd0')}</>}
    </g>
    {x === 'medal' && <>{L('M116 184 130 206 144 184', 4, '#ffd23f')}{S(star(130, 212, 9), '#ffd23f', 3)}</>}
    {x === 'cake' && <g className="c-cake">{S('M22 296 30 266H78L88 296Z', '#ffe9b8', 4)}{S('M24 276H82L78 264H30Z', '#fff', 4)}{L('M26 287H85', 5, '#f2708a')}{S('M44 262C42 248 62 248 62 262 60 270 46 270 44 262Z', '#e5402b', 3.5)}{L('M53 250l3-6', 3.5, '#3a9a52')}</g>}
    {x === 'menace' && <g className="c-menace" opacity=".9">{[[20, 60, 1], [226, 40, 0.8], [12, 128, 0.7]].map(([a, b, k]) => <path key={a} transform={`translate(${a} ${b}) scale(${k})`} d="M0 6H20L10 26H24L-2 58 6 34H-8Z" fill="#a04be0" strokeWidth="4" />)}</g>}
  </>;
  return <g fill="none" stroke={INK} strokeLinejoin="round" strokeLinecap="round" style={{ '--h': s.hairColor, '--h-lo': dark(s.hairColor, 0.28), '--h-hi': pale(s.hairColor, 0.42) } as CSSProperties}>{f}</g>;
}

export function Chibi({ spec, title, playing, beat = 0.6, locked, photo }: { spec: ChibiSpec; title?: string; playing?: boolean; beat?: number; locked?: boolean; photo?: string }) {
  const id = useId().replace(/\W/g, '');
  return (
    <svg className={`chibi${playing ? ' playing' : ''}${locked ? ' locked' : ''}`} viewBox="0 -14 260 326" role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true} style={{ '--beat': `${beat}s` } as CSSProperties}>
      <ellipse className="c-floor" cx="130" cy="296" rx="70" ry="9" />
      {/* the same drawing in white and fatter, for the sticker edge */}
      {!locked && <g className="c-edge"><Person s={spec} photo={photo} id={`${id}e`} /></g>}
      <Person s={spec} photo={photo} id={id} />
    </svg>
  );
}

/** The flat guitar by itself, for browsers that can't show the 3D one. */
export function GuitarPicture({ spec, photo }: { spec: GuitarSpec; photo?: string }) {
  const id = useId().replace(/\W/g, '');
  return <svg className="chibi flat-guitar" viewBox="-60 -70 200 140" role="img" aria-label="Your guitar"><g transform="rotate(-24 35 0)" stroke={INK} strokeLinejoin="round" strokeLinecap="round"><Guitar g={spec} photo={photo} id={id} /></g></svg>;
}
