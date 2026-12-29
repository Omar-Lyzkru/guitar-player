/** Small shared pieces: icons, sleeves, chord boxes, pop-ups. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { chordShape, STRING_COLORS } from '../lib/music.ts';
import type { Song } from '../lib/songs.ts';

const PATHS: Record<string, ReactNode> = {
  play: <path d="M7 4.5v15l13-7.5Z" fill="currentColor" stroke="none" />,
  pause: <path d="M6 5h4v14H6Zm8 0h4v14h-4Z" fill="currentColor" stroke="none" />,
  heart: <path d="M12 20S4 14.6 4 9a4.3 4.3 0 0 1 8-2.2A4.3 4.3 0 0 1 20 9c0 5.6-8 11-8 11Z" />,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5.5 5.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M14 5l-7 7 7 7M7 12h13" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2m0-12.8-2.2 2.2m-8.4 8.4-2.2 2.2" /></>,
  loop: <path d="M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1m3 10-3-3 3-3m-3 3h12a4 4 0 0 0 4-4v-1" />,
  metro: <path d="M8.5 3h7L20 21H4ZM12 15l6-9M6 15h12" />,
  flame: <path d="M12 3c1 4 6 6 6 11.5A6 6 0 0 1 6 14.500c0-2.500 1.500-4 2.500-5 .3 1.500 1 2.300 2 2.500C10 9 10.500 6 12 3Z" fill="currentColor" stroke="none" />,
  pick: <path d="M12 21.500C8 21.500 2.500 10 3 6.500 3.400 3.600 8 2.500 12 2.500s8.600 1.100 9 4C21.500 10 16 21.500 12 21.500Z" fill="currentColor" stroke="none" />,
  star: <path d="m12 3 2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7Z" fill="currentColor" stroke="none" />,
  hand: <path d="M8 13V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4.500-1.500-6-4.500l-1.800-3.600a1.500 1.500 0 0 1 2.600-1.500Z" />,
  trash: <path d="M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13" />,
  out: <path d="M14 4h6v6m0-6-9 9M18 14v6H4V6h6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  volume: <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Zm11.500-1a5 5 0 0 1 0 7M18 6a8.500 8.500 0 0 1 0 12" />,
};
export const Icon = ({ n, size = 20, fill }: { n: string; size?: number; fill?: boolean }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[n]}</svg>
);

export const LEVELS = ['', 'First week', 'Easy', 'Getting there', 'Tricky', 'Hard'];
export const Level = ({ n }: { n: number }) => <span className="level" title={LEVELS[n]}><span className="lv-dots" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>{LEVELS[n]}</span>;
export const Stars = ({ n, size = 18 }: { n: number; size?: number }) => <span className="stars" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((i) => <span key={i} className={i <= n ? 'on' : ''}><Icon n="star" size={size} /></span>)}</span>;

// ------------------------------------------------------------- record sleeves

const SLEEVES: Record<string, [string, string, string]> = {
  Rock: ['#e5402b', '#12231f', '#ffb930'], Blues: ['#27406e', '#41a8ff', '#fbfaf3'], Folk: ['#ffb930', '#a8622f', '#fbfaf3'],
  Classical: ['#7d2b3d', '#f3c7b0', '#ffb930'], Holiday: ['#1f6b4a', '#e5402b', '#fbfaf3'], Gospel: ['#5a3b8c', '#ffb930', '#f3c7b0'],
  Nursery: ['#41a8ff', '#ffd23f', '#fbfaf3'], Party: ['#c8327a', '#ffd23f', '#fbfaf3'], Shanty: ['#1f5f78', '#8fd6e6', '#fbfaf3'],
  Irish: ['#2c8a53', '#ff9440', '#fbfaf3'], Imported: ['#12231f', '#7fcab5', '#e5402b'],
};
export function Sleeve({ song }: { song: Pick<Song, 'id' | 'style'> }) {
  const [a, b, c] = SLEEVES[song.style] ?? ['#12231f', '#ffb930', '#e5402b'];
  let h = 5381;
  for (const ch of song.id) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  const r = (n: number, m: number) => ((h >>> (n * 3)) ^ (h >>> 7)) % m;
  const kind = h % 5;
  return (
    <svg viewBox="0 0 100 100" className="sleeve" aria-hidden="true">
      <rect width="100" height="100" fill={a} />
      {kind === 0 && <g><circle cx={30 + r(1, 40)} cy="100" r="62" fill={b} /><circle cx={30 + r(1, 40)} cy="100" r="42" fill={a} /><circle cx={30 + r(1, 40)} cy="100" r="24" fill={c} /></g>}
      {kind === 1 && <g>{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M-5 ${22 + i * 14}q${14 + r(2, 10)} ${-10 - i * 3} 36 0t36 0 40 0`} stroke={i === r(1, 6) ? c : b} strokeWidth={2 + i} fill="none" />)}</g>}
      {kind === 2 && <g transform={`translate(${35 + r(1, 30)} ${35 + r(2, 30)})`}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M-7-110 7-110 0 0Z" fill={i % 3 ? b : c} transform={`rotate(${i * 30 + r(3, 20)})`} />)}<circle r="16" fill={a} /></g>}
      {kind === 3 && <g><path d={`M0 ${70 - r(1, 25)}L${35 + r(2, 25)} 18 100 ${76 - r(1, 25)}V100H0Z`} fill={b} /><path d={`M0 100 ${55 + r(3, 25)} ${46 + r(1, 14)} 100 82V100Z`} fill={c} /><circle cx={76 - r(2, 40)} cy="22" r="10" fill={c} /></g>}
      {kind === 4 && <g><rect x={14 + r(1, 12)} y="-5" width="22" height="110" fill={b} transform={`rotate(${8 + r(2, 24)} 50 50)`} /><rect x={52 + r(1, 12)} y="-5" width="12" height="110" fill={c} transform={`rotate(${8 + r(2, 24)} 50 50)`} /><circle cx="50" cy={36 + r(3, 28)} r="15" fill={a} stroke={c} strokeWidth="5" /></g>}
    </svg>
  );
}

// ------------------------------------------------------------- chord box

export function ChordBox({ name, big }: { name: string; big?: boolean }) {
  const s = chordShape(name);
  if (!s) return <div className="chordbox"><b>{name}</b></div>;
  const used = s.frets.filter((f) => f > 0);
  const base = Math.max(...used, 0) > 4 ? Math.min(...used) : 1;
  return (
    <div className={`chordbox${big ? ' big' : ''}`}>
      <b>{name}</b>
      <svg viewBox="0 0 100 112" role="img" aria-label={`${name}: frets ${s.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')} from the thick string`}>
        {base === 1 ? <rect x="14" y="19" width="72" height="5" fill="currentColor" /> : <text x="4" y="36" fontSize="12" fontWeight="700" fill="currentColor">{base}</text>}
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M15 ${22 + i * 21}H85`} stroke="currentColor" strokeWidth="1.500" opacity=".5" />)}
        {s.frets.map((f, i) => {
          const x = 15 + i * 14;
          return <g key={i}>
            <path d={`M${x} 22V106`} stroke="currentColor" strokeWidth="1.500" opacity=".5" />
            {f < 0 && <path d={`M${x - 3.500} 8l7 7m0-7-7 7`} stroke="currentColor" strokeWidth="2" />}
            {f === 0 && <circle cx={x} cy="11.500" r="3.800" fill="none" stroke="currentColor" strokeWidth="2" />}
            {f > 0 && <g><circle cx={x} cy={11.500 + (f - base + 1) * 21} r="8" fill={STRING_COLORS[5 - i]} /><text x={x} y={15.700 + (f - base + 1) * 21} textAnchor="middle" fontSize="11.500" fontWeight="800" fill="#12231f">{s.fingers[i] || ''}</text></g>}
          </g>;
        })}
      </svg>
    </div>
  );
}

// ------------------------------------------------------------- pop-ups

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`modal${wide ? ' wide' : ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-in">
        <header><h2>{title}</h2><button className="round" onClick={onClose} aria-label="Close"><Icon n="close" /></button></header>
        {children}
      </div>
    </dialog>
  );
}

type Toast = { id: number; text: string; icon?: string };
let push: (t: Toast) => void = () => {};
let tid = 0;
export const toast = (text: string, icon?: string) => push({ id: ++tid, text, icon });
export function Toasts() {
  const [list, set] = useState<Toast[]>([]);
  useEffect(() => { push = (t) => { set((l) => [...l.slice(-2), t]); setTimeout(() => set((l) => l.filter((x) => x.id !== t.id)), 3800); }; }, []);
  return <div className="toasts" role="status">{list.map((t) => <div key={t.id} className="toast">{t.icon && <Icon n={t.icon} />}{t.text}</div>)}</div>;
}

/** A handful of picks thrown in the air. */
export function Burst({ n = 18 }: { n?: number }) {
  return <div className="burst" aria-hidden="true">{Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, d = 90 + ((i * 47) % 90);
    return <i key={i} style={{ '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d - 60}px`, '--r': `${(i * 97) % 540}deg`, color: STRING_COLORS[i % 6], animationDelay: `${(i % 5) * 25}ms` } as CSSProperties}><Icon n="pick" size={18 + (i % 3) * 5} /></i>;
  })}</div>;
}
