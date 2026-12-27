---
code: S-CORE-001
title: Instrument contract
type: CORE
status: implemented
summary: Every sound is a registered instrument plus parameters; one model drives rendering, validation, the editor and the agent.
refs:
  - core/instruments/model.ts
  - core/instruments/index.ts
  - core/instruments/chip.ts
  - core/instruments/drumkit.ts
  - core/instruments/sfx.ts
  - core/instruments/bass.ts
  - core/instruments/fm.ts
  - core/instruments/pluck.ts
  - core/instruments/pad.ts
  - core/instruments/organ.ts
  - core/instruments/kinds.ts
  - core/instruments/supersaw.ts
  - core/instruments/flute.ts
  - core/instruments/voice.ts
  - core/instruments/percussion.ts
  - core/instruments/noise.ts
  - core/instruments/piano.ts
  - core/instruments/brass.ts
  - core/instruments/string.ts
  - core/instruments/strings.ts
  - core/instruments/guitar.ts
  - core/instruments/bassguitar.ts
  - core/instruments/woodwind.ts
  - core/instruments/mallet.ts
  - core/instruments/timpani.ts
  - core/instruments/studiokit.ts
  - docs/instruments.md
related:
  - S-CORE-002
  - S-DATA-001
tests:
  - T-UNIT-001
  - T-UNIT-002
  - T-UNIT-003
  - T-UNIT-004
  - T-UNIT-005
  - T-UNIT-006
  - T-UNIT-020
  - T-UNIT-026
  - T-UNIT-027
---

## Intent

One model for every sound, so that a contributor adds an instrument in a single file and the songs, the editor, the validation and the agent's catalog all follow from it.

## Rules

- R1 When a sound names a registered synth instrument (S-CORE-003 covers the recorded family), the system shall render each note with that instrument's `render`, giving it the note's frequency, MIDI pitch, held duration in seconds, the sample rate and the note's parameters.
- R2 When a note's parameters omit a value, the system shall use the instrument's default for it.
- R3 When a synth note is returned, it shall be mono audio at the requested sample rate, last at least as long as the note is held, and end in silence (its last sample below 0.001 in magnitude) so that no click is heard.
- R4 When a synth note is returned, every sample shall be a finite number between -1 and 1, and its loudest sample shall be at least 0.05, so that it is audible.
- R5 When a parameter value is outside its range, not one of its options, or not a number, the system shall refuse the sound with an error naming the instrument and the parameter.
- R6 When a sound names an instrument that is not registered, the system shall refuse it with an error naming the instrument id.
- R7 When an instrument declares `pieces`, the note's MIDI pitch shall select the piece, and a pitch that is not a piece shall be refused.
- R8 When the instruments are listed, each shall name one `kind` from the closed list `KINDS` and each piece one kind from the closed list `PIECE_KINDS`, and every kind of `KINDS` shall have at least one instrument.
- R9 When a note of the `fm` instrument would put sidebands above the frequency the sample rate can hold, the system shall lower the modulation index so that they stay below it.
- R10 When a note of the `pluck` instrument is rendered, its pitch shall be within 5 cents of the note's frequency.

## Invariants

- I1 The same note rendered twice shall give identical samples: an instrument uses the seeded `random` it is given, never the global random source.
- I2 Two registered instruments shall never share an id.
- I3 No two pieces of an instrument shall share a MIDI pitch.

## Acceptance

- A1 (R1, R4) Given every registered instrument and each of its presets, When a note is rendered at several pitches, Then every sample is finite, between -1 and 1, and the peak is at least 0.05. [T-UNIT-001]
- A2 (R2) Given an instrument with a parameter that has a default, When a note is rendered without that parameter, Then the result equals the note rendered with the default given explicitly. [T-UNIT-002]
- A3 (R3) Given a note held for 0.2 s, When it is rendered, Then the buffer covers at least 0.2 s and its last sample is below 0.001 in magnitude. [T-UNIT-003]
- A4 (R5, R6) Given a sound with an unknown instrument id, a parameter out of range, a value that is not one of the options, and a value that is not a number, When it is checked, Then each is refused with an error naming the instrument and the parameter. [T-UNIT-004]
- A5 (R7) Given an instrument with `pieces`, When a note uses the pitch of a piece, Then that piece is rendered; When it uses any other pitch, Then it is refused. [T-UNIT-005]
- A6 (I1, I2) Given the registry, When the instruments are listed, Then their ids are unique; Given a note of an instrument that uses randomness, When it is rendered twice, Then the samples are identical. [T-UNIT-006]
- A7 (R8, I3) Given the registry, When the instruments are listed, Then every kind and piece kind is one of the closed lists, every kind has an instrument, and no instrument has two pieces at one pitch. [T-UNIT-020]
- A8 (R9) Given a high `fm` note whose modulation is deep enough to alias, When it is rendered, Then what folds back below 8 kHz stays 40 dB under the note's own frequency. [T-UNIT-026]
- A9 (R10) Given `pluck` notes from C2 to C8, When each is rendered, Then its measured pitch is within 5 cents of the note's frequency. [T-UNIT-027]

## Decisions

- D1 The Graft ships `chip`, `supersaw`, `flute`, `brass` and `woodwind` (lead), `bass` and `bassguitar` (bass), `fm`, `pluck`, `guitar`, `organ`, `piano` and `mallet` (chords), `pad`, `strings` and `voice` (pad), `drumkit` and `studiokit` (drums), `percussion` and `timpani` (percussion), `sfx` and `noise` (fx). Each is one file and one line in the registry; `string.ts` holds the plucked string they share.
- D2 Each instrument describes its own parameters (label, range or options, default), so the editor, the validator and the agent's catalog need no per-instrument code.
- D3 Volume, pan and echo belong to the track (S-CORE-002), not to the instrument.
- D4 An instrument's labels carry their own English and French text, so a contributor touches one file.
- D5 An instrument id is saved in songs and is never renamed; a removed parameter or a changed default would change old songs, so both are forbidden.
- D6 A kind is the part an instrument plays in a song (drums, percussion, bass, chords, lead, pad, fx): it is what the agent picks an engine by and what the editor groups by.
- D7 The realistic instruments are physical models (the modes of bars, heads and strings, the pulse of a reed through the resonances of the bore), never recorded samples; recorded instruments are a separate family whose SoundFont stays outside the Graft (S-CORE-003).

## Out of scope

- Pitch bend, per-note effects and instrument-level effects.
