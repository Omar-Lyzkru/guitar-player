import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Icon, toast, Toasts } from './components/bits.tsx';
import { applyLook } from './lib/apply.ts';
import { sfx } from './lib/audio.ts';
import { levelOf, playedToday, rankOf, rollQuests } from './lib/game.ts';
import { findSong, useSongs } from './lib/library.ts';
import { stepOf } from './lib/path.ts';
import type { Song } from './lib/songs.ts';
import { getProgress, today, useProgress, yesterday } from './lib/store.ts';
import { AddSong, type AddStart } from './screens/AddSong.tsx';
import { Customize } from './screens/Customize.tsx';
import { addPeople, Figures, isPack, Unbox } from './screens/Figures.tsx';
import { Daily } from './screens/Daily.tsx';
import { ProgressPage } from './screens/Progress.tsx';
import { Home } from './screens/Home.tsx';
import { Lesson, Lessons } from './screens/Lessons.tsx';
import { Play } from './screens/Play.tsx';
import { Favorites, Songs } from './screens/Songs.tsx';
import { Start } from './screens/Start.tsx';
import { Training, type Tool } from './screens/Training.tsx';

const TABS = [['home', 'Home'], ['lessons', 'Lessons'], ['songs', 'Songs'], ['favorites', 'Favorites'], ['training', 'Training'], ['figures', 'The band']] as const;
const decode = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };
const readHash = () => location.hash.replace(/^#\/?/, '').split('/').map(decode);
/** A part of the daily practice: 0, 1, 2 and so on. */
const partNo = (x = '') => (/^\d{1,3}$/.test(x) ? +x : null);

export function App() {
  const p = useProgress();
  useSongs();
  const [entered, setEntered] = useState(false);
  const [route, setRoute] = useState(readHash);
  const [add, setAdd] = useState<AddStart | null>(null);
  const [shop, setShop] = useState<Parameters<typeof Customize>[0]['start'] | null>(null);
  const [boxes, setBoxes] = useState<string[]>(() => getProgress().unseen);
  const [over, setOver] = useState(false);
  const [guest, setGuest] = useState('');

  useEffect(() => {
    rollQuests();
    const h = () => setRoute(readHash());
    // A new day can start while the app is open.
    const v = () => { if (!document.hidden) rollQuests(); };
    const n = () => toast('This browser isn’t saving your progress. It may be out of space, or a private window.');
    addEventListener('hashchange', h); addEventListener('not-saving', n); document.addEventListener('visibilitychange', v);
    return () => { removeEventListener('hashchange', h); removeEventListener('not-saving', n); document.removeEventListener('visibilitychange', v); };
  }, []);

  useLayoutEffect(() => { void applyLook(p.look); }, [p.look]);
  useEffect(() => { document.title = p.look.home.title || 'Guitar Player'; }, [p.look.home.title]);

  const go = useCallback((to: string) => { location.hash = `/${to}`; }, []);
  const [tab, sub, third, slow, extra] = route, daily = tab === 'play' && third === 'daily' ? partNo(slow) ?? undefined : undefined, bars = tab === 'play' && third === 'bars' ? /^(\d+)-(\d+)$/.exec(slow ?? '') : null;
  const song = tab === 'play' && sub ? findSong(sub) : undefined;
  const step = stepOf((tab === 'play' ? third : tab === 'lessons' ? sub : '') ?? '');
  const play = useCallback((s: Song) => go(`play/${encodeURIComponent(s.id)}`), [go]);
  const onFigures = useCallback((ids: string[]) => setBoxes((b) => [...new Set([...b, ...ids])]), []);
  const exit = useCallback(() => go(step ? 'lessons' : daily !== undefined ? 'daily' : bars ? 'home/progress' : song?.kind === 'drill' ? 'training' : 'songs'), [go, song, step, route]);
  const active = Math.max(0, TABS.findIndex(([id]) => id === tab));

  useEffect(() => {
    if (!entered || song) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
      const i = +e.key - 1;
      if (TABS[i]) { go(TABS[i][0]); sfx.tab(i); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [entered, song, go]);
  useEffect(() => { scrollTo(0, 0); }, [tab, sub]);

  const openShop = useCallback((t?: Parameters<typeof Customize>[0]['start']) => setShop(t ?? 'looks'), []);
  const enter = useCallback(() => { if (!location.hash) go(getProgress().look.home.open); setEntered(true); }, [go]);

  if (!entered) return <Start onEnter={enter} />;
  const goal = Math.min(1, playedToday(p) / (p.look.practice.goal * 60));
  const lv = levelOf(p.xp);
  const streak = p.streak.last === today() || p.streak.last === yesterday() ? p.streak.count : 0;
  return (
    <div className="app" onDragOver={(e) => { if (!song && !add && !shop && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (e.target === e.currentTarget) setOver(false); }}
      onDrop={(e) => { setOver(false); if (song || add || shop) return; e.preventDefault(); const fs = [...e.dataTransfer.files], f = fs[0]; if (f && (f.type.startsWith('image/') || isPack(f))) void addPeople(fs).then((id) => { setGuest(id); go('figures'); }).catch((x: Error) => toast(x.message)); else if (f) setAdd({ file: f }); }}>
      {song ? <Play key={route.join('/')} song={song} lesson={step} daily={daily} listen={extra === 'mic'} bars={bars ? [+bars[1], +bars[2]] : undefined} slow={!!step && slow === 'slow'} go={go} onExit={exit} onFigures={onFigures} shop={openShop} /> : <>
        <header className="top">
          <a className="logo" href="#/home">{p.look.home.title || 'Guitar Player'}</a>
          <nav className="switch" aria-label="Main" style={{ '--i': active } as React.CSSProperties}>
            <span className="blade" aria-hidden="true" />
            {TABS.map(([id, name], i) => <a key={id} href={`#/${id}`} aria-current={i === active ? 'page' : undefined} onClick={() => sfx.tab(i)}>{name}{id === 'figures' && p.unseen.length > 0 && <i className="new" />}</a>)}
          </nav>
          <div className="stats">
            <a href="#/home/progress" title={`My progress. ${streak ? `${streak} days in a row` : 'Play a song to start a streak'}. ${Math.floor(playedToday(p) / 60)} of ${p.look.practice.goal} minutes today.`} className={p.streak.last === today() ? 'hot' : ''}><i className="ring" style={{ '--g': goal } as React.CSSProperties}><Icon n="flame" /></i>{streak}<span className="sr"> day streak. My progress</span></a>
            <span title="Picks"><Icon n="pick" />{p.picks}<span className="sr"> picks</span></span>
            <span className="lvl" title={`${rankOf(lv.level)}. ${lv.into} of ${lv.need} XP to level ${lv.level + 1}`}><b style={{ '--k': `${(lv.into / lv.need) * 100}%` } as React.CSSProperties}><span className="sr">Level </span>{lv.level}</b></span>
            <button className="round cog" onClick={() => openShop()} aria-label="Customize" title="Customize"><Icon n="gear" /></button>
          </div>
        </header>
        {active === 0 && (tab === 'daily' ? <Daily key={`${sub ?? ''}/${third ?? ''}`} step={partNo(sub)} tool={third} go={go} onFigures={onFigures} /> : sub === 'progress' ? <ProgressPage go={go} /> : <Home play={play} go={go} onFigures={onFigures} shop={openShop} />)}
        {active === 1 && (step ? <Lesson key={step.id} step={step} go={go} onFigures={onFigures} /> : <Lessons go={go} />)}
        {active === 2 && <Songs play={play} add={(a) => setAdd(a ?? {})} />}
        {active === 3 && <Favorites play={play} go={go} />}
        {active === 4 && <Training key={sub} play={play} tool={(sub as Tool) || null} move={third} go={go} setTool={(t) => go(t ? `training/${t}` : 'training')} onFigures={onFigures} />}
        {active === 5 && <Figures onFigures={onFigures} shop={openShop} dropped={guest} />}
      </>}
      {add && <AddSong start={add} close={() => setAdd(null)} play={play} onFigures={onFigures} />}
      {shop && <Customize start={shop} close={() => setShop(null)} />}
      {boxes.length > 0 && !add && <Unbox key={boxes[0]} id={boxes[0]} more={boxes.length - 1} done={() => setBoxes((b) => b.slice(1))} />}
      {over && <div className="over">Drop a song file or a character</div>}
      <Toasts />
    </div>
  );
}
