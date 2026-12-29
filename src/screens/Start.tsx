import { useEffect, useRef, useState } from 'react';
import { audio, pluck, strum } from '../lib/audio.ts';
import { ENGINE, loadEngine } from '../lib/player.ts';
import { loadLibrary } from '../lib/library.ts';
import { STRING_COLORS, TUNING } from '../lib/music.ts';

/** Six things to load, six strings to tune. */
const JOBS: (() => Promise<unknown>)[] = [
  () => document.fonts.load('40px Shrikhand'),
  () => document.fonts.load('700 16px "Archivo Variable"'),
  () => loadLibrary(),
  () => loadEngine(),
  () => fetch(ENGINE + 'font/Bravura.woff2').then((r) => r.arrayBuffer()),
  () => fetch(ENGINE + 'soundfont/sonivox.sf3').then((r) => r.arrayBuffer()),
];
const yNeck = (i: number) => 563 + i * 15, yBridge = (i: number) => 550 + i * 20.5;

export function Start({ onEnter }: { onEnter: () => void }) {
  const [tuned, setTuned] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const amp = useRef([26, 26, 26, 26, 26, 26]);
  const loose = useRef([true, true, true, true, true, true]);
  const ready = tuned === 6;

  useEffect(() => {
    let n = 0;
    // Strings are tuned in order, whichever file lands first. A failed file is retried when it's needed.
    JOBS.forEach((j) => j().catch(() => {}).finally(() => { const s = 5 - n++; setTimeout(() => { loose.current[s] = false; amp.current[s] = 15; setTuned((t) => t + 1); }, 140 * n); }));
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      paths.current.forEach((p, i) => {
        if (!p) return;
        if (!loose.current[i]) amp.current[i] *= 0.965;
        const a = calm ? 0 : amp.current[i], w = loose.current[i] ? Math.sin(now * 0.004 + i) * a : Math.sin(now * (0.075 - i * 0.004)) * a;
        const y0 = yNeck(i), y1 = yBridge(i);
        p.setAttribute('d', `M-20 ${y0}Q700 ${(y0 + y1) / 2 + w * 2} 1420 ${y1}`);
      });
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!ready || leaving) return;
    const go = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab')) return;
      e.preventDefault();
      setLeaving(true);
      audio();
      const t = audio().currentTime + 0.42;
      amp.current = amp.current.map(() => 15);
      strum([40, 47, 52, 56, 59, 64], 0.34, 0.04);
      // A little E riff as the lights come up.
      [[0.62, 64], [0.76, 67], [0.9, 69], [1.12, 71], [1.3, 76]].forEach(([d, m]) => pluck(m, { gain: 0.3, when: t + d }));
      setTimeout(onEnter, matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 1250);
    };
    addEventListener('keydown', go);
    addEventListener('pointerup', go);
    return () => { removeEventListener('keydown', go); removeEventListener('pointerup', go); };
  }, [ready, leaving, onEnter]);

  // Run the mouse across the strings to strum them.
  const lastY = useRef<number | null>(null);
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    if (lastY.current !== null) for (let i = 0; i < 6; i++) {
      const y = yNeck(i) + (yBridge(i) - yNeck(i)) * (pt.x / 1420);
      if ((lastY.current - y) * (pt.y - y) < 0) { amp.current[i] = 13; if (navigator.userActivation?.hasBeenActive) pluck(TUNING[i], { gain: 0.3 }); }
    }
    lastY.current = pt.y;
  };

  return (
    <div className={`start${ready ? ' ready' : ''}${leaving ? ' leaving' : ''}`}>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMid slice" onPointerMove={move} aria-hidden="true">
        <rect width="1600" height="900" fill="#86cdb9" />
        <g transform="translate(1240 600)">{Array.from({ length: 18 }, (_, i) => <path key={i} d="M0 0 1900-170V170Z" fill="#78c2ad" transform={`rotate(${i * 20})`} />)}</g>
        <g className="cable"><path d="M1640 960Q1560 940 1600 850T1566 776" stroke="#12231f" strokeWidth="17" fill="none" strokeLinecap="round" /><rect x="1548" y="724" width="34" height="62" rx="8" fill="#ffb930" /><rect x="1572" y="724" width="10" height="62" rx="5" fill="#d98f14" /><rect x="1558" y="690" width="14" height="38" fill="#c9d1d6" /></g>
        <path d="M930 482C896 410 884 340 934 312c58-32 108 28 188 42 82 14 140-54 262-64 164-14 286 98 286 304 0 214-104 312-262 316-128 4-176-84-268-90-82-4-140 64-212 44-52-14-42-100 4-144Z" fill="#0d1f1b" opacity=".25" transform="translate(-14 26)" />
        <path d="M930 482C896 410 884 340 934 312c58-32 108 28 188 42 82 14 140-54 262-64 164-14 286 98 286 304 0 214-104 312-262 316-128 4-176-84-268-90-82-4-140 64-212 44-52-14-42-100 4-144Z" fill="#e5402b" />
        <path d="M928 720c-46 44-56 130-4 144 72 20 130-48 212-44 92 6 140 94 268 90 158-4 262-102 262-316 0-34-3-65-10-94-8 200-104 306-250 312-128 4-190-92-282-94-82-2-138 62-186 40-20-10-20-24-10-38Z" fill="#b92c1c" />
        <path d="M918 352c14-32 60-14 104 10 50 26 100 26 150 8" stroke="#ff8f79" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d="M960 470q60-54 170-46 130 8 200-50 40-24 66 14 40 70 24 240-10 116-90 116-70 0-130-34-90-44-190-24-50 8-60-40Z" fill="#cfd8c8" />
        <path d="M960 470q60-54 170-46 130 8 200-50 40-24 66 14 40 70 24 240-10 116-90 116-70 0-130-34-90-44-190-24-50 8-60-40Z" fill="#fbfaf3" transform="translate(6 -2) scale(.99 .985)" />
        <rect x="-20" y="548" width="1010" height="106" fill="#5a3320" /><rect x="-20" y="640" width="1010" height="14" fill="#3e2114" />
        {Array.from({ length: 12 }, (_, i) => 60 + i * 84 - i * i * 1.1).map((x, i) => <g key={i}><rect x={x} y="548" width="6" height="106" fill="#d9d3c0" />{[1, 3, 5, 8, 10].includes(i) && <circle cx={x + 42} cy="601" r="10" fill="#f0e3bf" />}</g>)}
        <rect x="984" y="548" width="12" height="106" fill="#2c170d" />
        {[1064, 1172, 1280].map((x, i) => <g key={x} transform={`rotate(${i === 2 ? -9 : 0} ${x} 601)`}><rect x={x - 19} y="530" width="38" height="146" rx="19" fill="#12231f" />{[0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={x} cy={yBridge(k) - (1420 - x) * 0.012 + (2.5 - k) * 1.2} r="6" fill="#c9d1d6" />)}</g>)}
        <rect x="1398" y="530" width="66" height="146" rx="8" fill="#c9d1d6" /><path d="M1450 530h6q8 0 8 8v130q0 8-8 8h-6Z" fill="#8f9ca3" />
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="1410" y={yBridge(i) - 8} width="24" height="16" rx="3" fill="#eef1f2" />)}
        {[[1360, 712], [1286, 716]].map(([x, y]) => <g key={x}><circle cx={x - 3} cy={y + 6} r="25" fill="#000" opacity=".2" /><circle cx={x} cy={y} r="25" fill="#12231f" /><path d={`M${x} ${y}l10-20`} stroke="#fbfaf3" strokeWidth="5" strokeLinecap="round" /></g>)}
        <circle cx="1565" cy="676" r="22" fill="#c9d1d6" /><circle cx="1565" cy="676" r="11" fill="#12231f" />
        <circle className="lamp" cx="1500" cy="430" r="13" />
        {TUNING.map((_, i) => <path key={i} ref={(el) => { paths.current[i] = el; }} fill="none" stroke={5 - i < tuned ? (leaving ? STRING_COLORS[i] : '#f7f4e6') : '#9aa39c'} strokeWidth={2 + i * 0.8} />)}
      </svg>
      <div className="start-text">
        <h1>Guitar<br />Player</h1>
        <p role="status">{leaving ? 'Plugged in' : ready ? 'Press any key to plug in' : `Tuning up, ${tuned} of 6 strings`}</p>
      </div>
    </div>
  );
}
