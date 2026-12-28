---
code: S-OPS-001
title: Getting the SoundFont with its license
type: OPS
status: implemented
summary: One command downloads MuseScore General, checks it and keeps its license beside it and beside exports.
refs:
  - justfile
  - .agents/skills/afe-music/scripts/download-soundfont.ts
  - .agents/skills/afe-music/scripts/soundfont.ts
  - licenses/MuseScore_General_CREDITS.md
related:
  - S-CORE-003
  - S-API-001
tests:
  - T-UNIT-046
  - T-UNIT-063
---

## Intent

The user gets the SoundFont without hunting for it, and its copyright notices travel with every copy.

## Rules

- R1 `music-soundfont <folder>` shall write `soundfont/MuseScore_General.sf3` in that folder, with its license, its list of sample sources and its credits.
- R2 If the downloaded file does not match the expected checksum, then the system shall write nothing and exit 1.
- R3 When the file is already there and matches, the system shall not download it again.
- R4 When a recorded song is rendered to a file, the system shall write `MuseScore_General_CREDITS.md`, with the MIT license text, next to it.
- R5 When the download command is reached through a link, as in a chat that loaded the Graft, it shall run as it does directly.

## Acceptance

- A1 (R1, R2, R3) Given a source with the right bytes, then wrong bytes, When the install runs, Then the folder holds the SoundFont and its three notices; wrong bytes leave nothing; a second run does not fetch. [T-UNIT-046]
- A2 (R4) See S-API-001 A11. [T-UNIT-046]
- A3 (R5) Given the Graft behind a link, When the command runs with no folder, Then it prints its usage and exits 2. [T-UNIT-063]
