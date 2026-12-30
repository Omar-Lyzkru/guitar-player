import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { band, BAND_SIZE, Figure, nameOf, owns } from '../components/Figure.tsx';
import { Burst, Icon, toast } from '../components/bits.tsx';
import { usePic } from '../components/View3D.tsx';
import { sfx } from '../lib/audio.ts';
import { CATS, LICENSE, SLEEVES, type Credit } from '../lib/cats.ts';
import { buyFigure, FIGURES } from '../lib/game.ts';
import { picURL, savePerson, savePic } from '../lib/library.ts';
import { getProgress, mark, setPart, setProgress, useProgress, type Mate } from '../lib/store.ts';

/** A pack is one file with several characters in it, already cut out, and maybe a backdrop. Opening it puts them on stage. */
type Packed = { id: string; name: string; type: string; data: string };
async function openPack(f: File): Promise<string> {
  let d: { app?: string; crew?: Packed[]; scene?: Packed } | null;
  try { d = JSON.parse(await f.text()); } catch { d = null; }
  if (d?.app !== 'guitar-player-pack' || !Array.isArray(d.crew)) throw new Error('That isn’t a character pack.');
  const blob = (x: Packed) => { if (!/^image\/(webp|png|jpeg)$/.test(x.type)) throw new Error('That pack has a picture this app can’t open.'); return new Blob([Uint8Array.from(atob(x.data), (c) => c.charCodeAt(0))], { type: x.type }); };
  const ids: string[] = [];
  for (const c of d.crew.slice(0, 40)) {
    const id = `mate-pack-${String(c.id).replace(/[^\w-]/g, '').slice(0, 30)}`;
    ids.push(id);
    if (getProgress().crew.some((x) => x.id === id)) continue;
    const pic = await savePerson(blob(c), false);
    setProgress((p) => ({ crew: [...p.crew, { id, name: String(c.name).slice(0, 24), pic, raw: pic, cut: false }] }));
  }
  if (d.scene) { setPart('stage', 'pic', await savePic(blob(d.scene))); setPart('stage', 'scene', 'mine'); }
  if (ids.length) setProgress((p) => ({ active: ids[0], lineup: [...ids.slice(1), 'you', ...p.figures].filter((x, i, a) => a.indexOf(x) === i).slice(0, BAND_SIZE - 1) }));
  return ids[0] ?? '';
}
export const isPack = (f: File) => /\.guitarpack$/i.test(f.name);

/** Turns pictures into band members. The first becomes the one you're looking at. */
export async function addPeople(files: Blob[]): Promise<string> {
  let first = '';
  for (const f of files) if (f instanceof File && isPack(f)) first ||= await openPack(f);
  for (const f of files.filter((x) => x.type.startsWith('image/'))) {
    const raw = await savePerson(f, false), pic = await savePerson(f, true), id = `mate-${raw.slice(4)}`;
    const name = f instanceof File && !/^(image|download|unnamed|clipboard)/i.test(f.name) ? f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').slice(0, 24) : `Guest ${getProgress().crew.length + 1}`;
    setProgress((p) => ({ crew: [...p.crew, { id, name, pic, raw, cut: true }] }));
    first ||= id;
  }
  if (!first) throw new Error('No picture there. Copy the picture itself, not its link.');
  return first;
}

export function Figures({ onFigures, shop, dropped }: { onFigures: (ids: string[]) => void; shop: (tab: 'you') => void; dropped?: string }) {
  const p = useProgress();
  const [look, setLook] = useState(dropped || p.active), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const f = FIGURES.find((x) => x.id === look), mate = p.crew.find((c) => c.id === look), own = owns(p, look), on = p.active === look, stage = band(p), by = CATS[look === 'you' ? p.look.you.cat : look];
  const pick = useRef<HTMLInputElement>(null);
  const add = useCallback(async (files: Blob[]) => { setErr(''); setBusy(true); try { setLook(await addPeople(files)); sfx.coin(); } catch (e) { setErr((e as Error).message); } setBusy(false); }, []);
  useEffect(() => { if (dropped) setLook(dropped); }, [dropped]);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { if ((e.target as HTMLElement).closest?.('input, textarea, dialog')) return; e.preventDefault(); void add([...(e.clipboardData?.files ?? [])]); };
    addEventListener('paste', paste); return () => removeEventListener('paste', paste);
  }, [add]);
  const front = () => { setProgress({ active: look }); sfx.tab(3); };
  const join = () => { const rest = stage.filter((x) => x !== p.active); if (!rest.includes(look) && rest.length >= BAND_SIZE - 1) { toast(`The stage holds ${BAND_SIZE}. Take someone off first.`); return; } setProgress({ lineup: rest.includes(look) ? (rest.length > 1 ? rest.filter((x) => x !== look) : ['none']) : [...rest, look] }); sfx.tab(2); };
  return (
    <main className="page">
      <div className="head"><h1>The band</h1><p>{p.figures.length} of {FIGURES.length} collected{p.crew.length > 0 && `, ${p.crew.length} of your own`}</p></div>
      <div className="band-room">
        <section className="case-view">
          <div className="case-stage"><Figure key={look} id={look} locked={!own} playing={own} title={own ? nameOf(p, look) : `${nameOf(p, look)}, not unlocked yet`} /></div>
          {mate ? <MateTools key={mate.id} mate={mate} gone={() => setLook('you')} /> : <><h2>{nameOf(p, look)}</h2><p>{f ? (own ? f.bio : f.how) : 'That’s you. Change anything you like.'}</p>{own && by && <p className="small">Photo: <Photo c={by} /></p>}</>}
          <div className="row">
            {own && <button className="btn" disabled={on} onClick={front}>{on ? 'Out front' : 'Put out front'}</button>}
            {own && !on && <button className="btn ghost" onClick={join}>{stage.includes(look) ? 'Take off stage' : 'Add to the stage'}</button>}
            {look === 'you' && <button className="btn ghost" onClick={() => shop('you')}><Icon n="brush" />Change my character</button>}
            {!own && f?.price && <button className="btn" disabled={p.picks < f.price} onClick={() => { if (buyFigure(f.id)) onFigures([f.id]); }}><Icon n="pick" size={15} />{p.picks < f.price ? `${p.picks} of ${f.price} picks` : `Trade ${f.price} picks`}</button>}
          </div>
        </section>
        <div>
          <button className="bring" onClick={() => pick.current?.click()} disabled={busy}><Icon n="plus" size={30} /><span><b>{busy ? 'Cutting out the background…' : 'Bring your own character'}</b>Copy a picture anywhere, come back here and press Ctrl+V. Or drop files in, or click to choose. Plain backgrounds are cut out for you.</span></button>
          <input ref={pick} id="mate-files" type="file" accept="image/*,.guitarpack" multiple className="sr" tabIndex={-1} aria-label="Choose pictures" onChange={(e) => { const x = [...(e.target.files ?? [])]; e.target.value = ''; if (x.length) void add(x); }} />
          {err && <p className="err" role="alert">{err}</p>}
          <ul className="shelf">{['you', ...p.crew.map((c) => c.id), ...FIGURES.map((x) => x.id)].map((id) => {
            const g = FIGURES.find((x) => x.id === id), has = owns(p, id), have = g ? Math.min(g.have(p), g.goal) : 0;
            return <li key={id}><button className={p.active === id ? 'on' : ''} aria-pressed={look === id} onClick={() => setLook(id)}>
              <Figure id={id} locked={!has} />
              <b>{nameOf(p, id)}</b>{has ? <span>{p.active === id ? 'Out front' : stage.includes(id) ? 'On stage' : g ? 'Collected' : 'Always here'}</span> : <span className="need"><span className="bar"><i style={{ width: `${(have / g!.goal) * 100}%` }} /></span>{have}/{g!.goal}</span>}
            </button></li>;
          })}</ul>
          <details className="credits"><summary>Who took these photos</summary><p>Every cat here is a real one. The photos are shared under <a href={LICENSE} target="_blank" rel="noreferrer">CC BY 2.0</a>. Backgrounds were removed for the band, and photos were cropped for the record sleeves.</p><ul>{[...Object.values(CATS), ...SLEEVES].map((c) => <li key={c.url}><Photo c={c} /></li>)}</ul></details>
        </div>
      </div>
    </main>
  );
}

const Photo = ({ c }: { c: Credit }) => <><a href={c.url} target="_blank" rel="noreferrer">{c.title}</a> by {c.by}</>;

function MateTools({ mate, gone }: { mate: Mate; gone: () => void }) {
  const [sure, setSure] = useState(false), raw = usePic(mate.raw);
  const change = (m: Partial<Mate>) => setProgress((p) => ({ crew: p.crew.map((c) => (c.id === mate.id ? { ...c, ...m } : c)) }));
  const recut = async (cut: boolean) => { if (!cut) { change({ cut, pic: mate.raw }); return; } const b = await (await fetch(raw || (await picURL(mate.raw)))).blob(); change({ cut, pic: await savePerson(b, true) }); };
  return <>
    <label className="field">Name<input id="mate-name" value={mate.name} maxLength={24} onChange={(e) => change({ name: e.target.value })} /></label>
    <label className="switcher"><span>Cut out the background</span><input id="mate-cut" type="checkbox" role="switch" checked={mate.cut} onChange={(e) => void recut(e.target.checked)} /></label>
    <label className="switcher"><span>Face the other way</span><input id="mate-flip" type="checkbox" role="switch" checked={!!mate.flip} onChange={(e) => change({ flip: e.target.checked })} /></label>
    <label className="field">Size<input id="mate-size" type="range" min={60} max={130} step={5} value={mate.size ?? 100} onChange={(e) => change({ size: +e.target.value })} style={{ '--v': `${(((mate.size ?? 100) - 60) / 70) * 100}%` } as CSSProperties} /></label>
    <button className="link" onClick={() => { if (!sure) { setSure(true); return; } setProgress((p) => ({ ...mark(`mate:${mate.id}`, false), crew: p.crew.filter((c) => c.id !== mate.id), lineup: p.lineup.filter((x) => x !== mate.id), active: p.active === mate.id ? 'you' : p.active })); gone(); }}><Icon n="trash" size={18} />{sure ? 'Press again to remove' : 'Remove'}</button>
  </>;
}

/** Somebody new is at the stage door, still in the dark. Let them in. */
export function Unbox({ id, more, done }: { id: string; more: number; done: () => void }) {
  const [open, setOpen] = useState(false);
  const f = FIGURES.find((x) => x.id === id)!;
  const next = () => { if (!open) { setOpen(true); sfx.win(); setProgress((p) => ({ unseen: p.unseen.filter((x) => x !== id) })); } else done(); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (['Enter', ' ', 'Escape'].includes(e.key) && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopPropagation(); next(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); });
  return (
    <div className={`unbox${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={open ? `${f.name} joined the band` : 'Somebody new is here'}>
      <div className="unbox-in">
        {open && <Burst n={26} />}
        {open && <div className="case-fig"><Figure id={id} playing beat={0.55} title={f.name} /></div>}
        {!open && <button className="case" onClick={next} autoFocus aria-label="Let them in"><Figure id={id} locked /></button>}
        <h2>{open ? f.name : 'Who’s at the stage door?'}</h2><p>{open ? f.bio : 'Let them in'}</p>
        {open && <div className="row"><button className="btn big" onClick={() => { setProgress({ active: id }); done(); }}>Put out front</button><button className="btn ghost light" onClick={done}>{more ? 'Next one' : 'Later'}</button></div>}
      </div>
    </div>
  );
}
