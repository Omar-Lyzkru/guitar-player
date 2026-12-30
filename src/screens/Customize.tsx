/** The workshop. Every control comes from the list in look.ts; this draws them, with a live preview beside them. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Highway, Venue, type Feed } from '../components/Highway.tsx';
import { Icon, toast } from '../components/bits.tsx';
import { Figure } from '../components/Figure.tsx';
import { LiveGuitar, usePic, useScene } from '../components/View3D.tsx';
import { loadFonts } from '../lib/apply.ts';
import { audio, click, pluck, riff, sfx } from '../lib/audio.ts';
import type { Judge } from '../lib/judge.ts';
import { closeJoin, joinWith, openJoin, waitForOther } from '../lib/join.ts';
import { arrivedText, exportBackup, readBackup, savePerson, savePic, takeIn } from '../lib/library.ts';
import { applyPart, controls, DEFAULT, fromCode, mix, PRESETS, SECTIONS, shuffle, toCode, type Control, type GuitarSpec, type Look, type Sec } from '../lib/look.ts';
import { mic, Mic, micError } from '../lib/mic.ts';
import { TUNING } from '../lib/music.ts';
import { clearClips, clipsFile, useTakes } from '../lib/takes.ts';
import { saveFile } from './Takes.tsx';
import { getProgress, setLook, setPart, setProgress, setSettings, today, useProgress } from '../lib/store.ts';

type Tab = 'looks' | Sec | 'setup';
const TABS: [Tab, string, string][] = [['looks', 'Looks', 'spark'], ['guitar', 'My guitar', 'guitar'], ['you', 'My character', 'face'], ['theme', 'Colors and type', 'brush'], ['stage', 'Stage', 'lamp'], ['notes', 'Notes', 'notes'], ['sound', 'Sound', 'volume'], ['practice', 'Practice', 'loop'], ['home', 'Home and title', 'home'], ['setup', 'Mic and backup', 'mic']];
const RANDOM: Sec[] = ['guitar', 'you', 'theme', 'stage', 'notes'];
const keyName = (k: string) => ({ ' ': 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc' })[k] ?? (k.length === 1 ? k.toUpperCase() : k);

export function Customize({ close, start = 'looks' }: { close: () => void; start?: Tab }) {
  const p = useProgress(), look = p.look;
  const [tab, setTab] = useState<Tab>(start);
  const [find, setFind] = useState('');
  const past = useRef<Look[]>([]);
  const [undos, setUndos] = useState(0);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { loadFonts(); const d = box.current!; if (!d.open) d.showModal(); return () => { d.close(); mic.stop(); }; }, []);

  const lastEdit = useRef({ id: '', at: 0 });
  /** Dragging a slider is one step to undo, not fifty. */
  const remember = (id = '') => { const now = Date.now(), l = lastEdit.current; if (!id || id !== l.id || now - l.at > 900) { past.current = [...past.current.slice(-39), getProgress().look]; setUndos(past.current.length); } lastEdit.current = { id, at: now }; };
  const change = (l: Look) => { remember(); setLook(l); };
  const set = (s: Sec, c: Control, v: unknown) => {
    remember(`${s}.${c.k}`);
    if (c.t === 'key') for (const o of controls('practice')) if (o.t === 'key' && o.k !== c.k && getProgress().look.practice[o.k as 'key_play'] === v) setPart('practice', o.k, look.practice[c.k as 'key_play']); // swap, so no key does two things
    setPart(s, c.k, v);
    if (s === 'sound') setTimeout(() => { if (c.k === 'pluck') [52, 59, 64].forEach((m, i) => pluck(m, { when: audio().currentTime + i * 0.12 })); if (c.k === 'click') [0, 1, 2, 3].forEach((i) => click(i === 0, audio().currentTime + 0.05 + i * 0.28)); if (c.k === 'riff') riff(String(v), 0.05); if (c.k === 'master') pluck(52); }, 30);
  };
  const undo = () => { const l = past.current.pop(); if (l) { setLook(l); setUndos(past.current.length); lastEdit.current = { id: '', at: 0 }; } };
  const reset = (s: Sec) => change({ ...look, [s]: structuredClone(DEFAULT[s]) });

  const q = find.trim().toLowerCase();
  const hits = useMemo(() => (q ? SECTIONS.flatMap((s) => s.groups.flatMap((g) => g.items.filter((c) => `${s.name} ${g.name} ${c.label} ${c.note ?? ''} ${'o' in c ? c.o.map((o) => o[1]).join(' ') : ''}`.toLowerCase().includes(q)).map((c) => ({ s, c })))) : []), [q]);
  const sec = SECTIONS.find((s) => s.id === tab);
  const view = q ? '' : tab === 'looks' ? 'looks' : sec?.view ?? '';
  return (
    <dialog ref={box} className="shop" aria-label="Customize" onCancel={(e) => { e.preventDefault(); close(); }} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !(e.target as HTMLElement).closest('input[type=text],input[type=search]')) { e.preventDefault(); undo(); } }}>
      <header className="shop-top">
        <h1>Customize</h1>
        <label className="searchbox small-search"><Icon n="search" /><span className="sr">Find a setting</span><input id="find-setting" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a setting" autoComplete="off" /></label>
        <button className="btn ghost" onClick={undo} disabled={!undos}><Icon n="undo" />Undo</button>
        <button className="btn sun" onClick={() => { change(shuffle(look, sec && RANDOM.includes(sec.id) ? [sec.id] : RANDOM)); sfx.coin(); }}><Icon n="dice" />Surprise me</button>
        <button className="btn" onClick={close}>Done</button>
      </header>
      <nav className="rail" aria-label="What to change">{TABS.map(([id, name, icon]) => <button key={id} aria-current={!q && tab === id ? 'page' : undefined} onClick={() => { setTab(id); setFind(''); }}><Icon n={icon} /><span>{name}</span></button>)}</nav>
      <div className={`shop-body${view ? '' : ' solo'}`}>
        {view && <aside className={`preview pv-${view}`}><Preview view={view} look={look} /></aside>}
        <div className="panel" key={q ? 'find' : tab}>
          {q ? <><h2>{hits.length ? `${hits.length} setting${hits.length > 1 ? 's' : ''}` : 'Nothing matches that'}</h2>{hits.map(({ s, c }) => <div key={s.id + c.k} className="hit"><span className="where">{s.name}</span><Field c={c} s={s.id} look={look} set={(v) => set(s.id, c, v)} /></div>)}</>
            : tab === 'looks' ? <Looks look={look} change={change} />
              : tab === 'setup' ? <Setup close={close} />
                : sec && <>
                  {sec.groups.map((g) => { const items = g.items.filter((c) => !c.when || c.when(look)); return <fieldset key={g.name} className={items.every((c) => c.t === 'color' || c.t === 'key') ? 'tight' : ''}><legend>{g.name}</legend>{items.map((c) => <Field key={c.k} c={c} s={sec.id} look={look} set={(v) => set(sec.id, c, v)} />)}</fieldset>; })}
                  <button className="link" onClick={() => reset(sec.id)}>Put {sec.name.toLowerCase()} back to normal</button>
                </>}
        </div>
      </div>
    </dialog>
  );
}

// ------------------------------------------------------------- one control

function Field({ c, s, look, set }: { c: Control; s: Sec; look: Look; set: (v: unknown) => void }) {
  const v = (look[s] as unknown as Record<string, unknown>)[c.k], id = `set-${s}-${c.k}`;
  const [hear, setHear] = useState(false), [err, setErr] = useState('');
  const pic = usePic(c.t === 'pic' ? String(v) : '');
  useEffect(() => {
    if (!hear) return;
    const k = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (!['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) set(e.key.length === 1 ? e.key.toLowerCase() : e.key); setHear(false); };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [hear]);
  const note = c.note && <p className="small">{c.note}</p>;
  if (c.t === 'color') return <label className="ctl color" htmlFor={id}><span>{c.label}</span><input id={id} type="color" value={String(v)} onChange={(e) => set(e.target.value)} style={{ '--c': String(v) } as CSSProperties} /></label>;
  if (c.t === 'toggle') return <div className="ctl"><label className="switcher" htmlFor={id}><span>{c.label}</span><input id={id} type="checkbox" role="switch" checked={!!v} onChange={(e) => set(e.target.checked)} /></label>{note}</div>;
  if (c.t === 'range') return <div className="ctl"><label htmlFor={id} className="split"><span>{c.label}</span><output>{Number(v)}{c.unit}</output></label><input id={id} type="range" min={c.min} max={c.max} step={c.step} value={Number(v)} onChange={(e) => set(+e.target.value)} style={{ '--v': `${((Number(v) - c.min) / (c.max - c.min)) * 100}%` } as CSSProperties} />{note}</div>;
  if (c.t === 'text') return <label className="ctl field" htmlFor={id}>{c.label}<input id={id} type="text" value={String(v)} maxLength={c.max} onChange={(e) => set(e.target.value)} /></label>;
  if (c.t === 'key') return <div className="ctl split"><span>{c.label}</span><button className={`keycap${hear ? ' on' : ''}`} onClick={() => setHear(!hear)} aria-label={`${c.label}: ${keyName(String(v))}. Press to change.`}>{hear ? 'Press a key' : keyName(String(v))}</button></div>;
  if (c.t === 'pic') return <div className="ctl"><span className="lab">{c.label}</span><div className="row">{pic && <img src={pic} alt="" className="thumb" />}<label className="btn small">{pic ? 'Change photo' : 'Choose a photo'}<input id={id} type="file" accept="image/*" className="sr" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErr(''); try { set(await (s === 'you' ? savePerson(f, true) : savePic(f))); } catch (x) { setErr((x as Error).message); } }} /></label>{pic && <button className="btn ghost small" onClick={() => set('')}>Remove</button>}</div>{err && <p className="err" role="alert">{err}</p>}<p className="small">{s === 'you' ? 'A plain background is cut out for you. ' : ''}Photos stay on this computer.</p></div>;
  if (c.t === 'order') {
    const on = String(v).split(',').filter(Boolean), off = c.o.filter((o) => !on.includes(o[0]));
    const move = (i: number, d: number) => { const a = [...on]; [a[i], a[i + d]] = [a[i + d], a[i]]; set(a.join(',')); };
    return <div className="ctl"><span className="lab">{c.label}</span><ol className="order">{on.map((x, i) => <li key={x}><b>{c.o.find((o) => o[0] === x)![1]}</b><button className="round" disabled={!i} onClick={() => move(i, -1)} aria-label="Move up"><Icon n="up" /></button><button className="round" disabled={i === on.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><Icon n="down" /></button><button className="round" onClick={() => set(on.filter((y) => y !== x).join(','))} aria-label="Take off"><Icon n="close" /></button></li>)}</ol>
      {off.length > 0 && <div className="opts">{off.map(([x, l]) => <button key={x} onClick={() => set([...on, x].join(','))}><Icon n="plus" size={16} />{l}</button>)}</div>}</div>;
  }
  const pics = c.k === 'scene' ? 'scenes' : c.k === 'cat' ? 'cats' : '', font = s === 'theme' && (c.k === 'show' || c.k === 'body');
  return <div className="ctl" role="group" aria-label={c.label}><span className="lab">{c.label}</span>
    <div className={`opts${pics ? ` pics ${pics}` : ''}`}>{c.o.map(([x, l]) => <button key={x} aria-pressed={v === x} onClick={() => set(x)} style={font ? { fontFamily: `'${x}'` } : undefined}>{pics && x !== 'plain' && x !== 'mine' && <img src={`./${pics}/${x}.webp`} alt="" loading="lazy" />}{l}</button>)}</div>{note}</div>;
}

// ------------------------------------------------------------- previews

/** A short made-up song that goes round and round, for looking at notes. */
function demo(): Feed & { from: number } {
  const beat = 0.5, bars = Array.from({ length: 4 }, (_, i) => ({ start: i * 2, end: i * 2 + 2, startTick: 0, endTick: 0 })), groups: Feed['groups'] = [];
  const add = (t: number, dur: number, ns: [number, number, number][], chord?: string) => groups.push({ i: groups.length, t, dur, tick: groups.length, bar: Math.floor(t / 2), chord, notes: ns.map(([string, fret, finger]) => ({ string, fret, finger, midi: TUNING[string - 1] + fret })) });
  add(0, 1, [[5, 3, 3], [4, 2, 2], [3, 0, 0], [2, 1, 1]], 'C'); add(1, 0.5, [[1, 0, 0]]); add(1.5, 0.5, [[2, 1, 1]]);
  add(2, 1, [[6, 3, 3], [5, 2, 2], [1, 3, 4]], 'G'); add(3, 0.5, [[2, 3, 4]]); add(3.5, 0.5, [[3, 2, 2]]);
  add(4, 0.5, [[5, 0, 0]], 'Am'); add(4.5, 0.5, [[4, 2, 2]]); add(5, 0.5, [[3, 2, 3]]); add(5.5, 0.5, [[2, 1, 1]]);
  add(6, 1, [[4, 0, 0], [3, 2, 1], [2, 3, 3], [1, 2, 2]], 'D'); add(7, 0.5, [[1, 12, 4]]); add(7.5, 0.5, [[2, 10, 1]]);
  return { groups, bars, tuning: TUNING, loop: null, playing: true, waiting: false, cursor: 0, holding: false, speed: 1, beatSeconds: beat, from: performance.now(), get time() { return ((performance.now() - this.from) / 1000) % 8; } };
}
function NotesPreview({ look }: { look: Look }) {
  const feed = useMemo(demo, []), scene = useScene(), judge = useRef<Judge | null>(null);
  return <div className="stage mini"><Venue look={look} scene={scene} beat={0.5} on /><Highway player={feed} judge={judge} mic={false} look={look} /></div>;
}
function Preview({ view, look }: { view: string; look: Look }) {
  const pluckStrings = useRef<(i: number, a?: number) => void>(() => {});
  const strumIt = () => TUNING.map((m, i) => [m + [0, 0, 1, 2, 2, 0][i], i] as const).reverse().forEach(([m, i], k) => { pluck(m, { gain: 0.3, when: audio().currentTime + k * 0.05 }); setTimeout(() => pluckStrings.current(i), k * 50); });
  if (view === 'guitar' || view === 'sound') return <><LiveGuitar spec={look.guitar} onReady={(f) => { pluckStrings.current = f; }} /><button className="btn sun strum" onClick={strumIt}><Icon n="pick" />Strum it</button></>;
  if (view === 'you') return <Figure id="you" playing title="Your character" />;
  if (view === 'notes') return <NotesPreview look={look} />;
  if (view === 'looks') return <><Figure id="you" playing title="Your character" /><Sample look={look} /></>;
  return <Sample look={look} big />;
}
const Sample = ({ look, big }: { look: Look; big?: boolean }) => (
  <div className={`sample${big ? ' big' : ''}`} aria-hidden="true"><p className="sample-title">{look.home.title}</p><div className="plate"><h3>Next up</h3><p>House of the Rising Sun. Slow it down, loop a bar, then take it back up to speed.</p><div className="bar"><i style={{ width: '64%' }} /></div><div className="row"><span className="btn small">Play</span><span className="btn ghost small">Pick another</span></div></div></div>
);

// ------------------------------------------------------------- whole looks

function Looks({ look, change }: { look: Look; change: (l: Look) => void }) {
  const p = useProgress();
  const [name, setName] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState('');
  const chip = (l: { bg: string; card: string; accent: string; sun: string; ink: string; show: string }, title: string, g: GuitarSpec) => <><span className="swatch" style={{ background: l.bg, color: l.ink, fontFamily: `'${l.show}'` }}><b style={{ background: l.card }}>Aa</b><i style={{ background: l.accent }} /><i style={{ background: l.sun }} /><i style={{ background: g.color, outline: `3px solid ${mix(g.color2, '#000000', 0.1)}` }} /></span>{title}</>;
  const copy = async () => { const c = toCode(look); setCode(c); try { await navigator.clipboard.writeText(c); toast('Look code copied.'); } catch { toast('Copy the code from the box.'); } };
  return <>
    <fieldset><legend>Ready-made looks</legend><div className="looks">{PRESETS.map((x) => { const l = applyPart(look, x.look); return <button key={x.id} onClick={() => { change(l); sfx.coin(); }}>{chip(l.theme, x.name, l.guitar)}</button>; })}</div><p className="small">Each changes the guitar, colors, stage, notes and sounds. Your character, keys and practice settings stay put.</p></fieldset>
    <fieldset><legend>My looks</legend>
      {p.looks.length > 0 && <div className="looks">{p.looks.map((x, i) => <div key={i} className="mine"><button onClick={() => change({ ...x.look, home: look.home, practice: look.practice })}>{chip(x.look.theme, x.name, x.look.guitar)}</button><button className="round" aria-label={`Delete ${x.name}`} onClick={() => setProgress({ looks: p.looks.filter((_, k) => k !== i) })}><Icon n="trash" /></button></div>)}</div>}
      <form className="row end" onSubmit={(e) => { e.preventDefault(); const n = name.trim() || `Look ${p.looks.length + 1}`; setProgress({ looks: [...p.looks.filter((x) => x.name !== n), { name: n, look }] }); setName(''); toast(`Saved “${n}”.`); }}><label className="field">Save what you have now as<input id="look-name" type="text" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} placeholder={`Look ${p.looks.length + 1}`} /></label><button className="btn">Save look</button></form></fieldset>
    <fieldset><legend>Swap looks with a friend</legend><div className="row end"><label className="field">Look code<input id="look-code" type="text" spellCheck={false} value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} placeholder="GP1.…" /></label><button className="btn" disabled={!code.trim()} onClick={() => { try { change(fromCode(code, look)); toast('Look loaded.'); } catch (e) { setErr((e as Error).message); } }}>Use it</button><button className="btn ghost" onClick={copy}>Copy mine</button></div>{err && <p className="err" role="alert">{err}</p>}<p className="small">Codes carry the look only, never your photos, names or progress.</p></fieldset>
  </>;
}

// ------------------------------------------------------------- mic and backup

function Setup({ close }: { close: () => void }) {
  const s = useProgress().settings;
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]), [cal, setCal] = useState(''), [err, setErr] = useState('');
  useEffect(() => { Mic.devices().then(setMics).catch(() => {}); }, []);
  const calibrate = async () => {
    setErr('');
    try { await mic.start(s.micDevice); } catch (e) { setErr(micError(e)); return; }
    setMics(await Mic.devices());
    setCal('Listening for eight clicks…');
    const c = audio(), t0 = c.currentTime + 0.6, p0 = performance.now() + 600, heard: number[] = [];
    let n = mic.frame.attacks;
    const off = mic.onFrame((f) => { if (f.attacks > n) { n = f.attacks; heard.push(f.attackAt); } });
    for (let i = 0; i < 8; i++) click(true, t0 + i * 0.6);
    setTimeout(() => {
      off(); mic.stop();
      const delays = Array.from({ length: 8 }, (_, i) => p0 + i * 600).flatMap((at) => { const h = heard.find((x) => x - at > 0 && x - at < 400); return h ? [h - at] : []; }).sort((a, b) => a - b);
      if (delays.length < 5) { setCal('Didn’t hear enough clicks. Turn the speakers up, or move the mic closer, and try again.'); return; }
      const ms = Math.round(delays[delays.length >> 1]);
      setSettings({ micLatency: ms }); setCal(`Done. Sound takes ${ms} ms to get back in, and scoring now allows for it.`);
    }, 600 * 9 + 600);
  };
  const save = async () => { const url = URL.createObjectURL(await exportBackup(getProgress())); Object.assign(document.createElement('a'), { href: url, download: `guitar-player-${today()}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
  const load = async (f: File) => { setErr(''); try { toast(arrivedText(await takeIn(await readBackup(await f.text())))); close(); } catch (e) { setErr((e as Error).message); } };
  return <>
    <fieldset><legend>Microphone</legend>
      <label className="field">Listen with<select id="mic-device" value={s.micDevice} onChange={(e) => setSettings({ micDevice: e.target.value })}><option value="">Computer’s default</option>{mics.filter((m) => m.deviceId && m.deviceId !== 'default').map((m, i) => <option key={m.deviceId} value={m.deviceId}>{m.label || `Microphone ${i + 1}`}</option>)}</select></label>
      <div className="row end"><label className="field short">Mic delay (ms)<input id="mic-delay" type="number" min="0" max="500" value={s.micLatency} onChange={(e) => setSettings({ micLatency: Math.max(0, Math.min(500, +e.target.value || 0)) })} /></label><button className="btn" onClick={calibrate} disabled={cal.startsWith('Listening')}>Measure it</button></div>
      <p className="small" role="status">{cal || 'The app learns this while you play. To set it right away, measure it with speakers on, not headphones.'}</p>
      <div className="ctl"><label className="switcher" htmlFor="headphones"><span>I use headphones</span><input id="headphones" type="checkbox" role="switch" checked={s.headphones} onChange={(e) => setSettings({ headphones: e.target.checked })} /></label><p className="small">Keeps the app’s guitar playing while the mic listens.</p></div></fieldset>
    <Wrongs />
    <Join close={close} />
    <fieldset><legend>Backup file</legend><p>The same thing without Wi-Fi: save a file here and load it on the other computer. Loading adds to what’s there.</p>
      <div className="row"><button className="btn ghost" onClick={save}>Save a backup</button><label className="btn ghost">Load a backup<input type="file" accept=".json" className="sr" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} /></label></div></fieldset>
    {err && <p className="err" role="alert">{err}</p>}
  </>;
}

/** Sounds the app judged wrong. */
function Wrongs() {
  const { clips } = useTakes();
  return (
    <fieldset><legend>Notes it got wrong</legend>
      <p>When a right note is marked wrong, press <b>That was right</b> on the song’s screen{clips.length ? '' : ', or R on the keyboard'}. The app keeps those three seconds of sound here, on this computer.</p>
      {clips.length > 0 && <><p><b>{clips.length} {clips.length === 1 ? 'sound' : 'sounds'} kept.</b> Save them to a file and send it along when you ask for a fix. That way the listening gets put right for your guitar.</p>
        <div className="row"><button className="btn ghost" onClick={() => saveFile(clipsFile(), `guitar-player-sounds-${today()}.json`)}>Save the sounds</button><button className="link" onClick={() => void clearClips().then(() => toast('Sounds deleted.'))}>Delete them</button></div></>}</fieldset>
  );
}

/** Puts two computers' songs and progress together over the home network. */
function Join({ close }: { close: () => void }) {
  const [codes, setCodes] = useState<string[] | null>(null), [typing, setTyping] = useState(false), [code, setCode] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; void closeJoin(); }, []);
  const show = async () => {
    setErr(''); setBusy(true); stop.current = false;
    try { setCodes(await openJoin()); setBusy(false); const got = await waitForOther(() => stop.current); if (got) { toast(arrivedText(got)); close(); } } catch (e) { if (!stop.current) { setErr((e as Error).message); setCodes(null); } }
    setBusy(false);
  };
  const send = async (e: React.FormEvent) => { e.preventDefault(); setErr(''); setBusy(true); try { toast(arrivedText(await joinWith(code))); close(); } catch (x) { setErr((x as Error).message); } setBusy(false); };
  return (
    <fieldset><legend>Join my other computer</legend><p>Puts the songs and progress of both computers together, on both. They need to be on the same home Wi-Fi with Guitar Player open.</p>
      {codes ? <div className="join"><p>On the other computer, open this same page, press <b>Type a code</b>, and enter:</p><p className="join-code">{codes[0]}</p>
        {codes.length > 1 && <p className="small">Doesn’t connect? Try {codes.slice(1).join(' or ')}.</p>}<p className="small" role="status">Waiting for the other computer. The code works once, for 10 minutes.</p>
        <button className="link" onClick={() => { stop.current = true; void closeJoin(); setCodes(null); }}>Cancel</button></div>
        : typing ? <form className="row end" onSubmit={send}><label className="field">Code from the other computer<input id="join-code" autoFocus autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label><button className="btn" disabled={busy || code.replace(/[^0-9A-Z]/g, '').length < 12}>{busy ? 'Joining…' : 'Join'}</button><button type="button" className="link" onClick={() => setTyping(false)}>Back</button></form>
          : <div className="row"><button className="btn" onClick={show} disabled={busy}>Show a code</button><button className="btn ghost" onClick={() => setTyping(true)}>Type a code</button></div>}
      {err && <p className="err" role="alert">{err}</p>}</fieldset>
  );
}
