/** Anyone in the band: you, the cats, or a picture you brought. Each is a real picture, cut out and given a sticker edge. */
import type { CSSProperties } from 'react';
import { FIGURES } from '../lib/game.ts';
import { getProgress, useProgress, type Progress } from '../lib/store.ts';
import { Venue } from './Highway.tsx';
import { usePic, useScene } from './View3D.tsx';

export const nameOf = (p: Progress, id: string) => p.crew.find((c) => c.id === id)?.name ?? (id === 'you' ? p.look.you.name || 'You' : FIGURES.find((f) => f.id === id)?.name ?? '');
export const owns = (p: Progress, id: string) => id === 'you' || p.figures.includes(id) || p.crew.some((c) => c.id === id);
export const BAND_SIZE = 5;
/** Who is on the home stage, front first. */
export function band(p: Progress = getProgress()) {
  const pick = p.lineup.filter((x) => owns(p, x) && x !== p.active);
  return [p.active, ...(p.lineup.length ? pick : ['you', ...p.crew.map((c) => c.id), ...p.figures].filter((x, i, a) => x !== p.active && a.indexOf(x) === i))].slice(0, BAND_SIZE);
}

/** Pictures that are only a head would tower over everyone else at full size. */
const HEADS: Record<string, number> = { mochi: 0.74, nova: 0.8, baron: 0.86, frost: 0.86, lol: 0.86, tiger: 0.86 };

export function Figure({ id, locked, title, playing, beat = 0.6 }: { id: string; locked?: boolean; title?: string; playing?: boolean; beat?: number }) {
  const p = useProgress(), y = p.look.you, mate = p.crew.find((c) => c.id === id), me = id === 'you';
  const mine = usePic(mate?.pic ?? (me && y.cat === 'mine' ? y.pic : ''));
  const src = mate ? mine : (me && y.cat === 'mine' && mine) || `./cats/${me ? (y.cat === 'mine' ? 'mochi' : y.cat) : id}.webp`;
  const pic = me ? y.cat : id, head = HEADS[pic] ?? 1;
  const shape: { size?: number; flip?: boolean } = mate ?? (me ? y : {}), css = { '--beat': `${beat}s`, '--edge': y.edge, '--edge-c': y.edgeColor, '--size': ((shape.size ?? 100) / 100) * (mate ? 1 : head), '--lean': `${me ? y.tilt : 0}deg`, '--way': shape.flip ? -1 : 1 } as CSSProperties;
  return <span className={`cutout fx-${y.effect} dance-${y.dance}${playing ? ' playing' : ''}${locked ? ' locked' : ''}`} style={css}><span>{src && <img src={src} alt={title ?? ''} draggable={false} />}</span></span>;
}

export function BandStage({ ids }: { ids: string[] }) {
  const l = useProgress().look, scene = useScene();
  return <div className="band-stage"><Venue look={{ ...l, stage: { ...l.stage, dim: Math.min(l.stage.dim, 34), blur: Math.min(l.stage.blur, 1) } }} scene={scene} beat={0.6} on /><div className="boards" aria-hidden="true" />
    <div className="band">{ids.map((id, i) => <div key={id} className={`member m${i}`} style={{ '--lag': `${i * -0.17}s` } as CSSProperties}><Figure id={id} playing title={nameOf(getProgress(), id)} /></div>)}</div></div>;
}
