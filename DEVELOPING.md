# Changing the code

```bash
npm install
npm run dev     # live version at http://localhost:5151 (run "PORT=5152 NO_OPEN=1 node server.mjs" beside it for online search)
npm test
npm run build   # rebuilds dist/, which is what start.bat and start.sh serve
```

`dist/` is kept in the repository on purpose, so the app starts without a build step.

| Where | What |
| --- | --- |
| `src/lib/player.ts` | Playback and the clock everything follows |
| `src/lib/judge.ts`, `mic.ts`, `pitch.ts` | Listening and scoring |
| `src/lib/coach.ts` | Mistakes in words, weak bars, and the daily practice plan |
| `src/lib/moves.ts` | Listening for bends, slides and other techniques |
| `src/lib/easy.ts` | Easy and medium versions of any tab |
| `src/lib/strum.ts`, `ear.ts` | Strumming patterns and timing, ear training |
| `src/lib/takes.ts` | Your recordings and the sounds marked “That was right” |
| `scripts/hear-clips.mjs` | Plays a file of those sounds back through the listener: `npm run hear -- file.json` |
| `src/lib/merge.ts`, `join.ts` | Putting two computers' progress together |
| `src/lib/music.ts` | Choosing strings, frets and fingers |
| `src/lib/transcribe.ts` | Recording to tab |
| `src/lib/analyse.ts` | Beats, bars and chords in a whole song |
| `src/lib/nomic.ts` | Whether there's a mic to use |
| `src/lib/songs.ts` | The songbook. Add songs here |
| `src/lib/path.ts` | The lesson path: chapters, steps, and what finishes them |
| `src/lib/game.ts` | Levels, quests, who unlocks when |
| `src/lib/look.ts` | Every setting in Customize. Add one here and its control appears |
| `src/lib/cats.ts` | Who the cats are and who photographed them. The pictures are in `public/cats` and `public/sleeves` |
| `src/three/guitar.ts` | The 3D guitar |

No copyrighted songs in this repository: the built-in tunes are traditional, out of copyright, or written for this app. Songs people add stay in their browser.
