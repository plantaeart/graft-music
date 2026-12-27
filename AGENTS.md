# graft-music

What this repo does: the agent writes music as JSON songs and sounds, checks them, renders them to WAV and shows them in AFE, where the user plays and edits them. Two instrument families: our synths and the recorded MuseScore General SoundFont (not stored here). Licensed MIT; `licenses/` holds the third-party notices.

This folder is a **Graft**: its agent part (skills, tools, `justfile` recipes) is what a chat loads; its UI part is the `afe.yaml` that Agent-For-Everyone (AFE) shows to users.

- Start with `just context`: repo snapshot (environment, skills, recipes).
- Use `just` recipes (`just` lists them) instead of running scripts by hand when a recipe exists.
- When you ask the user to choose between options, use the question tool: one call per round, recommended option first. Never invent data, credentials or file contents the user has to provide.
- Third-party skills (skills.sh) are managed with `just skills-add`, `just skills-update` and `just skills-install`; never edit them by hand.

## Music files

A song (`songs/<slug>.song.json`) or a sound (`sounds/<slug>.sound.json`) is JSON: the agent writes it, `just music-check` checks it and `just music-render` writes its WAV. `just music-instruments` lists the instruments; the `afe-music` skill says how to write a file, `afe-compose` how to make it good. Recorded instruments need `just install` and `just music-soundfont <folder>` once. The code is in `core/` (one file per synth instrument in `core/instruments/`, the recorded sounds in `core/instruments/recorded.ts`, see `docs/instruments.md`), what it must do is in `specs/` (`just spec check`, run by `just check`). `poc/` holds proof-of-concept songs the Graft does not use (`poc/recorded/` and `poc/composed/` carry the SoundFont credits): never copy from them. `docs/plan.md` says what comes next.

## UI part

- `afe.yaml`: the Graft settings: `title`, `logo`, `icon`, `version`, `description`, `builtins` (AFE's own modules on/off) and `modules` (this Graft's own modules). Optionally `approval`, `assisted` and prompt `cards` (AFE-level settings of the deployment) and `include`: Grafts this Graft makes available to its users (a chat loads them on demand); people can also add their own on the Grafts page.
- `ui/components/<name>.svelte`: Svelte 5 components of the modules; `ui/locales/<locale>.json`: their texts (`en.json`, `fr.json`).
- Build or change modules with the `afe-modules` skill; run `afe check` in this folder after every edit, until it prints PASS.
- Install it into your AFE with `afe add .` (an add-on keeps only its modules). `afe --default-graft .` also starts it, but AFE 0.58.0 then cannot grant a folder ("This Graft asks for no folder"), so no SoundFont and no music folder in the page.
- `ui/lib/` is the module logic (tested), `ui/workers/render.ts` renders off the page.
