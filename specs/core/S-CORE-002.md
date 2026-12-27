---
code: S-CORE-002
title: Rendering a song to audio
type: CORE
status: implemented
summary: A validated song becomes stereo audio, identically in the browser and in Node, with loop, pan, echo, reverb and no clipping.
refs:
  - core/render.ts
related:
  - S-CORE-001
  - S-DATA-001
tests:
  - T-UNIT-007
  - T-UNIT-008
  - T-UNIT-009
  - T-UNIT-010
  - T-UNIT-011
  - T-UNIT-012
  - T-UNIT-028
  - T-UNIT-029
---

## Intent

The agent and the user must get the same sound from the same song file, whether it is played in the page or written to a WAV file by a command.

## Rules

- R1 When a song is rendered, a step shall last a sixteenth note (60 / bpm / 4 seconds), and a note shall start at the start of its pattern's bar plus its step.
- R2 The song's length shall be the longest track: the sum of the `steps` of the patterns in its `order`, an empty cell (`null`) counting 16 steps.
- R3 Each track shall be mixed with its `volume` (default 0.8), its `pan` (default 0, from -1 left to 1 right) and its `echo` (default 0).
- R4 When `echo` is above 0, each note shall be heard again 3 steps later at the `echo` level, and every repeat shall be quieter than the one before.
- R5 When `loop` is true, the audio that would fall after the end of the song shall be added to its beginning, and the output shall be exactly the song's length.
- R6 When `loop` is false, the audio that falls after the end shall be appended, so that the output is longer than the song.
- R7 When the mix peaks above 0.98, the whole output shall be scaled down by one factor so that its peak is 0.98.
- R8 When the audio is encoded as WAV, the file shall be RIFF/WAVE, 16-bit PCM, 2 channels, at the sample rate of the render.
- R9 When a track sets `reverb`, the system shall add the track's sound, diffused by one shared stereo room, at the level of `reverb` (0 to 1); a track without `reverb` is rendered as before.
- R10 The reverb tail shall follow the song's loop: wrapped to the start when `loop` is true, kept after the last bar when it is false, like the echo.

## Invariants

- I1 No rendered sample is outside -1 to 1: the audio never clips.
- I2 The same song rendered twice gives identical samples.

## Acceptance

- A1 (R1, R2) Given a 120 bpm song with one track whose order is `["a", "b"]`, pattern `a` of 16 steps and `b` of 8 steps, When it is rendered, Then the audio lasts 3 s and the note at step 0 of `b` starts at exactly 2 s. [T-UNIT-007]
- A2 (R3) Given a track panned fully left with no echo, When it is rendered, Then the right channel is silent and the left is not; Given a track at volume 0, Then both channels are silent. [T-UNIT-008]
- A3 (R4) Given one short note at step 0, When it is rendered with echo 0.5, Then the level 3 steps later is above 0 and below the level of the note; with echo 0, Then the same place is silent. [T-UNIT-009]
- A4 (R5, R6) Given a note that rings past the end of the song, When it is rendered with `loop` true, Then the output is exactly the song's length and its ringing is heard at the start; with `loop` false, Then the output is longer and silent at the start. [T-UNIT-010]
- A5 (R7, I1) Given eight tracks playing the same loud note at full volume, When the song is rendered, Then the peak is 0.98 and no sample is outside -1 to 1. [T-UNIT-011]
- A6 (R8, I2) Given a song, When it is rendered twice and encoded, Then both WAV files are byte-identical and the header says 16-bit, 2 channels, at the render's sample rate. [T-UNIT-012]
- A7 (R9) Given a track with one short note and no echo, When it is rendered with `reverb` 0.5, Then sound is still heard after the note has ended and the two channels differ; When it is rendered with `reverb` 0 and with the field absent, Then both renders are identical. [T-UNIT-028]
- A8 (R10) Given a song whose only note is in the second half of its last bar, When it is rendered with `reverb` 0.5 and `loop` true, Then the output is exactly the song's length and the reverb is heard before the note; with `loop` false, Then the output is longer and silent before the note. [T-UNIT-029]

## Decisions

- D1 Echo is a delay of 3 steps with a feedback of 0.35: one parameter is enough for game music.
- D2 Loudness is handled by scaling the whole song, never by a compressor, so that the timbre stays what the instrument produced.
- D3 The sample rate is 44100 unless the caller asks for another.
- D4 The room is one Freeverb-style algorithm shared by every track (eight combs and four all-passes per channel), so `reverb` is a send level and not a second mix.

## Out of scope

- Automation and swing; track effects are S-CORE-004.
