/** Is there a mic to play into? Without one the app hides the mic buttons and you rate yourself instead. */
import { useSyncExternalStore } from 'react';
import { getProgress, useProgress } from './store.ts';

let none = false;
const subs = new Set<() => void>();
async function look() {
  const m = navigator.mediaDevices;
  let now = !m?.enumerateDevices;
  // Browsers say that a mic exists before they've been allowed to use it.
  if (!now) try { now = !(await m.enumerateDevices()).some((d) => d.kind === 'audioinput'); } catch { now = false; }
  if (now !== none) { none = now; subs.forEach((f) => f()); }
}
if (typeof navigator !== 'undefined' && typeof window !== 'undefined') { void look(); navigator.mediaDevices?.addEventListener?.('devicechange', () => void look()); }

export const micless = () => none || getProgress().look.practice.nomic;
export function useNoMic() {
  const p = useProgress(), n = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => none);
  return n || p.look.practice.nomic;
}
