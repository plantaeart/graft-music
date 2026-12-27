---
code: S-API-001
title: Music commands
type: API
status: implemented
summary: The commands the agent runs: list the instruments, check a file without hearing it, write a WAV.
refs:
  - .agents/skills/afe-music/scripts/music.ts
  - core/loudness.ts
  - .agents/skills/afe-music/SKILL.md
  - .agents/skills/afe-compose/scripts/score.ts
related:
  - S-CORE-001
  - S-CORE-002
  - S-DATA-001
tests:
  - T-CLI-001
  - T-CLI-002
  - T-CLI-003
  - T-CLI-004
  - T-CLI-005
  - T-CLI-006
  - T-CLI-007
  - T-CLI-009
  - T-UNIT-030
  - T-UNIT-031
  - T-UNIT-032
---

## Intent

The agent cannot hear, so it needs commands that tell it what sounds exist, whether a file is playable, and that write the audio to a file.

## Rules

- R1 `music-instruments` shall print one JSON object listing every registered instrument with its id, name, kind, parameters (range or options, default), pieces (pitch, name, kind) and presets, together with the lists of kinds and piece kinds, and exit 0.
- R2 `music-check <file>` shall print one JSON object on the last line with `ok`, `errors`, `warnings`, `seconds`, `peak` and, for each track, its name, its number of notes and whether it is silent.
- R3 `music-check` shall exit 0 when the file is a valid song or sound, 1 when it is not, and 2 when no file is given.
- R4 `music-check` shall warn about notes outside the song's scale (S-DATA-001 R5), tracks without notes, and a mix that had to be scaled down to avoid clipping (S-CORE-002 R7).
- R5 `music-render <file>` shall write the WAV next to the file with the same base name and `.wav`, or to the path given by `--out`, and print one JSON object with `ok`, `out`, `seconds` and `peak`.
- R6 When the file is not valid, `music-render` shall write nothing and exit 1.
- R7 `music-check` shall report the `loudness` of the file in LUFS (K-weighted and gated, ITU-R BS.1770) and of each track as it sits in the mix, `null` for silence, so that parts can be balanced without hearing them.
- R8 The composing helpers of `afe-compose` shall turn note text and drum grids into notes whose velocities follow the beat unless one is written, and refuse a line or a grid that does not fill its steps.
- R10 A command that renders a recorded song shall read the SoundFont from `GRAFT_MUSIC_SOUNDFONT`, else from `soundfont/MuseScore_General.sf3` in the file's folder or a parent, and without one shall report the error and write nothing.
- R9 The composing helpers shall write a song file only when the song is valid, and otherwise report its errors and write nothing.

## Acceptance

- A1 (R1) Given the registry, When `music-instruments` runs, Then its JSON lists every registered instrument with its kind, parameters and presets, and the lists of kinds. [T-CLI-001]
- A2 (R2, R3, R4) Given a valid song with a note outside its scale and an empty track, When `music-check` runs on it, Then it exits 0 and its JSON says `ok`, gives the duration and the peak, counts the notes of each track, marks the empty track silent and warns about the note. [T-CLI-002]
- A3 (R3) Given a broken file, then no file at all, When `music-check` runs, Then it exits 1 with the errors, then 2. [T-CLI-003]
- A4 (R5) Given a valid song, When `music-render` runs with and without `--out`, Then a WAV as long as the song exists at each place and the JSON names it. [T-CLI-004]
- A5 (R6) Given a broken file, When `music-render` runs, Then no WAV is written and the exit code is 1. [T-CLI-005]
- A6 (R4) Given one song per scale, When `music-check` runs on each, Then it exits 0, no note of the scale is reported, and a note outside it is. [T-CLI-006]
- A7 (R7) Given a full-scale 997 Hz sine in the left channel, When its loudness is measured, Then it is -3.01 LUFS; in both channels it is 3 LU more; silence has none. [T-UNIT-030]
- A8 (R7) Given a song with a track, the same track at half the volume and an empty track, When `music-check` runs, Then the second is about 6 LU quieter than the first, the empty one is `null`, and the file has a loudness. [T-CLI-007]
- A9 (R8) Given a note line with a rest, a chord and a written velocity, and a drum grid, When they are read, Then each note has its step, length, pitch and loudness, a downbeat is louder than a weak step, and a line of the wrong length is refused. [T-UNIT-031]
- A10 (R9) Given a valid then an invalid song, When each is written, Then the first file reads back with the same notes and the second is refused with no file. [T-UNIT-032]

- A11 (R10, R5) Given a recorded song, When `music-render` runs with a SoundFont and without one, Then the first writes the WAV and the credits, and the second exits 1 naming the SoundFont with no WAV. [T-CLI-009]

## Decisions

- D1 Synth songs need nothing installed; recorded songs need the Graft's one dependency (`bun install`) and the SoundFont.
- D2 The JSON goes on the last line, so that a person can read the lines before it.

## Out of scope

- Playing audio; rendering several files at once.
