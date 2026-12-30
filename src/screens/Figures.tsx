import { useCallback, useEffect, useRef, useState } from 'react';
import { band, BAND_SIZE, Figure, nameOf, owns } from '../components/Figure.tsx';
import { Burst, Icon, toast } from '../components/bits.tsx';
import { usePic } from '../components/View3D.tsx';
import { sfx } from '../lib/audio.ts';
import { buyFigure, FIGURES } from '../lib/game.ts';
import { picURL, savePerson } from '../lib/library.ts';
import { getProgress, setProgress, useProgress, type Mate } from '../lib/store.ts';

/** Turns pictures into band members. The first becomes the one you're looking at. */
export async function addPeople(files: Blob[]): Promise<string> {
  let first = '';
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
  const f = FIGURES.find((x) => x.id === look), mate = p.crew.find((c) => c.id === look), own = owns(p, look), on = p.active === look, stage = band(p);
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
          {mate ? <MateTools key={mate.id} mate={mate} gone={() => setLook('you')} /> : <><h2>{nameOf(p, look)}</h2><p>{f ? (own ? f.bio : f.how) : 'That’s you. Change anything you like.'}</p></>}
          <div className="row">
            {own && <button className="btn" disabled={on} onClick={front}>{on ? 'Out front' : 'Put out front'}</button>}
            {own && !on && <button className="btn ghost" onClick={join}>{stage.includes(look) ? 'Take off stage' : 'Add to the stage'}</button>}
            {look === 'you' && <button className="btn ghost" onClick={() => shop('you')}><Icon n="brush" />Change my figure</button>}
            {!own && f?.price && <button className="btn" disabled={p.picks < f.price} onClick={() => { if (buyFigure(f.id)) onFigures([f.id]); }}><Icon n="pick" size={15} />{p.picks < f.price ? `${p.picks} of ${f.price} picks` : `Trade ${f.price} picks`}</button>}
          </div>
        </section>
        <div>
          <button className="bring" onClick={() => pick.current?.click()} disabled={busy}><Icon n="plus" size={30} /><span><b>{busy ? 'Cutting out the background…' : 'Bring your own character'}</b>Copy a picture anywhere, come back here and press Ctrl+V. Or drop files in, or click to choose. Plain backgrounds are cut out for you.</span></button>
          <input ref={pick} id="mate-files" type="file" accept="image/*" multiple className="sr" tabIndex={-1} aria-label="Choose pictures" onChange={(e) => { const x = [...(e.target.files ?? [])]; e.target.value = ''; if (x.length) void add(x); }} />
          {err && <p className="err" role="alert">{err}</p>}
          <ul className="shelf">{['you', ...p.crew.map((c) => c.id), ...FIGURES.map((x) => x.id)].map((id) => {
            const g = FIGURES.find((x) => x.id === id), has = owns(p, id), have = g ? Math.min(g.have(p), g.goal) : 0;
            return <li key={id}><button className={p.active === id ? 'on' : ''} aria-pressed={look === id} onClick={() => setLook(id)}>
              <Figure id={id} locked={!has} />
              <b>{nameOf(p, id)}</b>{has ? <span>{p.active === id ? 'Out front' : stage.includes(id) ? 'On stage' : g ? 'Collected' : 'Always here'}</span> : <span className="need"><span className="bar"><i style={{ width: `${(have / g!.goal) * 100}%` }} /></span>{have}/{g!.goal}</span>}
            </button></li>;
          })}</ul>
        </div>
      </div>
    </main>
  );
}

function MateTools({ mate, gone }: { mate: Mate; gone: () => void }) {
  const [sure, setSure] = useState(false), raw = usePic(mate.raw);
  const change = (m: Partial<Mate>) => setProgress((p) => ({ crew: p.crew.map((c) => (c.id === mate.id ? { ...c, ...m } : c)) }));
  const recut = async (cut: boolean) => { if (!cut) { change({ cut, pic: mate.raw }); return; } const b = await (await fetch(raw || (await picURL(mate.raw)))).blob(); change({ cut, pic: await savePerson(b, true) }); };
  return <>
    <label className="field">Name<input id="mate-name" value={mate.name} maxLength={24} onChange={(e) => change({ name: e.target.value })} /></label>
    <label className="switcher"><span>Cut out the background</span><input id="mate-cut" type="checkbox" role="switch" checked={mate.cut} onChange={(e) => void recut(e.target.checked)} /></label>
    <label className="switcher"><span>Hand them my guitar</span><input id="mate-axe" type="checkbox" role="switch" checked={!!mate.axe} onChange={(e) => change({ axe: e.target.checked })} /></label>
    <button className="link" onClick={() => { if (!sure) { setSure(true); return; } setProgress((p) => ({ crew: p.crew.filter((c) => c.id !== mate.id), lineup: p.lineup.filter((x) => x !== mate.id), active: p.active === mate.id ? 'you' : p.active })); gone(); }}><Icon n="trash" size={18} />{sure ? 'Press again to remove' : 'Remove'}</button>
  </>;
}

/** A new figure arrives in a flight case. Open it. */
export function Unbox({ id, more, done }: { id: string; more: number; done: () => void }) {
  const [open, setOpen] = useState(false);
  const f = FIGURES.find((x) => x.id === id)!;
  const next = () => { if (!open) { setOpen(true); sfx.win(); setProgress((p) => ({ unseen: p.unseen.filter((x) => x !== id) })); } else done(); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (['Enter', ' ', 'Escape'].includes(e.key) && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopPropagation(); next(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); });
  return (
    <div className={`unbox${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={open ? `${f.name} joined the band` : 'A new figure arrived'}>
      <div className="unbox-in">
        {open && <Burst n={26} />}
        {open && <div className="case-fig"><Figure id={id} playing beat={0.55} title={f.name} /></div>}
        {!open && <button className="case" onClick={next} autoFocus aria-label="Open the case"><svg viewBox="0 0 260 220">
          <defs><linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4a4d" /><stop offset="1" stopColor="#141c1e" /></linearGradient><linearGradient id="cm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#a9b4b8" /><stop offset="1" stopColor="#5d696e" /></linearGradient><pattern id="cp" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7 7 0" stroke="#fff" strokeOpacity=".07" strokeWidth="1.500" /></pattern></defs>
          <ellipse cx="130" cy="208" rx="112" ry="9" opacity=".4" /><rect x="14" y="44" width="232" height="158" rx="12" fill="url(#cs)" /><rect x="14" y="44" width="232" height="158" rx="12" fill="url(#cp)" /><path d="M14 98h232v5H14Zm0 8h232v3H14Z" fill="url(#cm)" /><rect x="14" y="44" width="232" height="158" rx="12" fill="none" stroke="url(#cm)" strokeWidth="6" />
          {[[8, 38, 0], [252, 38, 90], [252, 208, 180], [8, 208, 270]].map(([x, y, r]) => <g key={r} transform={`translate(${x} ${y}) rotate(${r})`}><path d="M0 14Q0 0 14 0H42V12Q42 18 34 18 18 18 18 34 18 42 12 42H0Z" fill="url(#cm)" /><circle cx="29" cy="8" r="2.800" fill="#4a5558" /><circle cx="8" cy="29" r="2.800" fill="#4a5558" /></g>)}
          <path d="M94 44V28q0-12 12-12h48q12 0 12 12v16" stroke="#0d1213" strokeWidth="13" fill="none" /><path d="M97 40V29q0-9 9-9h48q9 0 9 9v11" stroke="#59666a" strokeWidth="3" fill="none" />
          {[66, 170].map((x) => <g key={x}><rect x={x} y="86" width="26" height="36" rx="5" fill="url(#cm)" stroke="#4a5558" /><rect x={x + 7} y="92" width="12" height="17" rx="3" fill="#ffb930" stroke="#8a5a10" /></g>)}
          <g transform="translate(130 156) rotate(-7)"><path d="M0 34C-13 32-33-1-33-14-31-24-15-28 0-28s31 4 33 14C33-1 13 32 0 34Z" fill="#e5402b" stroke="#fff" strokeWidth="4" /><path d="M-24-14c2-6 12-8 24-8" stroke="#fff" strokeOpacity=".6" strokeWidth="4" fill="none" strokeLinecap="round" /></g></svg></button>}
        <h2>{open ? f.name : 'Something arrived at the stage door'}</h2><p>{open ? f.bio : 'Open it'}</p>
        {open && <div className="row"><button className="btn big" onClick={() => { setProgress({ active: id }); done(); }}>Put out front</button><button className="btn ghost light" onClick={done}>{more ? 'Next one' : 'Later'}</button></div>}
      </div>
    </div>
  );
}
