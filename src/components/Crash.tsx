import { Component, type ReactNode } from 'react';
import { exportBackup } from '../lib/library.ts';
import { getProgress } from '../lib/store.ts';

const save = async () => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await exportBackup(getProgress())), download: 'guitar-player-backup.json' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
/** Shown instead of a blank page if a screen breaks. */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page crash">
        <h1>That screen broke</h1>
        <p>Your songs and progress are still saved. Going back to the home screen should fix it.</p>
        <div className="row"><button className="btn big" onClick={() => { location.hash = '/home'; location.reload(); }}>Back to Home</button><button className="btn ghost" onClick={() => void save()}>Save a backup</button></div>
      </main>
    );
  }
}
