# Plan

The Graft is a small music maker for games and short pieces: the agent writes songs and sounds as files, the user arranges and edits them in the sidebar, and both get the same audio from the same renderer.

## Slices

| # | Slice | State |
|---|-------|-------|
| 1 | Sound core: instrument model, `chip`, `drumkit`, `sfx`, song and sound files, renderer, `music-instruments` / `music-check` / `music-render`, `afe-music` skill | done |
| 2 | More instruments (`bass`, `fm`, `pluck`, `pad`, `organ`), `docs/instruments.md` | done |
| 3 | Kinds, five more instruments (`supersaw`, `flute`, `voice`, `percussion`, `noise`), more kit pieces, more scales, the `afe-compose` skill | done |
| 4 | Better sounds: `piano`, `brass`, unison, sub and drive on `chip` and `bass`, an `fm` that does not alias, a `pluck` in tune to the top | done |
| 5 | Realistic sounds: reverb per track, 16 tracks, `strings`, `guitar`, `bassguitar`, `woodwind`, brass voices, `mallet`, `timpani`, `studiokit`, a better `piano` | done |
| 6 | Composing: track loudness in `music-check`, `handdrums`, the `afe-compose` skill with style recipes and score helpers | done |
| 7 | Recorded instruments (MuseScore General), families, SoundFont download and license | done |
| 8 | Track effects and rooms | done |
| 9 | In AFE: grant a folder, browse songs, play in a worker, chat player | done |
| 10 | Editor in the sidebar: piano roll, drum grid, timeline, instrument panel, undo, save, download | done |
| 11 | Remove Strudel; `afe.yaml` to AFE 0.58.0 | done |
| 12 | Composing checks: playable ranges, voicing, dynamics, arrangement, endings | done |

Known gaps: a `.sound.json` cannot be opened in the editor; no playhead in the grid; folder grants need the Graft added with `afe add` (AFE 0.58.0).

Each slice: spec (`specs/`), tests carrying its codes, code, `just check`.

## Decisions that hold for every slice

- **A song may loop or end.** `loop: true` wraps what rings past the last bar to the start; `loop: false` keeps it so the song ends by itself. Playback stops at the end of a song that does not loop, the editor's loop switch follows the song's `loop`, and the WAV of such a song includes the tail.
- **Default elements ship with the Graft:** the instruments of the registry. No default songs: `poc/songs/` holds proofs of concept the Graft does not use.
- **No default sound effects.** The agent makes a sound with an instrument and writes it as a `.sound.json`; the Graft ships none, and no sound designer.
- **One renderer for the browser and Node** (`core/`): no WebAudio in `core/`, no second implementation.
- **The SoundFont stays outside the Graft** and always travels with its license and credits.
- **The agent cannot hear.** Every sound change ends with a sound test page for the user; their notes are the tuning.
- **Sound test pages live outside the Graft:** AFE refuses a Graft folder over 50 MiB, and WAV files are far bigger.
