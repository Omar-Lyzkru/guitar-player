/** Two small charts, one color each. Hover or tab through the points for details; the table under them holds the same numbers. */
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type Dot = { x: string; y: number; /** Drawn hollow */ soft?: boolean; tip: string };
function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(600);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width))); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}
const H = 190, L = 40, R = 14, T = 22, B = 28;
const Tip = ({ at, w, children }: { at: [number, number]; w: number; children: ReactNode }) => <span className="tip" style={{ left: Math.max(70, Math.min(w - 70, at[0])), top: at[1] }}>{children}</span>;
const Grid = ({ ticks, Y, w, unit }: { ticks: number[]; Y: (v: number) => number; w: number; unit: string }) => <>{ticks.map((t) => <g key={t}><path d={`M${L} ${Math.round(Y(t)) + 0.5}H${w - R}`} className="grid" /><text x={L - 8} y={Y(t) + 4} textAnchor="end">{t}{unit}</text></g>)}</>;
/** Round numbers from zero to a little above the top. */
export function ticksFor(max: number): number[] {
  const step = [1, 2, 5, 10, 15, 20, 30, 60, 100, 120, 200, 300, 500, 600, 1000].find((s) => max / s <= 4) ?? Math.ceil(max / 4 / 1000) * 1000;
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

export function Bars({ data, label, unit = '' }: { data: Dot[]; label: string; unit?: string }) {
  const [ref, w] = useWidth(), [on, setOn] = useState(-1), ticks = ticksFor(Math.max(...data.map((d) => d.y), 1)), top = ticks.at(-1)!;
  const slot = (w - L - R) / data.length, bw = Math.min(24, slot - 4), Y = (v: number) => T + (1 - v / top) * (H - T - B), X = (i: number) => L + slot * (i + 0.5), last = data.length - 1;
  return (
    <div className="chart" ref={ref}>
      <svg width={w} height={H} role="group" aria-label={label}>
        <Grid ticks={ticks} Y={Y} w={w} unit={unit} />
        {data.map((d, i) => { const h = Y(0) - Y(d.y), r = Math.min(4, h); return (
          <g key={i} tabIndex={0} role="img" aria-label={d.tip} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(-1)} onFocus={() => setOn(i)} onBlur={() => setOn(-1)} className={on === i ? 'on' : ''}>
            <rect x={X(i) - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent" />
            {h > 0.5 && <path className="mark" d={`M${X(i) - bw / 2} ${Y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} />}
            {(i === last || d.y === Math.max(...data.map((q) => q.y))) && d.y > 0 && on !== i && <text className="val" x={X(i)} y={Y(d.y) - 6} textAnchor="middle">{Math.round(d.y)}</text>}
            {(slot > 52 || (last - i) % 2 === 0) && <text x={X(i)} y={H - 8} textAnchor="middle">{d.x}</text>}
          </g>); })}
      </svg>
      {on >= 0 && <Tip at={[X(on), Y(data[on].y) - 8]} w={w}>{data[on].tip}</Tip>}
    </div>
  );
}

export function Line({ data, label, unit = '', max }: { data: Dot[]; label: string; unit?: string; /** Fixed top, such as 100 for percent */ max?: number }) {
  const [ref, w] = useWidth(), [on, setOn] = useState(-1), ticks = max ? [0, max / 2, max] : ticksFor(Math.max(...data.map((d) => d.y), 1)), top = ticks.at(-1)!;
  const n = data.length, Y = (v: number) => T + (1 - v / top) * (H - T - B), X = (i: number) => (n === 1 ? (L + w - R) / 2 : L + 12 + (i * (w - L - R - 24)) / (n - 1));
  const near = (e: React.PointerEvent) => { const x = e.clientX - ref.current!.getBoundingClientRect().left; setOn(data.reduce((b, _, i) => (Math.abs(X(i) - x) < Math.abs(X(b) - x) ? i : b), 0)); };
  return (
    <div className="chart" ref={ref}>
      <svg width={w} height={H} role="group" aria-label={label} onPointerMove={near} onPointerLeave={() => setOn(-1)}>
        <Grid ticks={ticks} Y={Y} w={w} unit={unit} />
        {on >= 0 && <path className="grid hair" d={`M${X(on)} ${T}V${H - B}`} />}
        <path className="line" d={data.map((d, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(d.y)}`).join('')} />
        {data.map((d, i) => <circle key={i} className={`dot-mark${d.soft ? ' soft' : ''}`} cx={X(i)} cy={Y(d.y)} r={on === i ? 6 : 4.5} tabIndex={0} role="img" aria-label={d.tip} onFocus={() => setOn(i)} onBlur={() => setOn(-1)} />)}
        {on < 0 && n > 0 && <text className="val" x={Math.min(w - R - 14, X(n - 1))} y={Y(data[n - 1].y) - 11} textAnchor="middle">{Math.round(data[n - 1].y)}{unit}</text>}
        <text x={n === 1 ? X(0) : L} y={H - 8} textAnchor={n === 1 ? 'middle' : 'start'}>{data[0]?.x}</text>{n > 1 && data[0].x !== data[n - 1].x && <text x={w - R} y={H - 8} textAnchor="end">{data[n - 1].x}</text>}
      </svg>
      {on >= 0 && <Tip at={[X(on), Y(data[on].y) - 12]} w={w}>{data[on].tip}</Tip>}
    </div>
  );
}
export const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => <details className="as-table"><summary>Show as a table</summary><table><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></details>;
