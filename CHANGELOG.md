# Changelog

All notable changes to this Graft. Versions are git tags (`v1.2.3`), newest section first.

## [Unreleased]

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
