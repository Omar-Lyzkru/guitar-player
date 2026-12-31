/** Ear training: the app plays a note or a chord, and you find it on the guitar. */
import { useEffect, useRef, useState } from 'react';
import { Neck, type NeckDot } from '../components/Neck.tsx';
import { ChordBox, Icon, toast } from '../components/bits.tsx';
import { MicError } from '../components/MicError.tsx';
import { useMic } from '../components/useMic.ts';
import { audio, sfx, soft } from '../lib/audio.ts';
import { log } from '../lib/coach.ts';
import { AnswerEar, ASKS, earOf, EARS, nudge, type EarSet } from '../lib/ear.ts';
import { bump, markPractised } from '../lib/game.ts';
import { mic } from '../lib/mic.ts';
import { chordShape, noteName, shapeNotes, TUNING, type FretNote } from '../lib/music.ts';
import { getProgress, useProgress } from '../lib/store.ts';

type Ask = { note?: FretNote; chord?: string };
const midiOf = (n: FretNote) => TUNING[n.string - 1] + n.fret;
const same = (a: Ask | null, b: Ask) => !!a && a.chord === b.chord && a.note?.string === b.note?.string && a.note?.fret === b.note?.fret;
/** Seconds the app's own sound lasts. The mic waits that long, or it would answer itself. */
const RINGS = 1.5;

type Props = { /** Lets you switch between sets */ pick?: (id: string) => void; /** A lesson: this many found by ear finishes it */ need?: number; onDone?: () => void; /** Turn the mic on right away */ auto?: boolean; onFigures: (ids: string[]) => void };
export function EarTrainer({ id, pick, ...rest }: Props & { id?: string }) {
  const s = earOf(id ?? '');
  return (
    <section className="ear">
      <h1>{pick ? 'Ear training' : s.name}</h1>
      {pick && <div className="chips">{EARS.map((x) => <button key={x.id} aria-pressed={x.id === s.id} onClick={() => pick(x.id)}>{x.name}</button>)}</div>}
      <p>{s.tip}</p>
      <Quiz key={s.id} s={s} {...rest} />
    </section>
  );
}

function Quiz({ s, need, onDone, auto, onFigures }: Omit<Props, 'pick'> & { s: EarSet }) {
  const m = useMic(auto), p = useProgress();
  const best = p.log.reduce((n, e) => (e.k === 'ear' && e.id === s.id ? Math.max(n, e.good / e.tries) : n), -1);
  const [ask, setAsk] = useState<Ask | null>(null), [n, setN] = useState(0), [good, setGood] = useState(0), [say, setSay] = useState(''), [open, setOpen] = useState<'' | 'right' | 'shown'>(''), [end, setEnd] = useState<number | null>(null), [wrong, setWrong] = useState<NeckDot | null>(null), [out, setOut] = useState<string[]>([]);
  const live = useRef({ ask, open, tries: 0, n, good, found: 0, t: 0 }); Object.assign(live.current, { ask, open, n, good });
  const ear = useRef<AnswerEar | null>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const what = s.chords ? 'chord' : 'note';

  const play = (a: Ask) => {
    const midis = a.chord ? shapeNotes(chordShape(a.chord)!).map(midiOf) : [midiOf(a.note!)];
    soft(midis, RINGS);
    if (ear.current) ear.current.after = getProgress().settings.headphones ? performance.now() : performance.now() + RINGS * 1000 + getProgress().settings.micLatency;
  };
  const next = (count: number, was: Ask | null) => {
    const all: Ask[] = s.chords ? s.chords.map((chord) => ({ chord })) : s.notes!.map((note) => ({ note }));
    let a: Ask;
    do a = all[Math.floor(Math.random() * all.length)]; while (all.length > 1 && same(was, a));
    live.current.tries = 0;
    ear.current = new AnswerEar(s.chords ?? null, 0);
    setAsk(a); setN(count); setSay(''); setOpen(''); setWrong(null); setOut([]);
    play(a);
  };
  const begin = () => { setGood(0); live.current.good = live.current.found = 0; setEnd(null); live.current.t = performance.now(); next(1, null); };
  const count = () => {
    const got = bump({ seconds: Math.min(600, Math.round((performance.now() - live.current.t) / 1000)) });
    got.quests.forEach((q) => toast(`Quest done: ${q}`, 'pick')); if (got.figures.length) onFigures(got.figures);
  };
  const finish = (score: number) => {
    setAsk(null); setEnd(score); sfx.win(); markPractised();
    log({ k: 'ear', id: s.id, good: score, tries: ASKS });
    count();
    if (need && live.current.found >= need) onDone?.();
  };
  const onward = () => { clearTimeout(wait.current); const l = live.current; if (l.n >= ASKS) finish(l.good); else next(l.n + 1, l.ask); };
  /** A note number, or a chord's name. byHand: chosen on the screen, where only the letter counts. */
  const answer = (got: number | string, byHand = false) => {
    const l = live.current, a = l.ask;
    if (!a || l.open) return;
    const want = a.chord ?? midiOf(a.note!), right = got === want;
    if (right) {
      const first = l.tries === 0;
      if (first) { l.good++; setGood(l.good); }
      l.found++;
      l.open = 'right'; setOpen('right'); setWrong(null); sfx.coin();
      setSay(first ? 'Yes, first try.' : `Yes. Found on try ${l.tries + 1}.`);
      wait.current = setTimeout(onward, 1700);
      return;
    }
    l.tries++;
    if (typeof got === 'string') { setSay(`That’s ${got}. Listen again.`); if (byHand) { setOut((o) => [...o, got]); play(a); } }
    else {
      const spot = s.notes!.find((x) => midiOf(x) === got);
      setSay(byHand ? `Not ${noteName(got)}. ${got > (want as number) ? 'Lower' : 'Higher'}.` : nudge(want as number, got));
      if (byHand) setOut((o) => [...o, String(got)]); else setWrong(spot ? { ...spot, state: 'bad', label: noteName(got) } : null);
    }
  };
  useEffect(() => mic.onFrame((f) => { const e = ear.current; if (!e || !live.current.ask || live.current.open) return; const got = e.hears(f); if (got !== null) answer(got); }), []);
  // Leaving halfway still counts the minutes.
  useEffect(() => () => { clearTimeout(wait.current); const l = live.current; if (l.ask && (l.n > 1 || l.tries)) count(); }, []);

  const dots: NeckDot[] = open && ask?.note ? [{ ...ask.note, state: open === 'right' ? 'good' : 'next', label: noteName(midiOf(ask.note)) }] : wrong ? [wrong] : [];
  const choices: [string, number | string][] = s.chords ? s.chords.map((c) => [c, c]) : [...s.notes!].map((x): [string, number] => [`${noteName(midiOf(x))}`, midiOf(x)]).sort((a, b) => (a[1] as number) - (b[1] as number));
  return <>
    {end !== null && <div className="ear-end"><p><b>{end} of {ASKS}</b> on the first try.</p><p>{need && live.current.found < need ? `You found ${live.current.found} by ear. Get ${need} to finish the lesson.` : end >= 9 ? 'Your ears are ahead of this one. Time for a harder set.' : end >= 6 ? 'Getting there. A few minutes a day does more than an hour once a week.' : 'Normal at the start. Hum the sound before you reach for it.'}</p></div>}
    <div className="ear-floor">
      {ask ? <>
        <p className="ear-n">{n} of {ASKS}</p>
        <button className="ear-play" onClick={() => play(ask)}><Icon n="volume" size={44} /><span>Hear it again</span></button>
        <p className="ear-say" role="status">{say || (m.on ? `Find that ${what} on your guitar.` : `Which ${what} was it?`)}</p>
        {ask.note ? <div className="neck-dark"><Neck dots={dots} from={0} to={7} lefty={p.look.notes.lefty} /></div> : <div className="ear-chord">{open ? <ChordBox name={ask.chord!} big /> : <div className="ear-hidden" aria-hidden="true">?</div>}</div>}
        {!m.on && !open && <div className="chips">{choices.map(([label, v]) => <button key={v} disabled={out.includes(String(v))} onClick={() => answer(v, true)}>{label}{!s.chords && <small>{(v as number) < 52 ? 'low' : (v as number) >= 64 ? 'high' : ''}</small>}</button>)}</div>}
        <div className="row">
          {open === 'shown' ? <button className="btn" onClick={onward}>{n >= ASKS ? 'Finish' : 'Next'}</button> : !open && <button className="btn ghost" onClick={() => { live.current.open = 'shown'; setOpen('shown'); setSay(ask.chord ? `It’s ${ask.chord}. Play it and compare.` : `It’s ${noteName(midiOf(ask.note!))}. Play it and compare.`); play(ask); }}>Show me</button>}
          {!m.on && !m.none && <button className="btn dark" onClick={() => void m.start()}><Icon n="mic" />Answer with your guitar</button>}
        </div>
      </> : <>
        <p>{ASKS} {what}s. Each one plays, and you find it{m.on ? ' on your guitar' : ''}. Try as often as you like. The score counts first tries.</p>
        <div className="row"><button className="btn big" onClick={() => { audio(); begin(); }}><Icon n="play" />{end === null ? 'Start' : 'Go again'}</button>
          {!m.on && !m.none && <button className="btn dark" onClick={() => void m.start()}><Icon n="mic" />Answer with your guitar</button>}</div>
        {best >= 0 && <p className="small">Your best: {Math.round(best * ASKS)} of {ASKS}.</p>}
      </>}
    </div>
    {m.on && !p.settings.headphones && <p className="small">The mic waits until the app’s sound has died away, about a second and a half.</p>}
    {m.err && !m.none && <MicError text={m.err} />}
  </>;
}
