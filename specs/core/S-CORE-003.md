---
code: S-CORE-003
title: Recorded instruments
type: CORE
status: implemented
summary: A second family of instruments plays MuseScore General; synth instruments and songs are unchanged.
refs:
  - core/render.ts
  - core/recorded.ts
  - core/instruments/recorded.ts
related:
  - S-CORE-001
  - S-CORE-002
  - S-CORE-004
tests:
  - T-UNIT-039
  - T-UNIT-040
  - T-UNIT-041
  - T-UNIT-042
---

## Intent

Real piano, strings, drums and winds, next to the calculated sounds, in the same songs, editor and commands.

## Rules

- R1 Every instrument shall belong to one family, `synth` or `recorded`, and keep one kind of `KINDS`.
- R2 A recorded instrument shall have one parameter, `preset`, naming one of its recipes: a SoundFont program with an optional second layer, transposition and effects.
- R3 When a recorded track is rendered, the system shall play its notes with their pitch, length and velocity through the SoundFont, then apply the recipe, the track's volume, pan, effects, echo and reverb.
- R4 A recorded drum or percussion instrument shall use General MIDI piece pitches, and a pitch that is not one of its pieces shall be refused.
- R5 If a song needs a recorded instrument and no SoundFont is given, then the system shall refuse it with an error naming the instrument, and shall not fall back to a synth.

## Invariants

- I1 The same song and SoundFont rendered twice give identical samples.

## Acceptance

- A1 (R1, R2) Given the registry and a SoundFont, When every preset of every recorded instrument plays a note, Then each has a family, a kind and a `preset` choice, and each is audible and within -1 to 1. [T-UNIT-039]
- A2 (R3) Given one recorded note, When it is panned fully left, muted, or played at a lower velocity, Then the right channel is silent, both are silent, or it is quieter. [T-UNIT-040]
- A3 (R4, R5) Given no SoundFont, then a pitch that is not a piece, When the song is rendered, Then it is refused with a message naming the instrument. [T-UNIT-041]
- A4 (I1) Given a song mixing a synth and a recorded track, When it is rendered twice, Then the samples are identical and both parts are heard. [T-UNIT-042]

## Decisions

- D1 Recorded instruments render a whole track, because a SoundFont voice needs each note's velocity, stereo and release.
- D2 The renderer receives a player, so that core code stays free of files and a synth-only song needs nothing installed.
- D3 The SoundFont is never stored in the Graft: AFE refuses a Graft over 50 MiB.

## Out of scope

- Other SoundFonts, user samples, editing a SoundFont.
