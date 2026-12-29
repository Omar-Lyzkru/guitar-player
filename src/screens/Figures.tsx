import { useEffect, useState } from 'react';
import { Figure } from '../components/Figure.tsx';
import { Burst, Icon } from '../components/bits.tsx';
import { sfx } from '../lib/audio.ts';
import { buyFigure, FIGURES } from '../lib/game.ts';
import { setProgress, useProgress } from '../lib/store.ts';

export function Figures({ onFigures }: { onFigures: (ids: string[]) => void }) {
  const p = useProgress();
  return (
    <main className="page">
      <div className="head"><h1>The band</h1><p>{p.figures.length} of {FIGURES.length} collected. Pick one to stand beside you on stage.</p></div>
      <ul className="shelf">{FIGURES.map((f) => {
        const own = p.figures.includes(f.id), have = Math.min(f.have(p), f.goal), on = p.active === f.id;
        return <li key={f.id} className={`${own ? 'own' : ''}${on ? ' on' : ''}`}>
          <Figure id={f.id} locked={!own} playing={on} bob={0.6} title={own ? f.name : `${f.name}, not unlocked yet`} />
          <div className="tag"><h3>{f.name}</h3><p>{own ? f.bio : f.how}</p>
            {own ? <button className="btn small" disabled={on} onClick={() => { setProgress({ active: f.id }); sfx.tab(3); }}>{on ? 'On stage' : 'Put on stage'}</button>
              : f.price ? <button className="btn small" disabled={p.picks < f.price} onClick={() => { if (buyFigure(f.id)) onFigures([f.id]); }}><Icon n="pick" size={15} />{p.picks < f.price ? `${p.picks} of ${f.price}` : `Trade ${f.price}`}</button>
                : <div className="need"><div className="bar"><i style={{ width: `${(have / f.goal) * 100}%` }} /></div><span>{have}/{f.goal}</span></div>}
          </div></li>;
      })}</ul>
    </main>
  );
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
        <div className="case-fig">{open && <Figure id={id} playing bob={0.55} title={f.name} />}</div>
        {!open && <button className="case" onClick={next} autoFocus aria-label="Open the case"><svg viewBox="0 0 240 200"><rect x="10" y="40" width="220" height="150" rx="12" fill="#1c2b28" /><rect x="10" y="40" width="220" height="52" rx="12" fill="#2d4540" /><path d="M10 88h220v10H10Z" fill="#c9d1d6" /><path d="M10 40h26v26H10ZM204 40h26v26h-26ZM10 164h26v26H10Zm194 0h26v26h-26Z" fill="#c9d1d6" /><path d="M88 40V22q0-10 10-10h44q10 0 10 10v18" stroke="#12231f" strokeWidth="10" fill="none" /><rect x="62" y="80" width="22" height="30" rx="4" fill="#ffb930" /><rect x="156" y="80" width="22" height="30" rx="4" fill="#ffb930" /><path d="M120 178c-14-2-32-30-30-42 2-9 16-12 30-12s28 3 30 12c2 12-16 40-30 42Z" fill="#e5402b" /></svg></button>}
        <h2>{open ? f.name : 'Something arrived at the stage door'}</h2><p>{open ? f.bio : 'Open it'}</p>
        {open && <div className="row"><button className="btn big" onClick={() => { setProgress({ active: id }); done(); }}>Put on stage</button><button className="btn ghost light" onClick={done}>{more ? 'Next one' : 'Later'}</button></div>}
      </div>
    </div>
  );
}
