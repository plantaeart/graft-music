---
code: S-CORE-004
title: Track effects and rooms
type: CORE
status: implemented
summary: A track may run effects and a song may choose its room; a song without them renders as before.
refs:
  - core/render.ts
  - core/effects.ts
related:
  - S-CORE-002
  - S-DATA-001
tests:
  - T-UNIT-043
  - T-UNIT-044
  - T-UNIT-045
---

## Intent

The same notes can sound close, far, worn or huge without a new instrument.

## Rules

- R1 A track may hold `effects`, at most 8, run in order on either family: `echo`, `chorus`, `wow`, `tremolo`, `low`, `high`, `drive`, `crush`, `reverb`.
- R2 When an effect omits a value, the system shall use its default; an unknown effect or a value out of range shall be refused with its path.
- R3 A song may set `room` to `small`, `hall`, `cathedral` or `plate` for the shared reverb; without it the room is the one used before.
- R4 What rings after the last note shall follow the song's loop, as the echo does.

## Acceptance

- A1 (R1, R4) Given a short note, When each effect is applied, Then the samples change and stay finite within -1 to 1, and an echo is heard after the note ends. [T-UNIT-043]
- A2 (R3) Given a note with reverb, When the room is `cathedral` or `small`, Then the first rings longer; with no room the render equals the previous one. [T-UNIT-044]
- A3 (R2) Given an unknown effect, a value out of range, 9 effects and an unknown room, When each is parsed, Then each is refused at its path. [T-UNIT-045]
