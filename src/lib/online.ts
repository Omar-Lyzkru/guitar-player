/** Online search, through the little server that comes with the app. */
import { abcSong, type Song } from './songs.ts';
import { guessLevel } from './importers.ts';

export type Tune = { id: number; name: string; type: string };
export type Track = { id: number; title: string; artist: string; album: string; year: string; art: string };

async function get<T>(path: string): Promise<T> {
  let r: Response;
  try { r = await fetch(path); } catch { throw new Error('Can’t reach the app’s own server. Is the window you started it from still open?'); }
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(r.status === 502 ? 'That site isn’t answering. Check your internet connection and try again.' : 'Online search needs the app’s server. Start the app with start.bat or start.sh.');
  return r.json();
}

export const searchTunes = async (q: string): Promise<Tune[]> =>
  ((await get<{ tunes?: any[] }>(`/api/tunes?q=${encodeURIComponent(q)}`)).tunes ?? []).slice(0, 12).map((t) => ({ id: +t.id, name: String(t.name), type: String(t.type) }));

export const searchTracks = async (q: string): Promise<Track[]> =>
  ((await get<{ results?: any[] }>(`/api/songs?q=${encodeURIComponent(q)}`)).results ?? []).map((t) => ({
    id: +t.trackId, title: String(t.trackName), artist: String(t.artistName), album: String(t.collectionName ?? ''), year: String(t.releaseDate ?? '').slice(0, 4),
    art: /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(t.artworkUrl100) ? t.artworkUrl100 : '',
  }));

/** How each kind of folk tune is counted, and a comfortable speed in quarter notes a minute. */
const TYPES: Record<string, [string, number]> = {
  jig: ['6/8', 130], reel: ['4/4', 140], 'slip jig': ['9/8', 130], hornpipe: ['4/4', 120], polka: ['2/4', 110], slide: ['12/8', 150],
  waltz: ['3/4', 110], barndance: ['4/4', 130], strathspey: ['4/4', 110], 'three-two': ['3/2', 130], mazurka: ['3/4', 120], march: ['4/4', 110],
};

export async function fetchTune(t: Tune): Promise<Song> {
  const d = await get<{ settings?: { key: string; abc: string }[] }>(`/api/tune/${t.id}`);
  const s = d.settings?.[0];
  if (!s?.abc) throw new Error('That tune has no notes written down yet. Try another one.');
  const [meter, bpm] = TYPES[t.type] ?? ['4/4', 120];
  const song = abcSong(`session-${t.id}`, `M:${meter}\nL:1/8\nK:${s.key}\n${s.abc}`, { title: t.name, artist: `Traditional ${t.type}`, style: 'Irish', source: 'session', bpm });
  return { ...song, level: guessLevel(bpm / 40, 5), addedAt: Date.now() };
}

export const tabSites = (title: string, artist: string) => {
  const q = encodeURIComponent(`${title} ${artist}`.trim());
  return [
    { name: 'Songsterr', url: `https://www.songsterr.com/?pattern=${q}`, note: 'Full tabs with every part' },
    { name: 'Ultimate Guitar', url: `https://www.ultimate-guitar.com/search.php?search_type=title&value=${q}`, note: 'Tabs and chords you can copy' },
    { name: 'YouTube lesson', url: `https://www.youtube.com/results?search_query=${q}%20guitar%20lesson`, note: 'Watch someone play it' },
  ];
};
