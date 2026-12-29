# Guitar Player

Learn guitar like it's a game. Notes slide towards you, the neck shows which finger goes where, and your microphone tells the app whether you played it right.

It runs on your own computer in your browser. Windows and Linux both work.

## Start it

You need [Node.js](https://nodejs.org) 18 or newer. Nothing else to install.

- **Windows:** double-click `start.bat`. If Node.js is missing, it offers to install it.
- **Linux:** run `./start.sh` in a terminal.

The app opens at http://localhost:5151. Leave the black window open while you play. Use Chrome or Edge for the best microphone support.

## What's in it

- **Songs.** 22 built-in songs, from first-week melodies to Romanza. Search folk tunes online and play them straight away. Look up any other song and jump to its tab.
- **Add your own.** Guitar Pro, MusicXML and MIDI files, pasted text tab, or lyrics with chords.
- **From sound.** Give it a recording and it works out the chords, or writes every note as tab. The AI model runs on your computer, on the graphics chip if it can.
- **On stage.** Slow down without changing pitch, loop a few bars, speed up a little on each clean pass, or have it wait for each note.
- **Mic scoring.** Right notes, streaks, stars, early or late, and which bars to work on.
- **Training.** Tuner, chord-change trainer, note finder, metronome, and 8 drills.
- **The band.** Daily picks, quests, and 16 figures to unlock.

## Tips

- **Turn the app's guitar down when the mic is on**, or wear headphones. Otherwise the mic hears the app.
- If good notes score as late, open Settings and press **Measure it** to set the mic delay.
- An acoustic guitar near the laptop mic is fine. An electric works through an amp or an audio interface.
- Songs and progress are saved in the browser on each computer. To move them, use **Save a backup** in Settings.

On stage: `Space` play, `←` `→` jump a bar, `-` `=` speed, `L` loop, `W` wait for me, `M` metronome, `Enter` got it, `Esc` back.

## Changing the code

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
| `src/lib/music.ts` | Choosing strings, frets and fingers |
| `src/lib/transcribe.ts` | Recording to tab |
| `src/lib/songs.ts` | The songbook. Add songs here |
| `src/lib/game.ts` | Levels, quests, figures |

## Thanks

[alphaTab](https://alphatab.net) (MPL-2.0) draws and plays the tab. [Basic Pitch](https://github.com/spotify/basic-pitch-ts) by Spotify (Apache-2.0) hears the notes. Folk tunes come from [The Session](https://thesession.org). Fonts are Shrikhand and Archivo (OFL). The built-in tunes are traditional or out of copyright, plus two short originals.
