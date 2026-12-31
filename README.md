# Guitar Player

Learn guitar like it's a game. Notes slide towards you, the neck shows which finger goes where, and your microphone tells the app whether you played it right.

It runs on your own computer in your browser. Windows and Linux both work.

## Start it

You need [Node.js](https://nodejs.org) 18 or newer. Nothing else to install.

- **Windows:** double-click `start.bat`. If Node.js is missing, it offers to install it.
- **Linux:** run `./start.sh` in a terminal.

The app opens at http://localhost:5151. Leave the black window open while you play. Use Chrome or Edge for the best microphone support.

## What's in it

- **Lessons.** A path of 38 steps in seven chapters, from naming the strings to your first full song, then hammer-ons, slides and bends. Strumming and ear training come in along the way. Each chapter ends with a gig. Already know some of it? Skip ahead.
- **10-minute practice.** One button on the home screen: a mix of warming up, strumming or ear training (whichever is further behind) and the bars you had trouble with last time, then a song you like.
- **Songs.** 22 built-in songs, from first-week melodies to Romanza. Search folk tunes online and play them straight away. Look up any other song and jump to its tab.
- **Add your own.** Guitar Pro, MusicXML and MIDI files, pasted text tab, or lyrics with chords.
- **From sound.** Give it a recording and it works out the chords, or writes every note as tab. The AI model runs on your computer, on the graphics chip if it can.
- **Easy, Medium, Full.** Every song comes in three versions, including ones you add. The easier ones have fewer notes and smaller chords, and suggest a capo when it helps. Play one well and the app offers the next.
- **On stage.** Slow down without changing pitch, loop a few bars, speed up a little on each clean pass, or have it wait for each note.
- **Mic scoring.** Right notes, streaks, stars, early or late, and what went wrong: “That was fret 3. It’s fret 2.” If the app got it wrong, press **That was right**: your score is fixed and three seconds of sound are kept on your computer, so the listening can be improved.
- **Hear yourself back.** Press **Record** and every take is kept. Play today’s against an old one and swap between them at the same spot in the song.
- **Training.** Tuner, chord-change trainer, strumming trainer (do you rush or drag?), ear training, technique trainer (hammer-ons, pull-offs, slides, palm muting, bends, vibrato), note finder, metronome, and 11 drills.
- **My progress.** Minutes each week, accuracy on each song over time, chord changes a minute, strumming, ears, techniques, and the bars that still need work. Press the flame at the top.
- **The band.** Daily picks, quests, and 17 cats to unlock, plus your own character.
- **Your own characters.** Copy a picture anywhere, open **The band** and press `Ctrl+V`. The app cuts out a plain background and puts them on stage. A `.guitarpack` file adds several at once: drop it on the window. Pictures stay in your browser and are never uploaded.
- **Customize.** The cog changes nearly everything: your 3D guitar, your character, the band's sticker edges and dance moves, colors, fonts, textures, stage, lights, note shapes, string colors, sounds, scoring, keys, and what's on the home screen. Start from 9 ready-made looks, press **Surprise me**, save your own, or swap look codes with a friend.

## Tips

- **Turn the app's guitar down when the mic is on**, or wear headphones. Otherwise the mic hears the app.
- If good notes score as late, open **Customize, Mic and backup** and press **Measure it** to set the mic delay.
- An acoustic guitar near the laptop mic is fine. An electric works through an amp or an audio interface.
- Songs and progress are saved in the browser on each computer. To put two computers together, open **Customize, Mic and backup** on both. Press **Show a code** on one and **Type a code** on the other. Both need to be on the same home Wi-Fi. If Windows asks about Node.js, allow it on private networks. No Wi-Fi? Save a backup file and load it on the other one. Joining never deletes anything and never counts anything twice.
- The mic can’t catch everything. In a full strum it only sometimes hears that one string was quiet, and it can’t always tell a hammer-on from a second pick.
- The strumming trainer hears when you strum, not whether it was a down or an up.
- Recordings stay in the browser you made them in. They aren’t in the backup file and don’t move when you join two computers, so press **Save** on the ones you want to keep.
- Tuned down a half step, or using a capo? Set it under **Customize, Practice** and the app plays and listens to match.
- On an old computer, set **3D graphics** to Still and **Animation** to Less under **Colors and type**.

On stage: `Space` play, `←` `→` jump a bar, `-` `=` speed, `L` loop, `W` wait for me, `M` metronome, `Enter` got it, `Esc` back. You can change every key.

## Your songs stay yours

This repository holds no copyrighted songs. The built-in tunes are traditional, out of copyright, or written for this app. Anything you add (tabs, recordings, pictures) stays in your browser. It's never uploaded and never part of this repository, and common song and backup files are ignored by git so they don't get in by accident. Only add music you're allowed to use, and don't share backups that hold other people's songs.

Joining two computers sends your songs and progress straight from one to the other over your home network, only when you ask, with a code that works once. It isn't encrypted, so use it on Wi-Fi you trust.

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
| `src/lib/coach.ts` | Mistakes in words, weak bars, and the daily practice plan |
| `src/lib/moves.ts` | Listening for bends, slides and other techniques |
| `src/lib/easy.ts` | Easy and medium versions of any tab |
| `src/lib/strum.ts`, `ear.ts` | Strumming patterns and timing, ear training |
| `src/lib/takes.ts` | Your recordings and the sounds marked “That was right” |
| `scripts/hear-clips.mjs` | Plays a file of those sounds back through the listener: `npm run hear -- file.json` |
| `src/lib/merge.ts`, `join.ts` | Putting two computers' progress together |
| `src/lib/music.ts` | Choosing strings, frets and fingers |
| `src/lib/transcribe.ts` | Recording to tab |
| `src/lib/songs.ts` | The songbook. Add songs here |
| `src/lib/path.ts` | The lesson path: chapters, steps, and what finishes them |
| `src/lib/game.ts` | Levels, quests, who unlocks when |
| `src/lib/look.ts` | Every setting in Customize. Add one here and its control appears |
| `src/lib/cats.ts` | Who the cats are and who photographed them. The pictures are in `public/cats` and `public/sleeves` |
| `src/three/guitar.ts` | The 3D guitar |

## Thanks

[alphaTab](https://alphatab.net) (MPL-2.0) draws and plays the tab. [Basic Pitch](https://github.com/spotify/basic-pitch-ts) by Spotify (Apache-2.0) hears the notes. Folk tunes come from [The Session](https://thesession.org). Song names come from Apple’s music search, or [MusicBrainz](https://musicbrainz.org) when that is busy. [three.js](https://threejs.org) (MIT) draws the guitar. Fonts come from [Fontsource](https://fontsource.org) under the Open Font License or Apache License 2.0. The built-in tunes are traditional or out of copyright, plus a few short originals and drills written for this app. Full license texts are in [`dist/licenses.txt`](dist/licenses.txt).

The paintings are public domain images from [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection)'s Open Access collection: Vincent van Gogh, *Wheat Field with Cypresses*; Henri-Edmond Cross, *Landscape with Stars*; John Constable, *Salisbury Cathedral from the Bishop's Grounds*; Georges Seurat, *Circus Sideshow*; Vincent van Gogh, *Irises*; Katsushika Hokusai, *The Great Wave*; George Henry Durrie, *Red School House (Country Scene)*; Albert Bierstadt, *Sunrise on the Matterhorn*; Camille Pissarro, *The Boulevard Montmartre on a Winter Morning*; Barend Cornelis Koekkoek, *Winter Landscape, Holland*; Winslow Homer, *Northeaster*; Jacob van Ruisdael, *Wheat Fields*; Rosa Bonheur, *The Horse Fair*; Paul Cézanne, *The Card Players*; Johannes Vermeer, *Young Woman with a Lute*; Edgar Degas, *Dancers Practicing at the Barre*; Auguste Renoir, *Two Young Girls at the Piano*; Winslow Homer, *Moonlight, Wood Island Light*; George Inness, *Sunrise*; Claude Lorrain, *Sunrise*; Pieter Bruegel the Elder, *The Harvesters*; Édouard Manet, *The Spanish Singer*; Edgar Degas, *The Rehearsal of the Ballet Onstage*; Winslow Homer, *Camp Fire*; Aert van der Neer, *Sports on a Frozen River*; Winslow Homer, *Fire-Works on the Night of the Fourth of July*; Giovanni Battista Piranesi, *The Well* from *Imaginary Prisons*; Utagawa Hiroshige, *Fireworks at Ryōgoku Bridge*; Karl Friedrich Thiele after Karl Friedrich Schinkel, *The Hall of Stars in the Palace of the Queen of the Night*.

The cats are real, from photos shared on Flickr under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Backgrounds were removed for the band, and photos were cropped for the record sleeves: [Harry the Cat](https://www.flickr.com/photos/joerobb/6128208454) by Joe Robb, [That's Mister Magnus to you!](https://www.flickr.com/photos/jeff83180/2257612694) by Jeff B, [angry felicity](https://www.flickr.com/photos/scjn/3587214600) by ~Pawsitive~Candie\_N, [Get up! I'm hungry #cat #cats #catcontent #catstagram #catsofinstagram #instacat #ilovemycat #blackcat #blackcats #tomcat #blackcatsofinstagram #meow #katze #katzencontent](https://www.flickr.com/photos/sebbe_munich/16008377021) by Sebastian Sälzle, [Meow, NYC 11/19/07 - 7 of 8](https://www.flickr.com/photos/goodrob13/2481215327) by Rob DiCaterino, [The Grumpiest Cat Alive](https://www.flickr.com/photos/jonnykeelty/462802956) by Jonathan Keelty, [Flash to the ceiling gets rid of the "Red Eye".](https://www.flickr.com/photos/jkirkhart35/11335325886) by Jerry Kirkhart, [Do You Mean Me?](https://www.flickr.com/photos/12453467@N00/230031010) by tata\_aka\_T, [Sad Cat](https://www.flickr.com/photos/nickellis74/3800538245) by Nick Ellis, [Ösp - súkkulaði brún, æðisleg augu!](https://www.flickr.com/photos/24710622@N05/3354715306) by Elma, [Frankie the goofball! #cat #funny #cute #love #2014 #summer](https://www.flickr.com/photos/50284651@N05/14561747989) by Ulyana Gazdick, [Get the cat!](https://www.flickr.com/photos/greencolander/4299692892) by Michelle Tribe, [crazy jake kitten](https://www.flickr.com/photos/monica_r/8705176351) by Monica R., [Spindle the Catloaf](https://www.flickr.com/photos/mary-lynn/3024186772) by Mary-Lynn, [Cat-TakeThat!Hey=)](https://www.flickr.com/photos/jeicy-1/5197029678) by jeici1, [菇嚕嚕：什麼!?中華棒球輸了!?(驚!)](https://www.flickr.com/photos/enixii/2764243957) by chia ying Yang, [Pretty Fat Cat at Ueno Park](https://www.flickr.com/photos/andrewchan/4418314005) by Andrew Chan, [Fat Cat](https://www.flickr.com/photos/chefranden/379812106) by Randen Pederson, [ADOPTED! Sassy](https://www.flickr.com/photos/arascats/405688328) by Rocky Mountain Feline Rescue (formerly known as Animal Rescue and Adpotion Society), [Two Legged Cat?](https://www.flickr.com/photos/supernan/788867186) by Supernan, [Meowski the cat](https://www.flickr.com/photos/flikr/8962383484) by flikr, [o hai. whats going on in this thread guys?](https://www.flickr.com/photos/cyan2004/3302235667) by rmfd, [Firsalar the fluffy cat loves to sit in boxes](https://www.flickr.com/photos/69302634@N02/9651665312) by Helena Jacoba, [Laughing kitty](https://www.flickr.com/photos/8593364@N06/3486527133) by k4dordy, [Fat Cat](https://www.flickr.com/photos/aldenchadwick/18891846160) by Alden Chadwick, [Cat yawn](https://www.flickr.com/photos/expose_switch/6776976583) by Sergio Vassio Photography, [Cat in the Box](https://www.flickr.com/photos/ampm/3481540472) by admiller, [Fat White Cat](https://www.flickr.com/photos/dq090702/2800803306) by brokinhrt2, [Mon chat en plein agility!](https://www.flickr.com/photos/torres-puy/8395464742) by Nicolas Torres - Puy Virginie, [The Cat in the Hat](https://www.flickr.com/photos/firepile/453021297) by Robin Zebrowski, [Cat in Pumpkin Hat](https://www.flickr.com/photos/petsadviser-pix/8126559828) by Petful, [cat hat](https://www.flickr.com/photos/chatblanc1/5211883010) by Sandy Schultz, [Mamma in a Box!](https://www.flickr.com/photos/makoto-suzuki/8732019243) by Adriano Makoto Suzuki, [Miauuu!](https://www.flickr.com/photos/ma1974/386548815) by Ma1974, [sweet pea the kitten: "I'm so cute!"](https://www.flickr.com/photos/monica_r/8706297976) by Monica R., [Happy Caturday !](https://www.flickr.com/photos/trishhamme/15981111284) by Trish Hamme, [Fat Cat](https://www.flickr.com/photos/dq090702/2837577272) by brokinhrt2, [Cat Tongue](https://www.flickr.com/photos/8106459@N07/2097169416) by David~O.
