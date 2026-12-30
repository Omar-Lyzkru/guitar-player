# Guitar Player

Learn guitar like it's a game. Notes slide towards you, the neck shows which finger goes where, and your microphone tells the app whether you played it right.

It runs on your own computer in your browser. Windows and Linux both work.

## Start it

You need [Node.js](https://nodejs.org) 18 or newer. Nothing else to install.

- **Windows:** double-click `start.bat`. If Node.js is missing, it offers to install it.
- **Linux:** run `./start.sh` in a terminal.

The app opens at http://localhost:5151. Leave the black window open while you play. Use Chrome or Edge for the best microphone support.

## What's in it

- **Lessons.** A path of 29 steps in six chapters, from naming the strings to your first full song and a bit beyond. Each chapter ends with a gig. Already know some of it? Skip ahead.
- **Songs.** 22 built-in songs, from first-week melodies to Romanza. Search folk tunes online and play them straight away. Look up any other song and jump to its tab.
- **Add your own.** Guitar Pro, MusicXML and MIDI files, pasted text tab, or lyrics with chords.
- **From sound.** Give it a recording and it works out the chords, or writes every note as tab. The AI model runs on your computer, on the graphics chip if it can.
- **On stage.** Slow down without changing pitch, loop a few bars, speed up a little on each clean pass, or have it wait for each note.
- **Mic scoring.** Right notes, streaks, stars, early or late, and which bars to work on.
- **Training.** Tuner, chord-change trainer, note finder, metronome, and 8 drills.
- **The band.** Daily picks, quests, and 17 characters to unlock, plus your own figure.
- **Your own characters.** Copy a picture anywhere, open **The band** and press `Ctrl+V`. The app cuts out a plain background and puts them on stage. Pictures stay in your browser and are never uploaded.
- **Customize.** The cog changes nearly everything: your 3D guitar, your figure, colors, fonts, textures, stage, lights, note shapes, string colors, sounds, scoring, keys, and what's on the home screen. Start from 9 ready-made looks, press **Surprise me**, save your own, or swap look codes with a friend.

## Tips

- **Turn the app's guitar down when the mic is on**, or wear headphones. Otherwise the mic hears the app.
- If good notes score as late, open **Customize, Mic and backup** and press **Measure it** to set the mic delay.
- An acoustic guitar near the laptop mic is fine. An electric works through an amp or an audio interface.
- Songs and progress are saved in the browser on each computer. To move them, use **Save a backup** in the same place.
- Tuned down a half step, or using a capo? Set it under **Customize, Practice** and the app plays and listens to match.
- On an old computer, set **3D graphics** to Still and **Animation** to Less under **Colors and type**.

On stage: `Space` play, `←` `→` jump a bar, `-` `=` speed, `L` loop, `W` wait for me, `M` metronome, `Enter` got it, `Esc` back. You can change every key.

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
| `src/lib/path.ts` | The lesson path: chapters, steps, and what finishes them |
| `src/lib/game.ts` | Levels, quests, who unlocks when |
| `src/lib/look.ts` | Every setting in Customize. Add one here and its control appears |
| `src/components/Chibi.tsx` | The characters, drawn in code |
| `src/three/guitar.ts` | The 3D guitar |

## Thanks

[alphaTab](https://alphatab.net) (MPL-2.0) draws and plays the tab. [Basic Pitch](https://github.com/spotify/basic-pitch-ts) by Spotify (Apache-2.0) hears the notes. Folk tunes come from [The Session](https://thesession.org). [three.js](https://threejs.org) (MIT) draws the guitar. Fonts come from [Fontsource](https://fontsource.org) under the Open Font License or Apache License 2.0. The built-in tunes are traditional or out of copyright, plus two short originals.

The paintings are public domain images from [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection)'s Open Access collection: Vincent van Gogh, *Wheat Field with Cypresses*; Henri-Edmond Cross, *Landscape with Stars*; John Constable, *Salisbury Cathedral from the Bishop's Grounds*; Georges Seurat, *Circus Sideshow*; Vincent van Gogh, *Irises*; Katsushika Hokusai, *The Great Wave*; George Henry Durrie, *Red School House (Country Scene)*; Albert Bierstadt, *Sunrise on the Matterhorn*; Camille Pissarro, *The Boulevard Montmartre on a Winter Morning*; Barend Cornelis Koekkoek, *Winter Landscape, Holland*; Winslow Homer, *Northeaster*; Jacob van Ruisdael, *Wheat Fields*; Rosa Bonheur, *The Horse Fair*; Paul Cézanne, *The Card Players*; Johannes Vermeer, *Young Woman with a Lute*; Edgar Degas, *Dancers Practicing at the Barre*; Auguste Renoir, *Two Young Girls at the Piano*; Winslow Homer, *Moonlight, Wood Island Light*; George Inness, *Sunrise*; Claude Lorrain, *Sunrise*; Pieter Bruegel the Elder, *The Harvesters*; Édouard Manet, *The Spanish Singer*; Edgar Degas, *The Rehearsal of the Ballet Onstage*; Winslow Homer, *Camp Fire*; Aert van der Neer, *Sports on a Frozen River*.
