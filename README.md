# Guitar Player

Learn guitar in your browser. It shows you what to play, listens through your microphone, and tells you if you got it right. No microphone? It works without one too. Everything runs on your own computer.

## Start it on Windows

1. Install [Node.js](https://nodejs.org). Click the big download button and keep pressing Next.
2. On this page, press the green **Code** button, then **Download ZIP**.
3. Right-click the ZIP and choose **Extract All**.
4. Open the new folder and double-click **start.bat**. If Windows shows a warning, press **More info**, then **Run anyway**.

## Start it on Linux

1. Install Node.js. On Ubuntu or Mint: `sudo apt install nodejs`
2. On this page, press the green **Code** button, then **Download ZIP**, and unzip it.
3. Open a terminal in that folder and run `sh start.sh`

The app opens by itself at http://localhost:5151. Keep the black window open while you play. Close it when you're done.

## Your first five minutes

1. Press any key to go in.
2. Open **Training**, then the **Tuner**, and tune your guitar. When the browser asks, allow the microphone. Without one, the app plays each string and you match it.
3. Open **Lessons** and press **Start**.
4. After that, press **Start practice** on the home screen each day. It takes 10 minutes.

To play a song, open **Songs** and pick one. If it's too hard, press **Easy** under the song or slow it down.

## Add your own song

1. Get the song as a sound file, like an MP3.
2. Drag the file onto the app. After a few seconds, the chords are on the stage and the song plays along.
3. If the beat or a chord is wrong, press **Fix this tab** under the song.

The app works the chords out by listening, so expect some mistakes. If the song is one guitar on its own, **Fix this tab** can also write out every note.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| The page doesn't open | Go to http://localhost:5151 yourself. Check that the black window is still open. |
| It says Node.js is missing or too old | Get the newest one from [nodejs.org](https://nodejs.org), then start the app again. |
| It can't hear you | Click the icon left of the web address and allow the microphone. |
| I don't have a microphone | Nothing to do. The app hides the mic buttons, and you give yourself the stars. If you have one but don't want to use it, press the cog, open **Practice**, and turn on **I play without a mic**. |
| It scores notes you didn't play | It's hearing itself. Turn your speakers down or wear headphones. |
| Good notes count as late | Press the cog, open **Mic and backup**, and press **Measure it**. |
| It got a note wrong | Press **That was right**. |

## Good to know

- **Two computers:** press the cog and open **Mic and backup** on both. Press **Show a code** on one and **Type a code** on the other. They need to be on the same Wi-Fi.
- **Updating:** download the ZIP again, or run `git pull` if you use git. Your progress is kept in your browser, so always use the same browser.
- **Your songs:** anything you add stays on your computer and is never uploaded.

[Credits and licenses](CREDITS.md) · [Changing the code](DEVELOPING.md)
