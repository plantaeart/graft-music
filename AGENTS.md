# graft-music

What this repo does: the agent writes music as Strudel code (patterns for beats, melodies and whole tracks), checks it, saves it as `.strudel.txt` files and shows it in a chat player where the user can play, remix and download it as WAV. See the `afe-strudel` skill. Licensed AGPL-3.0 (Strudel's license).

This folder is a **Graft**: its agent part (skills, tools, `justfile` recipes) is what a chat loads; its UI part is the `afe.yaml` that Agent-For-Everyone (AFE) shows to users.

- Start with `just context`: repo snapshot (environment, skills, recipes).
- Use `just` recipes (`just` lists them) instead of running scripts by hand when a recipe exists.
- When you ask the user to choose between options, use the question tool: one call per round, recommended option first. Never invent data, credentials or file contents the user has to provide.
- Third-party skills (skills.sh) are managed with `just skills-add`, `just skills-update` and `just skills-install`; never edit them by hand.

## UI part

- `afe.yaml`: the Graft settings: `title`, `logo`, `icon`, `version`, `description`, `builtins` (AFE's own modules on/off) and `modules` (this Graft's own modules). Optionally `approval`, `assisted` and prompt `cards` (AFE-level settings of the deployment) and `include`: Grafts this Graft makes available to its users (a chat loads them on demand); people can also add their own on the Grafts page.
- `ui/components/<name>.svelte`: Svelte 5 components of the modules; `ui/locales/<locale>.json`: their texts (`en.json`, `fr.json`).
- `.env.example`: the secrets this Graft needs, without values; the real ones go in `.env` (never committed).
- Build or change modules with the `afe-modules` skill; run `afe check` in this folder after every edit, until it prints PASS.
- Start AFE on this Graft with `afe --default-graft .`, or install it into your AFE with `afe add .` (an add-on keeps only its modules).
