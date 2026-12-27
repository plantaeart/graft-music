# List recipes
default:
    @just --list --unsorted

# Repo context for agents: environment, skills, recipes
context:
    bash .agents/skills/afe-get-context/scripts/context.sh

# Check the tools this repo needs (and whether the optional Nix shell is loaded)
setup:
    #!/bin/sh
    if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then ok=$(printf '\033[32m'); bad=$(printf '\033[31m'); off=$(printf '\033[0m'); else ok=; bad=; off=; fi
    for t in git just node bun; do
        if command -v "$t" >/dev/null; then echo "${ok}ok${off}      $t"; else echo "${bad}MISSING${off} $t"; fi
    done
    if [ -n "${IN_NIX_SHELL:-}${DIRENV_DIR:-}" ]; then echo "nix shell: loaded"; else echo "nix shell: not loaded (optional: direnv allow)"; fi

# Add skills from skills.sh, e.g. `just skills-add mattpocock/skills grill-me`
[positional-arguments]
skills-add source +names:
    sh .agents/scripts/skills.sh add "$@"

# Update the third-party skills
skills-update:
    sh .agents/scripts/skills.sh update

# Restore the third-party skills recorded in skills-lock.json
skills-install:
    sh .agents/scripts/skills.sh install

# Run the unit tests
test:
    bun test

# Install the one dependency of the recorded instruments
install:
    bun install

# List the instruments with their parameters and presets, as JSON
music-instruments:
    node .agents/skills/afe-music/scripts/music.ts instruments

# Check a song or sound file without a browser, e.g. `just music-check songs/level1.song.json`
music-check file:
    node .agents/skills/afe-music/scripts/music.ts check {{file}}

# Write the WAV of a song or sound file, e.g. `just music-render songs/level1.song.json --out renders/level1.wav`
music-render file *args:
    node .agents/skills/afe-music/scripts/music.ts render {{file}} {{args}}

# Download the SoundFont of the recorded instruments (40 MB, MIT) into <folder>/soundfont/, with its license
music-soundfont folder:
    node .agents/skills/afe-music/scripts/download-soundfont.ts {{folder}}

# What would sound wrong in a song, e.g. `just music-review songs/level1.song.json --lead lead`
music-review file *args:
    node .agents/skills/afe-compose/scripts/review.ts {{file}} {{args}}

# The specs: `just spec check`, `just spec show S-CORE-001`, `just spec tests`
spec *args:
    node .agents/skills/afe-spec/scripts/spec.ts {{args}}

# Specs, unit tests, then afe check (on a copy: afe check refuses the symlinks of .direnv)
check: test
    #!/bin/sh
    set -e
    node .agents/skills/afe-spec/scripts/spec.ts check
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    rsync -a --exclude .direnv ./ "$tmp/"
    afe check "$tmp"
