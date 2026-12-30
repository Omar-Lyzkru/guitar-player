/** The title screen. It loads six things while it tunes six strings, then waits for any key. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { LiveGuitar, load3D, useMode } from '../components/View3D.tsx';
import { calm } from '../lib/apply.ts';
import { audio, pluck, riff } from '../lib/audio.ts';
import { loadLibrary } from '../lib/library.ts';
import { loadTakes } from '../lib/takes.ts';
import { TUNING } from '../lib/music.ts';
import { ENGINE, loadEngine } from '../lib/player.ts';
import { useLook } from '../lib/store.ts';

const JOBS: (() => Promise<unknown>)[] = [
  () => document.fonts.load('40px Shrikhand'),
  () => load3D(),
  () => Promise.all([loadLibrary(), loadTakes()]),
  () => loadEngine(),
  () => fetch(ENGINE + 'font/Bravura.woff2').then((r) => r.arrayBuffer()),
  () => fetch(ENGINE + 'soundfont/sonivox.sf3').then((r) => r.arrayBuffer()),
];
type Crossed = (x0: number, y0: number, x1: number, y1: number) => number[];

export function Start({ onEnter }: { onEnter: () => void }) {
  const l = useLook(), mode = useMode();
  const [tuned, setTuned] = useState(0), [leaving, setLeaving] = useState(false), [seen, setSeen] = useState(false);
  const ring = useRef<(i: number, a?: number) => void>(() => {}), crossed = useRef<Crossed>(() => []);
  const ready = tuned === 6;
  useEffect(() => {
    let n = 0;
    // Counted in order, whichever file lands first. A failed file is retried when it's needed.
    JOBS.forEach((j) => j().catch(() => {}).finally(() => { const s = 5 - n++; setTimeout(() => { ring.current(s, 0.05); setTuned((t) => t + 1); }, 140 * n); }));
  }, []);

  useEffect(() => {
    if (!ready || leaving) return;
    const go = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab')) return;
      e.preventDefault();
      setLeaving(true);
      audio(); riff(l.sound.riff, 0.3);
      [5, 4, 3, 2, 1, 0].forEach((s, k) => setTimeout(() => ring.current(s, 0.1), 300 + k * 40));
      setTimeout(onEnter, calm() ? 100 : 1250);
    };
    addEventListener('keydown', go); addEventListener('pointerup', go);
    return () => { removeEventListener('keydown', go); removeEventListener('pointerup', go); };
  }, [ready, leaving, onEnter]);

  // Run the mouse across the strings to strum them.
  const at = useRef<[number, number] | null>(null);
  const move = (e: React.PointerEvent) => {
    if (at.current) for (const i of crossed.current(...at.current, e.clientX, e.clientY)) { ring.current(i, 0.07); if (navigator.userActivation?.hasBeenActive) pluck(TUNING[i], { gain: 0.3 }); }
    at.current = [e.clientX, e.clientY];
  };
  const onReady = useCallback((f: (i: number, a?: number) => void, c: Crossed) => { ring.current = f; crossed.current = c; setTimeout(() => setSeen(true), 60); }, []);
  const words = l.home.title.trim() || 'Guitar Player', long = Math.max(...words.split(/\s+/).map((w) => w.length));
  return (
    <div className={`start${ready ? ' ready' : ''}${leaving ? ' leaving' : ''}`} onPointerMove={move}>
      <div className="start-rays" aria-hidden="true" /><div className="start-beams" aria-hidden="true"><i /><i /><i /></div>
      <div className={`start-guitar${seen || mode === 'none' ? ' in' : ''}`}>{mode === 'none' ? <img src="./title.webp" alt="" /> : <LiveGuitar spec={l.guitar} zoom title="Your guitar" onReady={onReady} />}</div>
      <div className="start-text">
        <h1 style={{ '--long': Math.max(6, long) } as React.CSSProperties}>{words.split(/\s+/).map((w, i) => <span key={i}>{w}</span>)}</h1>
        <p role="status">{leaving ? 'Plugged in' : ready ? l.home.enter || 'Press any key' : `Tuning up, ${tuned} of 6 strings`}</p>
      </div>
    </div>
  );
}
