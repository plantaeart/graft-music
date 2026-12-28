# Changelog

All notable changes to this Graft. Versions are git tags (`v1.2.3`), newest section first.

## [Unreleased]

## [0.3.0] - 2026-12-28

### Added

- A timeline in the Music maker: each track is a line of blocks, with a button to repeat a block and one to add a track
- While a song plays: the position is shown, you can start from any bar or loop one block, mute or solo a track, and changes are heard at once
- A note is played when you put it in
- A help window that explains how to make a song
- A button that has the assistant download the sounds of the recorded instruments into your music folder
- Duplicate a block, or repeat the end of every track at once
- Ctrl+Z and Ctrl+Shift+Z, and arrow keys in the note grid

### Changed

- The Music maker fills the page, with its actions always visible; downloads and reload are in the ⋮ menu
- A new song starts on the synth piano, so it plays at once

### Fixed

- The note grid no longer jumps to another octave when you add a note, shows every note of a pattern and where each starts and ends
- A note you add is heard at once, even while a long song is being prepared, and Stop works during the preparation
- Every Play button says when a song is being prepared instead of seeming to do nothing
- A muted recorded instrument no longer asks for the SoundFont
- The song list shows titles, and accented letters stay in file names
- A song saved before you chose a music folder moves there at the next save
- Reloading the page or leaving with unsaved changes warns you
- You can clear the title to type a new one
- Removing a part of a track removes the selected one, not the last one
- Pressing Stop while a song is being prepared no longer lets it start
- The SoundFont download and the song review did nothing when the assistant ran them from a chat

## [0.2.1] - 2026-12-27

### Fixed

- The `afe-graft-publish` skill's publish plan no longer ends with a push to `main` and `git reset --hard`, which could destroy uncommitted work; it only reads the branch rules

## [0.2.0] - 2026-12-27

Breaking: Strudel is gone, so old `.strudel.txt` tracks no longer play.

### Added

- Music as JSON songs and sounds, with a renderer of its own and the `music-instruments`, `music-check`, `music-render` and `music-review` commands
- 23 synth instruments, 8-bit and game sounds included, with a reverb per track and up to 16 tracks
- 13 recorded instruments from the MuseScore General SoundFont, downloaded with its license by `just music-soundfont`
- Track effects and room choice
- A Music maker page: play, create and edit songs (notes, tracks, instruments, effects, undo), save them to a folder you choose, download WAV or JSON; a player in chat replies
- The `afe-music` and `afe-compose` skills: the agent writes songs, balances them by measured loudness and reviews them for clashes, unplayable parts and weak arrangements
- A README, contribution and security files, and CI

### Changed

- The license is MIT (it was AGPL-3.0, Strudel's license)

### Removed

- Strudel: its skill, player, sample drum kit and dependencies

## [0.1.2] - 2026-12-26

- A new `afe-graft-security` skill says how to write a Graft that passes AFE's safety check
- The skills helper runs the skills CLI at an exact version

## [0.1.1] - 2026-12-20

- Remove the compose file and the env example, AFE owns the deployment
- A version is now a git tag (`v0.1.1`): AFE installs and updates a Graft to a tag, and `afe graft publish` creates the next one.
