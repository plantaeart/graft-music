---
code: S-DATA-001
title: Song and sound files
type: DATA
status: implemented
summary: The JSON shapes of songs and sounds, their limits, and the errors reported when a file is broken.
refs:
  - core/song.ts
related:
  - S-CORE-001
  - S-CORE-002
  - S-API-001
tests:
  - T-UNIT-013
  - T-UNIT-014
  - T-UNIT-015
---

## Intent

One JSON shape for songs and one for sounds, checked on load, so that a broken file is reported with its location instead of playing badly or not at all.

## Rules

- R1 A song file shall hold `version` (1), `title`, `bpm`, `key`, `scale`, `loop`, `instruments`, `patterns` and `tracks`, and may hold `room`; a track may hold `effects` (S-CORE-004); a sound file shall hold `version` (1), `name`, `engine` and `params`.
- R2 When a file is parsed, the system shall fill the defaults: pattern `steps` 16, note velocity 0.8, track `volume` 0.8, `pan` 0, `echo` 0, `reverb` 0.
- R3 A note shall be `[step, length, pitch, velocity?]`, the first three whole numbers: `step` at least 0, `length` at least 1, `step + length` at most the pattern's `steps`, pitch 0 to 127, velocity 0 to 1.
- R4 The limits shall be: bpm 40 to 240; at most 16 instruments, 32 patterns, 256 notes per pattern, 16 tracks and 64 cells per track order; at most 1 MiB of text.
- R5 `key` shall be one of the twelve note names and `scale` one of `major`, `minor`, `majorPentatonic`, `minorPentatonic`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `harmonicMinor`, `blues`; instrument ids shall match `[a-z0-9-]{1,32}` and be unique; pattern names shall match `[a-z0-9]{1,8}`.
- R6 Every reference shall resolve: a track's `instrument` to an instrument of the song, an order cell to a pattern of the song or to null, an instrument's `engine` to a registered instrument (S-CORE-001).
- R7 When a file is not valid, the system shall return every problem found as `{ path, message }`, where `path` locates it in the file (for example `tracks[1].order[2]`), and shall not return a song or a sound.
- R8 An unknown key and a version other than 1 shall be refused, so that a typo is never silently ignored.

## Acceptance

- A1 (R1, R2, R3) Given a valid song file that omits every optional value, When it is parsed, Then the result holds the file's values and the defaults for everything omitted. [T-UNIT-013]
- A2 (R4, R5, R6, R7, R8) Given one file per broken case (bad JSON, unknown key, wrong version, bad bpm, unknown key or scale, duplicate instrument id, unknown engine, unknown instrument on a track, unknown pattern in an order, a note past the end of its pattern, a bad pitch, a velocity that is not a number, 17 tracks, a reverb out of range, over 1 MiB), When each is parsed, Then it is refused with an error at the right path. [T-UNIT-014]
- A3 (R1, R6, R7) Given a valid sound file and a sound file naming an unknown engine, When each is parsed, Then the first gives the sound and the second an error at `engine`. [T-UNIT-015]

## Decisions

- D1 A song carries its instruments in full (`engine` and `params`) instead of pointing at sound files, so that a song renders on its own, anywhere.
- D2 All problems are collected instead of stopping at the first one, so that the agent can fix a file in one pass.

## Out of scope

- Converting `.strudel.txt` tracks; file names and folder layout.
