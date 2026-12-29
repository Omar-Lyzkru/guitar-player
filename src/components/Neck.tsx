/** The guitar neck, seen as you look down at it: thick string nearest you. */
import type { CSSProperties } from 'react';
import type { FretNote } from '../lib/music.ts';
import { noteName, STRING_COLORS, TUNING } from '../lib/music.ts';

export type NeckDot = FretNote & { finger?: number; label?: string; state?: 'now' | 'next' | 'good' | 'bad' };
const FINGER = ['open', 'index', 'middle', 'ring', 'pinky'];

export function Neck({ dots, from = 0, to = 12, lefty, tuning = TUNING, onPick }: {
  dots: NeckDot[]; from?: number; to?: number; lefty?: boolean; tuning?: number[]; onPick?: (n: FretNote) => void;
}) {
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
      <rect x={lefty ? 0 : open} y="4" width={W - open} height={H - 34} rx="5" fill="#4a2c1c" />
      <rect x={lefty ? 0 : open} y={H - 48} width={W - open} height="18" fill="#000" opacity=".2" />
      {marks.map((f) => f % 12 === 0
        ? <g key={f} fill="#e6d8b4" opacity=".8"><circle cx={fx(mid(f))} cy={y(2) + 17} r="8" /><circle cx={fx(mid(f))} cy={y(n - 1) - 17} r="8" /></g>
        : <circle key={f} cx={fx(mid(f))} cy={(y(1) + y(n)) / 2} r="8" fill="#e6d8b4" opacity=".8" />)}
      {Array.from({ length: count + 1 }, (_, i) => from + i).map((f) => <rect key={f} x={fx(edge(f)) - (f === 0 ? 5 : 2)} y="4" width={f === 0 ? 10 : 4} height={H - 34} fill={f === 0 ? '#f4efe0' : '#c9c3b2'} />)}
      {Array.from({ length: count }, (_, i) => from + i + 1).map((f) => <text key={f} x={fx(mid(f))} y={H - 6} textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor" opacity={marks.includes(f) || f === 1 ? 0.95 : 0.5}>{f}</text>)}
      {tuning.map((m, i) => <g key={i}>
        <rect x="0" y={y(i + 1) - (1 + i * 0.35)} width={W} height={2 + i * 0.7} fill={STRING_COLORS[i % 6]} opacity=".75" />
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
