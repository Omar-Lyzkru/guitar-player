/** What went wrong with the mic, and a way on for people who haven't got one. */
import { setProgress } from '../lib/store.ts';

const without = () => setProgress((p) => ({ look: { ...p.look, practice: { ...p.look.practice, nomic: true } } }));
export function MicError({ text, again, off }: { text: string; again?: () => void; /** Clears the message */ off?: () => void }) {
  return (
    <div className="mic-error" role="alert"><p className="err">{text}</p>
      {again && <button className="btn small" onClick={again}>Try again</button>}
      <button className="btn ghost small" onClick={() => { without(); off?.(); }}>I don’t have a mic</button></div>
  );
}
