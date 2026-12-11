---
name: strudel
description: Use when the user wants music, a beat, a melody or a track made, changed or remixed. Writes Strudel (live-coding) code, checks it, saves it as a track file and shows it in the chat player.
---

# Strudel music

Strudel is a pattern language for music written as JavaScript text. You cannot hear the result: say so, and let the user judge by ear.

## Workflow

1. Write the track as Strudel code (see [Syntax](#syntax)). Keep it under 20000 characters.
2. Save it in the chat folder as `<slug>.strudel.txt` (lowercase, words joined by `-`). The `.txt` ending is required: it is how the Music library finds tracks and how AFE shows them in Outputs.
3. Check it: `just strudel-check <file>`. It must print `"ok":true`. On `"ok":false` read `error`, fix the code, check again. Never show a track that did not pass.
4. Show it in the chat player. Run `sh .agents/skills/afe-modules/scripts/modules.sh` first: only use the block if `graft-music/player` is enabled with `chat-data-show`. Else tell the user to turn on "Music player" in Settings › Modules.

````
```afe:player
{"title": "Night Drive", "code": "stack(\n  s(\"bd*4\"),\n  note(\"g2 bb2\").s(\"sawtooth\")\n).cpm(120/4)", "cycles": 16}
```
````

   - `code` is the whole file, as a JSON string (escape `"` and newlines).
   - `cycles` (optional, whole number up to 64) is how long "Download WAV" renders; default 16.
5. Say in one line what the track is, and which sounds it needs (see [Sounds](#sounds)).

## Remix

A message that starts with "Remix my track" carries the track's path and its full code. Change something interesting, keep its character, save as a **new** file (`<slug>-remix.strudel.txt`), check, show it.

## Sounds

The player has three sound sources and the user picks one; the default is synths only (offline).

| Source | Works |
|---|---|
| Synths only | `sine`, `sawtooth`, `square`, `triangle`, `supersaw`, noise. No drums. |
| Small drum kit | the above plus `bd`, `sd`, `cp`, `hh`, `oh` |
| Full library (online) | everything above plus dirt-samples, drum machines (`.bank("RolandTR909")`) and `piano` |

When a track uses drums or samples, tell the user which source to pick. A sound from a source the user did not pick is silent or reported by the player as an error.

## Syntax

```js
s("bd*4, ~ cp ~ cp, hh*8")            // sounds: * repeat, ~ rest, , layers
note("c3 e3 g3 <c4 b3>")              // notes; <a b> alternates each cycle
n("0 2 4 7").scale("g:minor").s("sawtooth")   // scale degrees
stack(a, b, c)                        // play together;  cat(a, b)  one after another
note("c2*8").s("sawtooth").lpf(sine.range(300, 2000).slow(4))  // effects follow the sound
.gain(.8).pan(sine).delay(.4).room(.5).attack(.01).release(.2)
.cpm(130 / 4)                         // tempo: beats per minute / 4 for 4/4 music
n("0 [2 4]*2 <5 7>(3,8)").every(4, x => x.rev())   // [ ] groups, (3,8) euclidean rhythm
```

Structure a song with `cat`/`<>` or by `.slow(n)` layers. Keep one `stack` at the top level.

## Rules

- Never add `.scope()`, `.pianoroll()`, `.punchcard()`, `._` visualizers or `hush()`: the player draws its own visuals and controls playback.
- Never use `setcps` and `.cpm` together; pick `.cpm(...)`.
- No network, files or browser APIs in the code: it only builds patterns.
