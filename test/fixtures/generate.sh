#!/usr/bin/env bash
set -euo pipefail

upstream=${1:?Pass a checkout of the pinned ofxColorTheory revision}
revision=87ae0e59f98b340be96f923facfa72d10cb53396
if [[ $(git -C "$upstream" rev-parse HEAD) != "$revision" ]] ||
   [[ -n $(git -C "$upstream" status --porcelain --untracked-files=no) ]]; then
    printf 'Expected a clean checkout of %s\n' "$revision" >&2
    exit 1
fi

here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
"${CXX:-c++}" -std=c++17 -Wall -Wextra -pedantic \
    -I"$upstream/src" -I"$upstream/tests" \
    "$here/oracle.cpp" "$upstream/src/ColorUtil.cpp" -o "$scratch/oracle"
"$scratch/oracle" > "$scratch/oracle.json"
"$scratch/oracle" calibration > "$scratch/wheel.ts"
mv -- "$scratch/oracle.json" "$here/oracle.json"
mv -- "$scratch/wheel.ts" "$here/../../src/wheel-samples.ts"
