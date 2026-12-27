# Third-party software and sounds

This project is MIT (`../LICENSE`). What it uses or carries from others keeps its own license:

| What | Used for | License | Notice |
|---|---|---|---|
| [spessasynth_core](https://github.com/spessasus/spessasynth_core) by spessasus | playing the SoundFont | Apache-2.0 | `spessasynth_core.txt` |
| [stb-vorbis](https://www.npmjs.com/package/stb-vorbis) (WebAssembly build of [stb_vorbis](https://github.com/nothings/stb) by Sean Barrett), with spessasynth_core | decoding the compressed samples | Apache-2.0 | `stb-vorbis.txt` |
| [fflate](https://github.com/101arrowz/fflate) by Arjun Barrett, with spessasynth_core | decompression | MIT | `fflate.txt` |
| [MuseScore General](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) SoundFont (not stored here; downloaded on request) | the recorded instruments | MIT | `MuseScore_General_License.md`, `MuseScore_General_Sample_Sources.csv`, `MuseScore_General_CREDITS.md` |
| [mattpocock/skills](https://github.com/mattpocock/skills): `grill-me`, `grilling` in `.agents/skills/` | agent skills | MIT | `mattpocock-skills.txt` |

The `afe-` skills in `.agents/skills/` come from [afe-sanctuary-skills](https://github.com/plantaeart/afe-sanctuary-skills) (MIT), except `afe-music` and `afe-compose`, which are part of this project.

Audio made with the recorded instruments travels with `MuseScore_General_CREDITS.md`. Songs, sounds and audio you make with the synth instruments are yours, with nothing to credit.
