/** Anyone in the band: you, the cast, or a picture you brought. */
import type { CSSProperties } from 'react';
import { FIGURES } from '../lib/game.ts';
import type { Look } from '../lib/look.ts';
import { getProgress, useProgress, type Progress } from '../lib/store.ts';
import { CAST, Chibi, GuitarPicture, type ChibiSpec } from './Chibi.tsx';
import { Venue } from './Highway.tsx';
import { usePic, useScene } from './View3D.tsx';

const specOf = (id: string, l: Look, mine: boolean): ChibiSpec => (id === 'you' ? { ...l.you, axe: l.guitar } : { ...(CAST[id] ?? CAST.patch), ...(mine ? { axe: l.guitar } : {}) });
export const nameOf = (p: Progress, id: string) => p.crew.find((c) => c.id === id)?.name ?? (id === 'you' ? p.look.you.name || 'You' : FIGURES.find((f) => f.id === id)?.name ?? '');
export const owns = (p: Progress, id: string) => id === 'you' || p.figures.includes(id) || p.crew.some((c) => c.id === id);
export const BAND_SIZE = 5;
/** Who is on the home stage, front first. */
export function band(p: Progress = getProgress()) {
  const pick = p.lineup.filter((x) => owns(p, x) && x !== p.active);
  return [p.active, ...(p.lineup.length ? pick : ['you', ...p.crew.map((c) => c.id), ...p.figures].filter((x, i, a) => x !== p.active && a.indexOf(x) === i))].slice(0, BAND_SIZE);
}

export function Figure({ id, locked, title, playing, beat = 0.6 }: { id: string; locked?: boolean; title?: string; playing?: boolean; beat?: number }) {
  const p = useProgress(), l = p.look, mate = p.crew.find((c) => c.id === id), pic = usePic(mate?.pic ?? ''), photo = usePic(l.guitar.finish === 'photo' ? l.guitar.pic : '');
  if (mate) return <span className={`chibi mate${playing ? ' playing' : ''}`} style={{ '--beat': `${beat}s` } as CSSProperties}>{pic && <img src={pic} alt={title ?? ''} draggable={false} />}{mate.axe && <GuitarPicture spec={l.guitar} photo={photo} />}</span>;
  return <Chibi spec={specOf(id, l, l.you.myGuitar && id === p.active)} title={title} playing={playing} beat={beat} locked={locked} photo={photo} />;
}

export function BandStage({ ids }: { ids: string[] }) {
  const l = useProgress().look, scene = useScene();
  return <div className="band-stage"><Venue look={{ ...l, stage: { ...l.stage, dim: Math.min(l.stage.dim, 34), blur: Math.min(l.stage.blur, 1) } }} scene={scene} beat={0.6} on /><div className="boards" aria-hidden="true" />
    <div className="band">{ids.map((id, i) => <div key={id} className={`member m${i}`} style={{ '--lag': `${i * -0.17}s` } as CSSProperties}><Figure id={id} playing title={nameOf(getProgress(), id)} /></div>)}</div></div>;
}
