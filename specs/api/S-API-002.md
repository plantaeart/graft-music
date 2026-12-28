---
code: S-API-002
title: Composing aids
type: API
status: implemented
summary: Helpers that voice chords, move a motif, balance a mix, and a review that finds what would sound wrong.
refs:
  - .agents/skills/afe-compose/SKILL.md
  - .agents/skills/afe-compose/scripts/review.ts
  - .agents/skills/afe-compose/scripts/score.ts
related:
  - S-API-001
tests:
  - T-UNIT-033
  - T-UNIT-034
  - T-UNIT-035
  - T-UNIT-036
  - T-UNIT-037
  - T-UNIT-038
  - T-CLI-008
  - T-CLI-010
  - T-UNIT-051
  - T-UNIT-052
  - T-UNIT-053
  - T-UNIT-054
---

## Intent

The agent cannot hear. The mistakes that make a generated song sound wrong or aimless can partly be prevented when it is written, and found by reading it.

## Rules

- R1 When given chord names and lengths, the chord helper shall return each chord's notes between E3 and C5, without the root when the chord has more than four notes, and refuse an unknown name or a line that does not fill its steps.
- R2 The chord helper shall voice each chord so that its voices move as little as possible from the chord before, without two voices a semitone apart when another voicing exists.
- R3 The move helper shall return a line delayed by a number of steps and raised or lowered by degrees of the key's scale, a note outside the scale keeping its distance from the degree below.
- R4 The balance helper shall set the track volumes so that the parts sit at the loudness of their roles relative to each other, without clipping, and refuse a track whose instrument has no role.
- R5 The review shall report, with its bar, two pitched notes a minor second or minor ninth apart that sound together for a beat or more.
- R6 The review shall report, with its bar, a lead note of a beat or more, starting on a beat, that the accompaniment does not play in that half bar and that does not move by a step or less to the next note.
- R7 The review shall report, with its bar, two notes sounding together for two steps or more whose lower one is under the low limit of their interval (a second turns to mud under E3, a third under C3, a fifth only under A#1).
- R8 The review shall report a lead that goes more than four bars without a rest, spans more than 19 semitones, or repeats no bar rhythm in four bars or more.
- R10 The review shall report, with its bar, a note of a recorded sound outside the range its real instrument plays.
- R11 The review shall report, with its bar, a recorded solo wind or brass sound playing two notes at once.
- R12 The review shall report, with its bar, a drum step that needs more than two hands, or an open and a closed hat together.
- R13 The review shall report a part of 8 notes or more that all have nearly one velocity, except pads, effects, chip and organ-like sounds.
- R14 The review shall report a song of 16 bars or more, with three parts or more, in which every part plays in every bar.
- R15 The review shall report drums that repeat one bar more than four times in a row.
- R16 The review shall report a song that does not loop and whose lead or bass ends outside the home chord.
- R17 The review shall report a chord or pad part that sounds at or above the melody for more than a quarter of the melody's time.
- R9 The review command shall take the lead instruments from `--lead` (by default those whose id starts with `lead`), print the findings and one JSON object, and exit 0, or 1 for an invalid file and 2 without a file.

## Acceptance

- A1 (R1) Given triads, seventh and ninth chords, When they are voiced, Then each has its pitch classes in range, the ninth chord without its root, and an unknown name or a short line is refused. [T-UNIT-033]
- A2 (R2) Given the progression C F G C, When it is voiced, Then no voice moves more than a major third between chords. [T-UNIT-034]
- A3 (R3) Given a line with a note outside the scale, When it is moved up a degree and a bar later, Then every note has its new pitch and step. [T-UNIT-035]
- A4 (R4) Given a lead and a chord part, When they are balanced, Then the lead is about 5 LU louder, nothing clips, and a part without a role is refused. [T-UNIT-036]
- A5 (R5, R6, R7) Given one song per mistake and one without, When each is reviewed, Then the mistake is reported with its bar and the clean song has no finding. [T-UNIT-037]
- A6 (R8) Given a lead that never rests, one that spans two octaves and one whose bars all differ, When each is reviewed, Then each is reported. [T-UNIT-038]
- A7 (R9) Given a valid song, an invalid one and no file, When the command runs, Then it prints the findings and exits 0, 1 and 2. [T-CLI-008]
- A12 (R9) Given the Graft behind a link, When the command runs with no file, Then it still exits 2. [T-CLI-010]

- A8 (R10, R11) Given a recorded flute below its range and playing two notes at once, and a piano doing both, When reviewed, Then only the flute is reported. [T-UNIT-051]
- A9 (R12, R15) Given a kit with three hands on one step, open and closed hat together and five identical bars, When reviewed, Then each is reported. [T-UNIT-052]
- A10 (R13, R14) Given a part whose notes all have one loudness and a long song where nothing ever drops out, When reviewed, Then each is reported, and a pad at one loudness is not. [T-UNIT-053]
- A11 (R16, R17) Given a song that stops on a note outside the home chord and a chord part above the melody, When reviewed, Then each is reported, and a loop is not asked to end. [T-UNIT-054]

## Decisions

- D1 The findings are advice and never fail a check: a dissonance can be meant.
- D2 The song format does not say which part leads, so the caller names it.

## Out of scope

- Judging whether a melody is good; microtiming.
