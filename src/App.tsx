import { useCallback, useEffect, useState } from 'react';
import { Icon, Toasts } from './components/bits.tsx';
import { setUiMuted, sfx } from './lib/audio.ts';
import { levelOf, rankOf, rollQuests } from './lib/game.ts';
import { findSong } from './lib/library.ts';
import type { Song } from './lib/songs.ts';
import { getProgress, today, useProgress, yesterday } from './lib/store.ts';
import { AddSong, type AddStart } from './screens/AddSong.tsx';
import { Figures, Unbox } from './screens/Figures.tsx';
import { Home } from './screens/Home.tsx';
import { Play } from './screens/Play.tsx';
import { SettingsPanel } from './screens/SettingsPanel.tsx';
import { Favorites, Songs } from './screens/Songs.tsx';
import { Start } from './screens/Start.tsx';
import { Training, type Tool } from './screens/Training.tsx';

const TABS = [['home', 'Home'], ['songs', 'Songs'], ['favorites', 'Favorites'], ['training', 'Training'], ['figures', 'The band']] as const;
const readHash = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

export function App() {
  const p = useProgress();
  const [entered, setEntered] = useState(false);
  const [route, setRoute] = useState(readHash);
  const [add, setAdd] = useState<AddStart | null>(null);
  const [settings, setSettings] = useState(false);
  const [boxes, setBoxes] = useState<string[]>(() => getProgress().unseen);
  const [over, setOver] = useState(false);

  useEffect(() => {
    rollQuests(); setUiMuted(!getProgress().settings.uiSound);
    const h = () => setRoute(readHash());
    // A new day can start while the app is open.
    const v = () => { if (!document.hidden) rollQuests(); };
    addEventListener('hashchange', h); document.addEventListener('visibilitychange', v);
    return () => { removeEventListener('hashchange', h); document.removeEventListener('visibilitychange', v); };
  }, []);

  const go = useCallback((to: string) => { location.hash = `/${to}`; }, []);
  const [tab, sub] = route;
  const song = tab === 'play' && sub ? findSong(sub) : undefined;
  const play = useCallback((s: Song) => go(`play/${encodeURIComponent(s.id)}`), [go]);
  const onFigures = useCallback((ids: string[]) => setBoxes((b) => [...new Set([...b, ...ids])]), []);
  const exit = useCallback(() => go(song?.kind === 'drill' ? 'training' : 'songs'), [go, song]);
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

  if (!entered) return <Start onEnter={() => setEntered(true)} />;
  const lv = levelOf(p.xp);
  const streak = p.streak.last === today() || p.streak.last === yesterday() ? p.streak.count : 0;
  return (
    <div className="app" onDragOver={(e) => { if (!song && !add && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (e.target === e.currentTarget) setOver(false); }}
      onDrop={(e) => { setOver(false); if (song || add) return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) setAdd({ file: f }); }}>
      {song ? <Play key={song.id} song={song} onExit={exit} onFigures={onFigures} /> : <>
        <header className="top">
          <a className="logo" href="#/home">Guitar Player</a>
          <nav className="switch" aria-label="Main" style={{ '--i': active } as React.CSSProperties}>
            <span className="blade" aria-hidden="true" />
            {TABS.map(([id, name], i) => <a key={id} href={`#/${id}`} aria-current={i === active ? 'page' : undefined} onClick={() => sfx.tab(i)}>{name}{id === 'figures' && p.unseen.length > 0 && <i className="new" />}</a>)}
          </nav>
          <div className="stats">
            <span title={streak ? `${streak} days in a row` : 'Play a song to start a streak'} className={p.streak.last === today() ? 'hot' : ''}><Icon n="flame" />{streak}<span className="sr"> day streak</span></span>
            <span title="Picks"><Icon n="pick" />{p.picks}<span className="sr"> picks</span></span>
            <span className="lvl" title={`${lv.into} of ${lv.need} XP to level ${lv.level + 1}`}><b>{lv.level}</b><span>{rankOf(lv.level)}<i><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></i></span></span>
            <button className="round" onClick={() => setSettings(true)} aria-label="Settings"><Icon n="gear" /></button>
          </div>
        </header>
        {active === 0 && <Home play={play} go={go} onFigures={onFigures} />}
        {active === 1 && <Songs play={play} add={(a) => setAdd(a ?? {})} />}
        {active === 2 && <Favorites play={play} go={go} />}
        {active === 3 && <Training key={sub} play={play} tool={(sub as Tool) || null} setTool={(t) => go(t ? `training/${t}` : 'training')} onFigures={onFigures} />}
        {active === 4 && <Figures onFigures={onFigures} />}
      </>}
      {add && <AddSong start={add} close={() => setAdd(null)} play={play} onFigures={onFigures} />}
      {settings && <SettingsPanel close={() => setSettings(false)} />}
      {boxes.length > 0 && !add && <Unbox key={boxes[0]} id={boxes[0]} more={boxes.length - 1} done={() => setBoxes((b) => b.slice(1))} />}
      {over && <div className="over">Drop it to add the song</div>}
      <Toasts />
    </div>
  );
}
