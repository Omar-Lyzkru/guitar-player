import { describe, expect, it } from 'vitest';
import { applyPart, cleanLook, contrast, controls, DEFAULT, fromCode, PRESETS, readable, SCENES, SECTIONS, shuffle, toCode, type Look, type Sec } from '../src/lib/look.ts';
import { existsSync } from 'node:fs';
import { CATS, SLEEVES } from '../src/lib/cats.ts';
import { FIGURES } from '../src/lib/game.ts';
import { cutOut } from '../src/lib/library.ts';
import { upgrade } from '../src/lib/store.ts';

describe('looks', () => {
  it('has a control for every setting, and no control twice', () => {
    for (const s of SECTIONS) { const ks = controls(s.id).map((c) => c.k); expect(new Set(ks).size).toBe(ks.length); expect(Object.keys(DEFAULT[s.id]).sort()).toEqual([...ks].sort()); }
  });
  it('repairs junk instead of breaking', () => {
    for (const junk of [null, 5, 'x', [], { guitar: null }, { theme: { bg: 'url(evil)', zoom: 9e9 }, notes: { shape: 'no' }, home: { order: 'gig,gig,bad' } }]) {
      const l = cleanLook(junk as never);
      for (const c of controls('theme')) if (c.t === 'color') expect(String(l.theme[c.k as 'bg'])).toMatch(/^#[0-9a-f]{6}$/i);
      expect(l.theme.zoom).toBeLessThanOrEqual(140); expect(l.notes.shape).toBe(DEFAULT.notes.shape);
    }
  });
  it('goes through a code and back', () => {
    for (const x of PRESETS) { const l = applyPart(DEFAULT, x.look), back = fromCode(toCode(l), DEFAULT); for (const s of ['guitar', 'theme', 'stage', 'notes'] as Sec[]) expect(back[s]).toEqual(l[s]); }
    expect(() => fromCode('hello', DEFAULT)).toThrow(); expect(() => fromCode('GP1.%%%%', DEFAULT)).toThrow();
  });
  it('never puts names, photos or messages in a code', () => {
    const l: Look = structuredClone(DEFAULT); l.you.name = 'Zanzibar'; l.theme.pic = 'pic-secret'; l.guitar.pic = 'pic-secret'; l.stage.pic = 'pic-secret'; l.you.pic = 'pic-secret'; l.home.title = 'Zanzibar';
    const c = toCode(l).replace(/^GP1\./, ''), text = atob(c.replace(/-/g, '+').replace(/_/g, '/'));
    expect(text).not.toContain('Zanzibar'); expect(text).not.toContain('pic-secret');
  });
  it('surprises stay valid and leave the keys alone', () => {
    for (let i = 0; i < 60; i++) { const l = shuffle(DEFAULT, ['guitar', 'you', 'theme', 'stage', 'notes']); expect(cleanLook(l)).toEqual(l); expect(l.practice).toEqual(DEFAULT.practice); }
  });
  it('picks text you can read on any color', () => {
    for (let i = 0; i < 400; i++) { const h = () => '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0'), bg = h(); expect(contrast(readable(h(), bg), bg)).toBeGreaterThanOrEqual(4.4); }
    expect(contrast('#ffffff', DEFAULT.theme.accent)).toBeGreaterThan(4);
  });
  it('carries old saves over', () => {
    const p = upgrade({ v: 1, xp: 640, figures: ['patch', 'grim'], active: 'grim', settings: { leftHanded: true, uiSound: false, micLatency: 90 } } as never);
    expect([p.xp, p.active, p.look.notes.lefty, p.look.sound.ui, p.settings.micLatency]).toEqual([640, 'grim', true, false, 90]);
  });
});

describe('pictures', () => {
  const there = (f: string) => expect(existsSync(`public/${f}`), f).toBe(true);
  it('every cat, sleeve and backdrop has its file, and every photo its credit', () => {
    for (const f of FIGURES) expect(CATS[f.id], f.id).toBeTruthy();
    for (const c of controls('you')) if (c.t === 'pick' && c.k === 'cat') for (const [x] of c.o) if (x !== 'mine') expect(CATS[x], x).toBeTruthy();
    for (const [k, c] of Object.entries(CATS)) { there(`cats/${k}.webp`); expect(c.by && c.url.startsWith('https://www.flickr.com/')).toBeTruthy(); }
    SLEEVES.forEach((_, i) => there(`sleeves/${i}.webp`));
    for (const [s] of SCENES) if (s !== 'plain' && s !== 'mine') there(`scenes/${s}.webp`);
  });
  it('moves old backdrops and drawn figures on without breaking', () => {
    const l = cleanLook({ stage: { scene: 'garage' }, you: { name: 'Sam', skin: '#d79a6e', hair: 'afro' } });
    expect([l.stage.scene, l.you.name, l.you.cat]).toEqual(['prison', 'Sam', 'mochi']); expect('hair' in l.you).toBe(false);
  });
});

describe('cutting a character out', () => {
  const paint = (w: number, h: number, f: (x: number, y: number) => number[]) => { const p = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.set(f(x, y), (y * w + x) * 4); return p; };
  it('clears the background, keeps white inside the outline, trims the margin', () => {
    // a white shape with a black outline on light grey
    const px = paint(40, 40, (x, y) => { const d = Math.max(Math.abs(x - 20), Math.abs(y - 20)); return d > 10 ? [245, 245, 245, 255] : d > 7 ? [10, 10, 10, 255] : [250, 250, 250, 255]; });
    expect(cutOut(px, 40, 40)).toEqual({ x: 10, y: 10, w: 21, h: 21 });
    expect(px[(20 * 40 + 20) * 4 + 3]).toBe(255); expect(px[3]).toBe(0);
  });
  it('leaves see-through pictures alone apart from the trim', () => {
    const px = paint(20, 20, (x, y) => (x > 4 && x < 15 && y > 4 && y < 15 ? [255, 255, 255, 255] : [0, 0, 0, 0]));
    expect(cutOut(px, 20, 20)).toEqual({ x: 5, y: 5, w: 10, h: 10 }); expect(px[(10 * 20 + 10) * 4 + 3]).toBe(255);
  });
  it('gives the whole picture back when there is nothing to find', () => { expect(cutOut(paint(8, 8, () => [9, 9, 9, 255]), 8, 8)).toEqual({ x: 0, y: 0, w: 8, h: 8 }); });
});
