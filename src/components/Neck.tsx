/** The guitar neck, seen as you look down at it: thick string nearest you. */
import { useId, type CSSProperties } from 'react';
import { mix } from '../lib/look.ts';
import { useLook } from '../lib/store.ts';
import type { FretNote } from '../lib/music.ts';
import { noteName, STRING_COLORS, TUNING } from '../lib/music.ts';

export type NeckDot = FretNote & { finger?: number; label?: string; state?: 'now' | 'next' | 'good' | 'bad' };
const FINGER = ['open', 'index', 'middle', 'ring', 'pinky'];

export function Neck({ dots, from = 0, to = 12, lefty, tuning = TUNING, onPick }: {
  dots: NeckDot[]; from?: number; to?: number; lefty?: boolean; tuning?: number[]; onPick?: (n: FretNote) => void;
}) {
  const look = useLook().guitar, id = useId().replace(/\W/g, '');
  const [w1, w2] = ({ maple: ['#d9a659', '#b9813a'], ebony: ['#2c2626', '#151112'] } as Record<string, [string, string]>)[look.neck] ?? ['#5b3522', '#38200f'];
  const pearl = look.neck === 'maple' ? '#2a1c12' : '#efe6cf', wire = look.metal === 'gold' ? ['#fff0b8', '#c9962f'] : look.metal === 'copper' ? ['#ffd9c0', '#b5683c'] : look.metal === 'black' ? ['#8a9196', '#33383b'] : ['#ffffff', '#8d989d'];
  const n = tuning.length, W = 1200, H = 30 + n * 34, open = 74;
  // Frets get closer together up the neck, softened so high frets stay readable.
  const count = to - from, ratio = 0.975;
  const total = (1 - ratio ** count) / (1 - ratio);
  const edge = (f: number) => open + ((1 - ratio ** (f - from)) / (1 - ratio) / total) * (W - open - 12);
  const mid = (f: number) => (f <= from ? open / 2 : (edge(f - 1) + edge(f)) / 2);
  const fx = (x: number) => (lefty ? W - x : x);
  const y = (s: number) => 22 + (s - 1) * 34;
  const marks = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].filter((f) => f > from && f <= to);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="neck" role="img" aria-label="Guitar neck showing where to put your fingers">
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix(w1, '#ffffff', 0.12)} /><stop offset=".5" stopColor={w1} /><stop offset="1" stopColor={w2} /></linearGradient>
        <linearGradient id={`${id}f`} x1="0" x2="1"><stop offset="0" stopColor={wire[1]} /><stop offset=".4" stopColor={wire[0]} /><stop offset="1" stopColor={wire[1]} /></linearGradient>
        <radialGradient id={`${id}p`} cx=".35" cy=".3"><stop offset="0" stopColor={mix(pearl, '#ffffff', 0.6)} /><stop offset="1" stopColor={pearl} /></radialGradient>
        <filter id={`${id}g`} x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".004 .42" numOctaves="3" seed="7" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 1.9" /></filter>
      </defs>
      <rect x={lefty ? 0 : open} y="4" width={W - open} height={H - 34} rx="5" fill={`url(#${id}w)`} />
      <rect x={lefty ? 0 : open} y="4" width={W - open} height={H - 34} filter={`url(#${id}g)`} opacity={look.neck === 'maple' ? 0.3 : 0.55} />
      <rect x={lefty ? 0 : open} y={H - 44} width={W - open} height="14" fill="#000" opacity=".28" />
      {look.inlay !== 'none' && <g fill={`url(#${id}p)`} opacity=".92">{marks.map((f) => {
        const x = fx(mid(f)), c = (y(1) + y(n)) / 2, bw = (edge(f) - edge(f - 1)) * 0.52, ys = f % 12 === 0 ? [y(2) + 17, y(n - 1) - 17] : [c];
        if (look.inlay === 'blocks') return <rect key={f} x={x - bw / 2} y={y(1) + 8} width={bw} height={y(n) - y(1) - 16} rx="4" opacity=".8" />;
        if (look.inlay === 'fins') return <path key={f} d={`M${x - bw / 2} ${y(n) - 8}Q${x - bw / 4} ${y(1) + 14} ${x + bw / 2} ${y(1) + 8}Q${x + bw / 3} ${y(n) - 30} ${x + bw / 2} ${y(n) - 8}Z`} opacity=".8" />;
        return <g key={f}>{ys.map((cy) => (look.inlay === 'stars' ? <path key={cy} d="M0-14 4-4.500 14-4.300 6 2 8.700 12 0 6-8.700 12-6 2-14-4.300-4-4.500Z" transform={`translate(${x} ${cy})`} /> : <circle key={cy} cx={x} cy={cy} r="8.500" />))}</g>;
      })}</g>}
      {Array.from({ length: count + 1 }, (_, i) => from + i).map((f) => <rect key={f} x={fx(edge(f)) - (f === 0 ? 5 : 2)} y="4" width={f === 0 ? 10 : 4} height={H - 34} fill={f === 0 ? '#f4efe0' : `url(#${id}f)`} />)}
      {Array.from({ length: count }, (_, i) => from + i + 1).map((f) => <text key={f} x={fx(mid(f))} y={H - 6} textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor" opacity={marks.includes(f) || f === 1 ? 0.95 : 0.5}>{f}</text>)}
      {tuning.map((m, i) => <g key={i}>
        <rect x="0" y={y(i + 1) + 2} width={W} height={2.4 + i * 0.7} fill="#000" opacity=".35" />
        <rect x="0" y={y(i + 1) - (1.2 + i * 0.35)} width={W} height={2.4 + i * 0.7} fill={STRING_COLORS[i % 6]} opacity=".85" /><rect x="0" y={y(i + 1) - (0.9 + i * 0.3)} width={W} height="1" fill="#fff" opacity=".6" />
        <text x={fx(16)} y={y(i + 1) + 6} textAnchor="middle" fontSize="18" fontWeight="800" fill={STRING_COLORS[i % 6]} stroke="#0f1a1d" strokeWidth="5" paintOrder="stroke">{i === 0 ? noteName(m).toLowerCase() : noteName(m)}</text>
      </g>)}
      {dots.filter((d) => d.fret === 0 || (d.fret > from && d.fret <= to)).map((d) => {
        const x = fx(d.fret === 0 ? 50 : mid(d.fret)), c = STRING_COLORS[(d.string - 1) % 6], next = d.state === 'next';
        const text = d.label ?? (d.fret === 0 ? '0' : d.finger ? String(d.finger) : '');
        return <g key={`${d.string}.${d.fret}.${d.state}`} className={`dot ${d.state ?? 'now'}`} style={{ transformOrigin: `${x}px ${y(d.string)}px` } as CSSProperties}>
          <circle cx={x} cy={y(d.string)} r={next ? 13 : 17} fill={next ? '#0f1a1d' : d.state === 'bad' ? '#7d8b91' : c} stroke={next ? c : '#fff'} strokeWidth={next ? 3 : d.state === 'good' ? 5 : 2.5} opacity={next ? 0.9 : 1} />
          <text x={x} y={y(d.string) + (next ? 5.5 : 7)} textAnchor="middle" fontSize={next ? 15 : 20} fontWeight="800" fill={next ? c : '#0f1a1d'}>{text}</text>
          <title>{d.fret === 0 ? 'Open string' : `Fret ${d.fret}${d.finger ? `, ${FINGER[d.finger]} finger` : ''}`}</title>
        </g>;
      })}
      {onPick && Array.from({ length: n }, (_, s) => Array.from({ length: count + 1 }, (_, i) => from + i).map((f) => {
        const a = f === from ? 0 : edge(f - 1), b = f === from ? open : edge(f);
        return <rect key={`${s}.${f}`} x={lefty ? W - b : a} y={y(s + 1) - 17} width={b - a} height="34" fill="transparent" className="pickable" onClick={() => onPick({ string: s + 1, fret: f })} />;
      }))}
    </svg>
  );
}
