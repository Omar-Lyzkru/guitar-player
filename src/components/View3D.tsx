/** The 3D guitar, and the pictures behind things. */
import { useEffect, useRef, useState } from 'react';
import { calm } from '../lib/apply.ts';
import { type GuitarSpec, type Look } from '../lib/look.ts';
import { picURL } from '../lib/library.ts';
import { useLook } from '../lib/store.ts';

const studio = () => import('../three/studio.ts'), guitars = () => import('../three/guitar.ts');
export const load3D = () => Promise.all([studio(), guitars()]);
export const image = (src: string) => new Promise<HTMLImageElement | undefined>((ok) => { if (!src) return ok(undefined); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(undefined); i.src = src; });
const photoOf = async (g: GuitarSpec) => (g.finish === 'photo' ? image(await picURL(g.pic)) : undefined);
export const sceneURL = async (l: Look) => (l.stage.scene === 'mine' ? picURL(l.stage.pic) : l.stage.scene === 'plain' ? '' : `./scenes/${l.stage.scene}.webp`);

/** 'live' moves, 'still' is drawn once, 'none' means this browser can't do 3D. */
export function useMode(): 'live' | 'still' | 'none' | null {
  const want = useLook().theme.graphics, [m, set] = useState<'live' | 'still' | 'none' | null>(null);
  useEffect(() => { let on = true; void studio().then((s) => { const g = s.gpu(); if (on) set(g === 'none' ? 'none' : want === 'live' || (want === 'auto' && g === 'gpu') ? 'live' : 'still'); }).catch(() => on && set('none')); return () => { on = false; }; }, [want]);
  return m;
}

/** Which strings a pointer crossed between two places on the screen. */
type Crossed = (x0: number, y0: number, x1: number, y1: number) => number[];
export function LiveGuitar({ spec, title, zoom, onReady }: { spec: GuitarSpec; title?: string; zoom?: boolean; onReady?: (pluck: (i: number, a?: number) => void, crossed: Crossed) => void }) {
  const mode = useMode(), ref = useRef<HTMLCanvasElement>(null), view = useRef<import('../three/studio.ts').View>(null);
  const [bad, setBad] = useState(false), show = mode && mode !== 'none' && !bad;
  useEffect(() => {
    if (!show) return;
    let v: import('../three/studio.ts').View | undefined, on = true;
    void studio().then((s) => { if (!on || !ref.current) return; try { v = view.current = s.view(ref.current, zoom ? { dir: [-0.42, 0.3, 1], fov: 24, pad: 0.62, idle: 0.32, moving: mode === 'live' && !calm() } : { dir: [-0.22, 0.28, 1], fov: 24, pad: 1.03, drag: true, idle: 0.2, moving: mode === 'live' && !calm() }); } catch { setBad(true); } });
    return () => { on = false; v?.stop(); view.current = null; };
  }, [show, mode]);
  useEffect(() => {
    if (!show) return;
    let on = true;
    const t = setTimeout(async () => {
      const [g, photo] = await Promise.all([guitars(), photoOf(spec), document.fonts.load('40px Shrikhand')]);
      await studio();
      if (!on || !view.current) return;
      const m = g.makeGuitar(spec, { photo });
      const r = ref.current?.getBoundingClientRect();
      m.rotation.z = zoom ? 0.16 : r && r.height > r.width * 0.7 ? 0.95 : 0.05; // stood up to fill a tall space
      view.current.set(m);
      const crossed: Crossed = (x0, y0, x1, y1) => {
        const v = view.current, r = ref.current?.getBoundingClientRect();
        if (!v || !r) return [];
        const at = (p: import('three').Vector3) => { const q = m.localToWorld(p.clone()).project(v.cam); return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height]; };
        return m.strings.flatMap(([a, b], i) => { const [ax, ay] = at(a), [bx, by] = at(b), side = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax), on = (x: number) => x > Math.min(ax, bx) - 40 && x < Math.max(ax, bx) + 10; return on(x1) && side(x0, y0) * side(x1, y1) < 0 ? [i] : []; });
      };
      onReady?.((i, a) => m.pluck(i, a), crossed);
    }, 60);
    return () => { on = false; clearTimeout(t); };
  }, [show, mode, JSON.stringify(spec)]);
  return show ? <canvas ref={ref} className="live" role="img" aria-label={title ?? 'Your guitar. Drag to turn it.'} /> : mode === 'none' ? <img src="./title.webp" className="live flat" alt={title ?? 'Your guitar'} /> : null;
}

/** A picture of yours, by id. */
export function usePic(id: string) { const [u, set] = useState(''); useEffect(() => { let on = true; void picURL(id).then((x) => on && set(x)); return () => { on = false; }; }, [id]); return u; }
/** The venue behind the notes. */
export function useScene() { const l = useLook(), [u, set] = useState(''); useEffect(() => { let on = true; void sceneURL(l).then(image).then((i) => on && set(i?.src ?? '')); return () => { on = false; }; }, [l.stage.scene, l.stage.pic]); return u; }
