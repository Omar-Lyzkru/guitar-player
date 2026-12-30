/** Plays a recording of you, and swaps to an older one at the same spot in the song. */
import { useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio.ts';
import { secAt, songAt, type Take } from '../lib/takes.ts';
import { today } from '../lib/store.ts';
import { Icon } from './bits.tsx';

const sound = new Map<string, Promise<{ buf: AudioBuffer; gain: number }>>();
/** Opens a recording and evens out how loud it is, so an old quiet one can be held against a new loud one. */
function open(t: Take) {
  let s = sound.get(t.id);
  if (!s) {
    s = t.blob.arrayBuffer().then((b) => audio().decodeAudioData(b)).then((buf) => {
      const d = buf.getChannelData(0), n = 4800, loud: number[] = [];
      for (let i = 0; i + n < d.length; i += n) { let e = 0; for (let k = i; k < i + n; k += 4) e += d[k] * d[k]; loud.push(Math.sqrt(e / (n / 4))); }
      loud.sort((a, b) => a - b);
      return { buf, gain: Math.min(24, 0.12 / Math.max(0.002, loud[Math.floor(loud.length * 0.9)] ?? 0.1)) };
    });
    // Only the last few stay open. A long one takes a lot of memory.
    if (sound.size >= 3) sound.delete(sound.keys().next().value!);
    sound.set(t.id, s);
    s.catch(() => sound.delete(t.id));
  }
  return s;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const dayOf = (at: number) => (today(new Date(at)) === today() ? `Today ${new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(new Date(at).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }));

export function Listen({ now, then }: { now: Take; then?: Take }) {
  const [old, setOld] = useState(false), [on, setOn] = useState(false), [pos, setPos] = useState(0), [msg, setMsg] = useState('');
  const cur = old && then ? then : now;
  const at = useRef<{ src: AudioBufferSourceNode; from: number; t0: number } | null>(null), turn = useRef(0);
  const halt = () => { turn.current++; const a = at.current; at.current = null; if (a) { a.src.onended = null; a.src.stop(); a.src.disconnect(); } setOn(false); };
  const spot = () => (at.current ? at.current.from + audio().currentTime - at.current.t0 : pos);
  const start = async (t: Take, sec: number) => {
    halt();
    const mine = turn.current;
    setMsg(''); setPos(sec); setOn(true);
    try {
      const { buf, gain } = await open(t);
      if (mine !== turn.current) return;
      const c = audio(), src = c.createBufferSource(), g = c.createGain(), squash = c.createDynamicsCompressor(), from = Math.min(sec, Math.max(0, buf.duration - 0.05));
      src.buffer = buf; g.gain.value = gain;
      src.connect(g).connect(squash).connect(c.destination);
      src.onended = () => { at.current = null; setOn(false); setPos(0); };
      src.start(0, from);
      at.current = { src, from, t0: c.currentTime };
    } catch { if (mine === turn.current) { setOn(false); setMsg('That recording couldn’t be opened.'); } }
  };
  useEffect(() => halt, []);
  useEffect(() => { halt(); setPos(0); setOld(false); }, [now.id, then?.id]);
  useEffect(() => { if (!on) return; const t = setInterval(() => { if (at.current) setPos(Math.min(cur.seconds, spot())); }, 100); return () => clearInterval(t); }, [on, cur.id]);
  const swap = (o: boolean) => {
    if (o === old || !then) return;
    const a = o ? now : then, b = o ? then : now, sec = Math.min(Math.max(0, b.seconds - 0.2), secAt(b, songAt(a, spot())));
    setOld(o);
    if (on) void start(b, sec); else setPos(sec);
  };
  const tag = (t: Take) => dayOf(t.at) + (t.acc === null ? '' : `, ${Math.round(t.acc * 100)}%`);
  return (
    <div className="listen">
      {then && <div className="seg wide" role="group" aria-label="Which take"><button aria-pressed={old} onClick={() => swap(true)}>{tag(then)}</button><button aria-pressed={!old} onClick={() => swap(false)}>{tag(now)}</button></div>}
      <div className="listen-bar">
        <button className="round" onClick={() => (on ? (setPos(spot()), halt()) : void start(cur, pos))} aria-label={on ? 'Pause' : 'Play the recording'}><Icon n={on ? 'pause' : 'play'} /></button>
        <input type="range" aria-label="Place in the recording" min="0" max={cur.seconds} step="0.1" value={Math.min(pos, cur.seconds)} onChange={(e) => { const s = +e.target.value; if (on) void start(cur, s); else setPos(s); }} style={{ '--v': `${(Math.min(pos, cur.seconds) / cur.seconds) * 100}%` } as React.CSSProperties} />
        <span className="time">{clock(pos)} / {clock(cur.seconds)}</span>
      </div>
      {then && <p className="small">Swap while it plays. It carries on from the same place in the song.</p>}
      {msg && <p className="err" role="alert">{msg}</p>}
    </div>
  );
}
