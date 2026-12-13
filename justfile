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
    for t in git just node npx; do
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

# Check Strudel code without a browser, e.g. `just strudel-check chat/night-drive.strudel.txt`
strudel-check file:
    node .agents/skills/afe-strudel/scripts/strudel-check.mjs {{file}}

# Unit tests, then afe check (on a copy: afe check refuses the symlinks of .direnv)
check: test
    #!/bin/sh
    set -e
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    rsync -a --exclude .direnv ./ "$tmp/"
    afe check "$tmp"
