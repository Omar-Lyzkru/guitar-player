/** Puts a look into effect: colors, type, textures, sounds. */
import { setKit, setUiMuted } from './audio.ts';
import { contrast, mix, readable, type Look } from './look.ts';
import { picURL } from './library.ts';
import { setA4, STRING_COLORS } from './music.ts';

const FONTS: Record<string, () => Promise<unknown>> = {
  Righteous: () => import('@fontsource/righteous/latin-400.css'), Bungee: () => import('@fontsource/bungee/latin-400.css'), Monoton: () => import('@fontsource/monoton/latin-400.css'),
  Rye: () => import('@fontsource/rye/latin-400.css'), 'Permanent Marker': () => import('@fontsource/permanent-marker/latin-400.css'), 'Metal Mania': () => import('@fontsource/metal-mania/latin-400.css'),
  'Bebas Neue': () => import('@fontsource/bebas-neue/latin-400.css'), 'Press Start 2P': () => import('@fontsource/press-start-2p/latin-400.css'),
  'Nunito Variable': () => import('@fontsource-variable/nunito/wght.css'), 'Atkinson Hyperlegible': () => Promise.all([import('@fontsource/atkinson-hyperlegible/latin-400.css'), import('@fontsource/atkinson-hyperlegible/latin-700.css')]),
  OpenDyslexic: () => Promise.all([import('@fontsource/opendyslexic/latin-400.css'), import('@fontsource/opendyslexic/latin-700.css')]),
};
export const loadFonts = (names = Object.keys(FONTS)) => names.forEach((n) => { FONTS[n]?.().catch(() => {}); });
/** Some faces run wide or tall. Headings are scaled so swapping them doesn't break a line. */
const FIT: Record<string, number> = { Monoton: 0.76, 'Press Start 2P': 0.56, Bungee: 0.8, 'Bebas Neue': 1.16, Rye: 0.86, 'Permanent Marker': 0.94, 'Metal Mania': 1.06, Righteous: 0.94, 'Archivo Variable': 0.94 };

const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const noise = (id: string, freq: string, dark: string, a: number, size: number) => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="4" stitchTiles="stitch"/><feDiffuseLighting lighting-color="#fff" surfaceScale="1.7" diffuseConstant="1"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting></filter><rect width="100%" height="100%" filter="url(#${id})" opacity="${a}" style="mix-blend-mode:multiply"/><rect width="100%" height="100%" fill="${dark}" opacity="0"/></svg>`);
/** What the page is covered in. Returned as background layers. */
function texture(l: Look, photo: string) {
  const { bg, ink, texture: t } = l.theme, lo = mix(bg, '#000000', 0.09), hi = mix(bg, '#ffffff', 0.14);
  if (t === 'tolex') return `radial-gradient(120% 90% at 50% 0%, ${mix(bg, '#ffffff', 0.16)}aa, transparent 60%), ${noise('t', '0.16 0.2', ink, 0.34, 260)}`;
  if (t === 'tweed') return `repeating-linear-gradient(58deg, ${mix(bg, '#5a3210', 0.34)}88 0 2px, transparent 2px 7px), repeating-linear-gradient(-58deg, ${hi}aa 0 2px, transparent 2px 6px), ${noise('w', '0.9 0.5', ink, 0.3, 200)}`;
  if (t === 'rays') return `repeating-conic-gradient(from 0deg at 82% 34%, ${lo} 0 7deg, transparent 7deg 14deg)`;
  if (t === 'dots') return `radial-gradient(${mix(bg, ink, 0.2)} 24%, transparent 26%) 0 0 / 14px 14px, radial-gradient(${mix(bg, ink, 0.2)} 24%, transparent 26%) 7px 7px / 14px 14px`;
  if (t === 'check') return `repeating-conic-gradient(${lo} 0 25%, transparent 0 50%) 0 0 / 72px 72px`;
  if (t === 'wood') return `repeating-linear-gradient(0deg, transparent 0 118px, ${mix(bg, '#000000', 0.4)} 118px 121px), ${noise('g', '0.006 0.22', ink, 0.42, 900)}`;
  if (t === 'photo' && photo) return `linear-gradient(${bg}66, ${bg}99), url("${photo}") center / cover fixed`;
  return 'none';
}

let turn = 0;
export async function applyLook(l: Look) {
  const mine = ++turn, t = l.theme, r = document.documentElement, on = (c: string) => readable('#ffffff', c, 4);
  loadFonts([t.show, t.body]);
  STRING_COLORS.splice(0, 6, l.notes.s1, l.notes.s2, l.notes.s3, l.notes.s4, l.notes.s5, l.notes.s6);
  setA4(l.sound.a4); setUiMuted(!l.sound.ui); setKit({ master: l.sound.master / 100, pluck: l.sound.pluck, click: l.sound.click });
  const ink = readable(t.ink, t.card), out = readable(t.ink, t.bg), stage = l.stage.color, darkCard = contrast(t.card, '#000000') < 6;
  const vars: Record<string, string> = {
    surf: t.bg, 'surf-lo': mix(t.bg, '#000000', 0.12), 'surf-hi': mix(t.bg, '#ffffff', 0.28), ink, out, paper: t.card, field: darkCard ? mix(t.card, '#000000', 0.25) : mix(t.card, '#ffffff', 0.7), mint: mix(t.card, t.bg, 0.24),
    red: t.accent, 'red-lo': mix(t.accent, '#000000', 0.26), 'on-red': on(t.accent), sun: t.sun, 'on-sun': readable('#12231f', t.sun), 'on-ink': readable(t.card, ink), line: `${t.line}px`,
    stage, 'stage-hi': mix(stage, '#ffffff', 0.1), 'stage-lo': mix(stage, '#000000', 0.4), pale: readable('#eef7ec', stage), round: String(t.round / 100), zoom: String(t.zoom / 100),
    show: `'${t.show}', 'Cooper Black', Georgia, serif`, body: `'${t.body}', system-ui, sans-serif`, fit: String(FIT[t.show] ?? 1), l1: l.stage.light1, l2: l.stage.light2, l3: l.stage.light3,
  };
  for (const [k, v] of Object.entries(vars)) r.style.setProperty(`--${k}`, v);
  r.dataset.motion = t.motion; r.dataset.show = t.show; r.style.colorScheme = darkCard ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
  const photo = t.texture === 'photo' ? await picURL(t.pic) : '';
  if (mine !== turn) return;
  r.style.setProperty('--texture', texture(l, photo));
  // The grain shades the color under it instead of greying it out.
  const grain = contrast(t.bg, '#000000') < 7 ? 'soft-light' : 'multiply', layers: Record<string, string> = { tolex: `normal, ${grain}`, tweed: `normal, normal, ${grain}`, wood: `normal, ${grain}` };
  r.style.setProperty('--blend', layers[t.texture] ?? 'normal');
}
export const calm = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
