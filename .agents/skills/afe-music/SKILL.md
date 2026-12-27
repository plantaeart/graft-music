---
name: afe-music
description: Use when the user wants music, a beat, a melody, a sound effect or a track made, changed or remixed as song and sound files. Writes the JSON, checks it, renders a WAV, and says what it made.
license: MIT
compatibility: The commands need node 22.18 or later. Synth songs need nothing installed; recorded instruments need `just install` once and the MuseScore General SoundFont.
---

# Music as files

A song or a sound is a JSON file; the agent's commands check it and render it. You cannot hear the result: say so, and let the user judge by ear.

To make a song that is original and holds together, follow the `afe-compose` skill.

## Two families of instruments

- **synth** (`chip`, `drumkit`, `sfx`, `piano`, ...): calculated, nothing to install, 8-bit and game sounds included. Every parameter is editable.
- **recorded** (`rec-piano`, `rec-strings`, `rec-kit`, ...): the MuseScore General SoundFont. One parameter, `preset`, picks the sound; `just music-instruments` lists each with a description.

A song may mix them. Pick recorded for realistic instruments, synth for chip, electronic and sound effects.

The SoundFont (40 MB, MIT) is not in the Graft. If a command says there is none, ask the user where their music folder is, then run `just install` and `just music-soundfont <folder>`; it goes to `<folder>/soundfont/`, with its license. Commands look for it from the song's folder upwards, or at `GRAFT_MUSIC_SOUNDFONT`. A rendered recorded song gets `MuseScore_General_CREDITS.md` beside its WAV: tell the user to share it with the audio.

## Workflow

1. See what sounds exist: `just music-instruments`. Its JSON lists the kinds with their role, then every instrument with its kind, parameters (range or options, default), pieces (pitch, name, kind) and presets. Use only what it lists.
2. Write the file in the folder the user works in: `sounds/<slug>.sound.json` or `songs/<slug>.song.json` (lowercase, words joined by `-`).
3. Check it: `just music-check <file>`. The last stdout line is JSON and must say `"ok":true`. On `"ok":false` read `errors` (`path` and `message`), fix the file, check again. Read `warnings` too: pitches outside the scale, a track without notes, a mix that was scaled down. It also gives the `loudness` in LUFS of each track as it sits in the mix and of the whole: `afe-compose` says how to balance by it.
4. Render it: `just music-render <file>` writes `<slug>.wav` next to the file, or `--out <path>` for another place.
5. Say in one line what it is, how long it lasts and which instruments it uses, and give the path of the WAV.
6. In an AFE chat, also show a player: a fenced block `afe:player` holding `{"path": "songs/<slug>.song.json"}` (check the module is on, see `afe-modules`). The user can play it there, and open it in the Music maker page to edit it. After they saved changes, read the file again before changing it.

Never hand over a file that did not pass the check.

## Song file

```json
{
  "version": 1, "title": "Level 1", "bpm": 140, "key": "A", "scale": "minor", "loop": true,
  "instruments": [
    { "id": "lead", "engine": "chip", "params": { "wave": "pulse", "duty": 0.25, "vibratoDepth": 0.2 } },
    { "id": "bass", "engine": "chip", "params": { "wave": "triangle", "sustain": 0.6 } },
    { "id": "drums", "engine": "drumkit", "params": {} }
  ],
  "patterns": {
    "a": { "steps": 16, "notes": [[0, 2, 69], [2, 2, 72], [4, 2, 76], [6, 2, 72], [8, 2, 81], [10, 2, 79], [12, 4, 76]] },
    "b": { "steps": 16, "notes": [[0, 3, 45], [4, 3, 45], [8, 3, 48], [12, 3, 43]] },
    "d": { "steps": 16, "notes": [[0, 1, 36], [2, 1, 42], [4, 1, 38], [6, 1, 42], [8, 1, 36], [10, 1, 42], [12, 1, 38], [14, 1, 46]] }
  },
  "tracks": [
    { "instrument": "lead", "volume": 0.7, "order": ["a", "a", "a", "a"] },
    { "instrument": "bass", "volume": 0.9, "order": ["b", "b", "b", "b"] },
    { "instrument": "drums", "volume": 0.8, "echo": 0.1, "order": ["d", "d", "d", "d"] }
  ]
}
```

- A note is `[step, length, pitch, velocity?]`: a whole step, a length in steps, a MIDI pitch (60 is middle C), an optional loudness from 0 to 1 (0.8 by default).
- One step is a sixteenth note. A pattern's `steps` is its length (16 by default).
- A track's `order` lists one pattern name per cell, or `null` for a silent bar of 16 steps. The song lasts as long as its longest track.
- `loop: true` wraps what rings past the end back to the start: use it for game music that repeats.
- A track may set `volume` (0 to 1), `pan` (-1 left to 1 right), `echo` (0 to 1) and `reverb` (0 to 1: how much of the track goes into the one room that every track with reverb feeds).
- The song may set `room` (`small`, `hall`, `cathedral`, `plate`) for that shared reverb.
- A track may set `effects`, at most 8, run in order on either family: `echo` (seconds, feedback, wet), `chorus` (rate, depth, mix), `wow` (rate, depth), `tremolo` (rate, depth, spread), `low` / `high` (hz: cut above / below), `drive` (amount), `crush` (bits, hold), `reverb` (size, amount). Example: `"effects": [{ "type": "echo", "seconds": 0.34, "wet": 0.25 }]`. Omitted values take defaults. Many recorded presets already carry effects: do not add the same one twice.
- Limits: bpm 40 to 240, 16 tracks, 16 instruments, 32 patterns, 256 notes per pattern, 64 cells per order, 1 MiB per file.

## Sound file

```json
{ "version": 1, "name": "Coin", "engine": "sfx", "params": { "from": 988, "to": 1319, "seconds": 0.12 } }
```

To use a sound in a song, copy its `engine` and `params` into one of the song's `instruments`.

## Structure

A song does not have to loop.

- `loop: true` wraps what rings past the last bar back to the start: music that repeats, such as a game level.
- `loop: false` keeps it, so the song ends by itself. Give it an ending: a last bar where the drums stop and the other instruments hold their final chord.
- Build a longer song from sections (intro, verse, chorus, outro): each section is a few bars, a bar is one cell of a track's `order`, and a pattern is reused by repeating its name. A song holds up to 32 patterns.

## Rules

- The pitches of a melodic track stay in the song's key and scale (`major`, `minor`, `majorPentatonic`, `minorPentatonic`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `harmonicMinor`, `blues`).
- A drum or percussion track uses the MIDI pitches of its instrument's `pieces`; its checker does not expect a scale.
- An unknown key is an error: never add a key the checker does not know.
- A song is data only: no code, no network, no files.

## Remix

A request to remix a song carries its path. Keep its character, change something interesting, save it as a **new** file (`<slug>-remix.song.json`), check, render, hand over. Never overwrite the original.
