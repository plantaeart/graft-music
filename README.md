# graft-music

Ask an AI agent for game music, short pieces and sound effects, then play and edit them. A **Graft** for [Agent-For-Everyone](https://github.com/plantaeart/agent-for-everyone) (AFE): skills and commands the agent uses, plus a Music maker page in AFE.

- **The agent writes music as files.** A song (`*.song.json`) or a sound (`*.sound.json`) is plain JSON that it checks, reviews and renders to WAV.
- **23 synth instruments**, 8-bit and game sounds included, calculated by the Graft's own renderer.
- **13 recorded instruments** (piano, strings, winds, brass, guitar, bass, mallets, choir, drum kits, percussion) from the MuseScore General SoundFont, with track effects and rooms.
- **Music maker** in AFE: play, create and edit songs (notes, drum grid, tracks, instruments, effects, undo), save them to a folder you choose, download WAV or JSON.

## Requirements

- [Node](https://nodejs.org) 22.18 or later, [bun](https://bun.sh) and [just](https://just.systems). With Nix: `direnv allow` or `nix develop`.
- For the Music maker page: AFE 0.58.0 or later. **AFE is not publicly released yet**; without it, the skills and commands still work with a coding agent that reads `AGENTS.md` and `.agents/skills/`.

## Install

In AFE:

```sh
afe add git:github.com/plantaeart/graft-music
```

Restart AFE, then open **Modules → Music maker**.

Without AFE, clone the repository and open it with your agent.

## Recorded instruments (optional)

The SoundFont (40 MB) is not in the repository. Download it once into your music folder, with its license:

```sh
just install                              # the one dependency
just music-soundfont ~/Music/graft-music  # soundfont/ with license and credits
```

Then, in the Music maker, **Choose a music folder** and pick that folder. Install the Graft with `afe add`: started with `afe --default-graft .`, AFE 0.58.0 cannot grant a folder.

When you share audio made with these instruments, keep `MuseScore_General_CREDITS.md` with it.

## Use it

Ask for what you need: "a looping 8-bit track for a mine level", "a calm piano piece that ends", "a coin sound". The `afe-music` skill writes the files; `afe-compose` makes them hold together. You judge by ear: the agent cannot hear.

| Command | Does |
|---|---|
| `just music-instruments` | lists the instruments, their settings and sounds |
| `just music-check <file>` | checks a song or sound, and says how loud each part is |
| `just music-review <file>` | lists what would likely sound wrong |
| `just music-render <file>` | writes the WAV |
| `just music-soundfont <folder>` | downloads the SoundFont |

Examples are in `poc/`. A recorded one renders once the SoundFont is in a folder above it, or with `GRAFT_MUSIC_SOUNDFONT=<path to the .sf3>`.

## Develop

`just test` runs the tests, `just spec check` checks the specs in `specs/`, `just check` runs both and `afe check`. `core/` is the renderer, shared by the commands and the page; `ui/` is the AFE module. To add an instrument or a sound, see `docs/instruments.md`; what comes next is in `docs/plan.md`. See `CONTRIBUTING.md` and `SECURITY.md`.

## Built with

| Library | For | License |
|---|---|---|
| [spessasynth_core](https://github.com/spessasus/spessasynth_core) | playing the SoundFont | Apache-2.0 |
| [stb-vorbis](https://www.npmjs.com/package/stb-vorbis) ([stb_vorbis](https://github.com/nothings/stb)) | decoding its samples | Apache-2.0 |
| [fflate](https://github.com/101arrowz/fflate) | decompression | MIT |
| [MuseScore General](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) | the recorded instruments | MIT |
| [Svelte](https://svelte.dev), through AFE | the Music maker page | MIT |
| [Bun](https://bun.sh) | tests and dependencies | MIT |

Notices and full credits: [`licenses/`](licenses/README.md).

## License

[MIT](LICENSE). Third-party parts keep their own licenses.
