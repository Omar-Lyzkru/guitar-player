/** For songs worked out from a recording: put the beat or a chord right, or write out every note. */
import { useEffect, useRef, useState } from 'react';
import { NAMES } from '../lib/music.ts';
import type { Song } from '../lib/songs.ts';
import type { Fix } from '../lib/transcribe.ts';
import { Modal } from './bits.tsx';

const CHORDS = NAMES.flatMap((n) => [n, `${n}m`]);
const BEAT: [Fix, string, string][] = [
  ['later', 'Half a beat off', 'The strums land in the gaps'],
  ['twice', 'Too slow', 'The song has twice as many beats'],
  ['half', 'Too fast', 'The song has half as many beats'],
  ['bar', 'Bars start in the wrong place', 'Moves every bar one beat later'],
];

export function FixTab({ song, bar, done, close }: { song: Song; /** The bar you're at, from 0 */ bar: number; done: (s: Song) => Promise<void>; close: () => void }) {
  const h = song.heard!, [work, setWork] = useState<{ label: string; progress: number } | null>(null), [err, setErr] = useState(''), alive = useRef(true), busy = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [at, setAt] = useState(bar), bars = Math.ceil(h.chords.length / h.meter), here = h.chords.slice(at * h.meter, (at + 1) * h.meter), chord = here.find(Boolean) ?? '';
  const run = async (label: string, f: (m: typeof import('../lib/transcribe.ts')) => Promise<Song> | Song) => {
    if (busy.current) return;
    busy.current = true; setErr(''); setWork({ label, progress: 0 });
    try { const s = await f(await import('../lib/transcribe.ts')); if (alive.current) await done(s); } catch (e) { if (alive.current) setErr((e as Error).message); }
    busy.current = false;
    if (alive.current) setWork(null);
  };
  return (
    <Modal title="Fix this tab" onClose={close}>
      {work ? <div className="work" role="status"><p>{work.label}</p><div className="bar"><i style={{ width: `${work.progress * 100}%` }} /></div></div> : <div className="fix-tab">
        <h3>The beat is</h3>
        <div className="choose">{BEAT.map(([id, name, what]) => <button key={id} onClick={() => void run('Moving the beat', (m) => m.retime(song, id))}><b>{name}</b><span>{what}</span></button>)}</div>
        <button className="link" onClick={() => void run('Counting again', (m) => m.retime(song, 'meter'))}>It counts in {h.meter === 4 ? 'three, like a waltz' : 'four'}</button>
        <h3>A chord is wrong</h3>
        <div className="row end"><label className="field short">Bar<input id="fix-bar" type="number" min="1" max={bars} value={at + 1} onChange={(e) => setAt(Math.max(0, Math.min(bars - 1, (+e.target.value || 1) - 1)))} /></label>
          <label className="field short">Chord<select id="fix-chord" value={chord} onChange={(e) => { const name = e.target.value; void run('Changing the chord', (m) => m.rechord(song, at, name)); }}>{!chord && <option value="">None</option>}{CHORDS.map((c) => <option key={c}>{c}</option>)}</select></label></div>
        {!h.notes && <><h3>It’s one guitar on its own</h3>
          <p>The app can write out every note it hears, not just the chords. That takes a few minutes, and doesn’t work well with a whole band.</p>
          <button className="btn ghost" onClick={() => void run('Listening for every note', (m) => m.withNotes(song, (p) => { if (alive.current) setWork({ label: 'Listening for every note', progress: p }); }))}>Write every note</button></>}
      </div>}
      {err && <p className="err" role="alert">{err}</p>}
    </Modal>
  );
}
