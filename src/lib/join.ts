/** Joins this computer's songs and progress with another one on the same Wi-Fi. The local server does the talking. */
import { exportBackup, readBackup, takeIn, type Arrived } from './library.ts';
import { getProgress } from './store.ts';

/** The header can't be sent by other web pages, so only this app can ask for a join. */
const ask = async (path: string, body?: Blob) => {
  const r = await fetch(`./api/join/${path}`, { method: body ? 'POST' : 'GET', body, headers: { 'x-guitar-player': '1' } }).catch(() => null);
  if (!r || r.status === 404) throw new Error('This needs the app’s own server. Close it, start it again with start.bat or start.sh, and try once more.');
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'That didn’t work. Try again.');
  return r;
};
/** Codes the other computer can type in, best first. More than one when this computer is on several networks. */
export const openJoin = async (): Promise<string[]> => (await (await ask('open', await exportBackup(getProgress()))).json()).codes;
export const closeJoin = () => ask('close', new Blob(['{}'])).catch(() => {});
/** Resolves once the other computer has been here. */
export async function waitForOther(stopped: () => boolean): Promise<Arrived | null> {
  while (!stopped()) {
    await new Promise((r) => setTimeout(r, 1000));
    if (stopped()) return null;
    const { state } = await (await ask('state')).json();
    if (state === 'done') return takeIn(await readBackup(await (await ask('got')).text()));
    if (state === 'closed') throw new Error('The code ran out. Make a new one.');
  }
  return null;
}
export async function joinWith(code: string): Promise<Arrived> {
  const r = await ask(`with?code=${encodeURIComponent(code)}`, await exportBackup(getProgress()));
  return takeIn(await readBackup(await r.text()));
}
