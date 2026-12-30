#!/usr/bin/env bash
# Downloads the design skills and component libraries listed in design-sources.txt.
#   .claude/skills/   skills Claude Code loads automatically
#   .design-library/  full source of every repo, for copying components from
# Both are git-ignored: this repo is public, and some of the licences (HorizonX,
# MotionSites examples, Transitions.dev) do not allow republishing the files.
# Safe to re-run. To update a source, change its commit in design-sources.txt.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
lib=$root/.design-library
mkdir -p "$lib" .claude/skills

fetch() {
  local repo=$1 sha=$2 dir=$3
  [ "$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null)" = "$dir" ] || git init -q "$dir"
  if [ "$(git -C "$dir" rev-parse -q --verify HEAD 2>/dev/null)" != "$sha" ]; then
    git -C "$dir" fetch -q --depth 1 "https://github.com/$repo" "$sha"
    GIT_LFS_SKIP_SMUDGE=1 git -C "$dir" checkout -q --detach "$sha"
  fi
}

pids=()
while read -r repo sha _; do
  case $repo in ''|'#'*) continue;; esac
  fetch "$repo" "$sha" "$lib/${repo/\//_}" & pids+=($!)
  if [ $(( ${#pids[@]} % 4 )) -eq 0 ]; then wait "${pids[@]: -4}"; fi
done < tools/design-sources.txt
for p in "${pids[@]}"; do wait "$p"; done

# Kobra has no public repo; its free components come from its own registry.
# The free tier is "personal use only": buy a licence before using it on the live site.
kobra=$lib/kobra_free
mkdir -p "$kobra"
for name in ai-editor carousel command-menu conversation halftone-dots input-otp morphing-icons navigation-menu sound toast video; do
  curl -fsSL --max-time 20 -o "$kobra/$name.json" "https://kobra.systems/r/$name.json" ||
    echo "Kobra '$name' not downloaded (is kobra.systems reachable?)" >&2
done

count=0
while read -r repo _ globs; do
  case $repo in ''|'#'*) continue;; esac
  [ "$globs" = - ] && continue
  for skill in "$lib/${repo/\//_}"/$globs; do
    [ -f "$skill/SKILL.md" ] || continue
    name=$(sed -n 's/^name: *//p' "$skill/SKILL.md" | head -1 | tr -d "\"'\r")
    [[ $name =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "Bad skill name in $skill" >&2; exit 1; }
    rm -rf ".claude/skills/${name:?}"
    cp -R "$skill" ".claude/skills/$name"
    count=$((count + 1))
  done
done < tools/design-sources.txt
echo "Installed $count skills and $(ls "$lib" | wc -l | tr -d ' ') libraries."
