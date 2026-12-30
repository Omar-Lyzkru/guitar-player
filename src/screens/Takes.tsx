/** My recordings: listen back, and hold today's take against an old one. */
import { useState } from 'react';
import { Icon, toast } from '../components/bits.tsx';
import { dayOf, Listen } from '../components/Listen.tsx';
import { WAYS } from '../lib/easy.ts';
import { fileName, removeTake, sizeOf, useTakes, type Take } from '../lib/takes.ts';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mb = (n: number) => (n < 1e6 ? 'less than 1 MB' : `${Math.round(n / 1e6)} MB`);
const about = (t: Take) => [t.way < 3 ? WAYS[t.way] : '', t.acc === null ? '' : `${pct(t.acc)} right`, t.speed < 0.995 || t.speed > 1.005 ? `${pct(t.speed)} speed` : '', `${Math.floor(t.seconds / 60)}:${String(Math.floor(t.seconds % 60)).padStart(2, '0')}`].filter(Boolean).join(', ');
export function saveFile(b: Blob, name: string) { const url = URL.createObjectURL(b); Object.assign(document.createElement('a'), { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }

export function Takes({ song, go }: { song?: string; go: (to: string) => void }) {
  const { takes } = useTakes(), ids = [...new Set([...takes].reverse().map((t) => t.song))], id = song && ids.includes(song) ? song : ids[0];
  const mine = takes.filter((t) => t.song === id);
  return (
    <section className="takes">
      <h1>My recordings</h1>
      {!mine.length ? <><p>Open a song, press <b>Record</b>, and play it through. Every take is kept here, so in a month you can hear how far you’ve come.</p><button className="btn" onClick={() => go('songs')}>Pick a song</button></> : <>
        {ids.length > 1 && <label className="field-inline pick-one">Song<select value={id} onChange={(e) => go(`training/takes/${encodeURIComponent(e.target.value)}`)}>{ids.map((x) => <option key={x} value={x}>{takes.findLast((t) => t.song === x)!.title}</option>)}</select></label>}
        <Song key={id} takes={mine} /></>}
      {takes.length > 0 && <p className="small">Recordings stay in this browser and take up {mb(sizeOf(takes))}. They aren’t in the backup file and don’t go to your other computer, so save the ones you care about.</p>}
    </section>
  );
}

function Song({ takes }: { takes: Take[] }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [sure, setSure] = useState('');
  const now = takes.find((t) => t.id === b) ?? takes.at(-1)!, then = takes.find((t) => t.id === a && t.id !== now.id) ?? takes.find((t) => t.id !== now.id);
  const opt = (skip?: string) => [...takes].reverse().filter((t) => t.id !== skip).map((t) => <option key={t.id} value={t.id}>{dayOf(t.at)}, {about(t)}</option>);
  return <>
    <div className="plate">
      <h2>{takes[0].title}</h2>
      {then && <div className="row pair"><label className="field">Then<select value={then.id} onChange={(e) => setA(e.target.value)}>{opt(now.id)}</select></label><label className="field">Now<select value={now.id} onChange={(e) => setB(e.target.value)}>{opt()}</select></label></div>}
      <Listen now={now} then={then} />
    </div>
    <ul className="take-list">{[...takes].reverse().map((t) => <li key={t.id}>
      <div><b>{dayOf(t.at)}</b><span>{about(t)}</span></div>
      <button className="btn small ghost" onClick={() => saveFile(t.blob, fileName(t))}><Icon n="save" size={18} />Save</button>
      {sure === t.id ? <button className="btn small" onClick={() => { void removeTake(t.id).then(() => toast('Recording deleted.')); setSure(''); }}>Delete for good</button> : <button className="round" aria-label={`Delete the take from ${dayOf(t.at)}`} onClick={() => setSure(t.id)}><Icon n="trash" /></button>}
    </li>)}</ul>
  </>;
}
