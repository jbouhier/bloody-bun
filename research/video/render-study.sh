#!/bin/bash
# Local Cycles study. All generated files go to the research scratch folder.
set -euo pipefail
cd "$(dirname "$0")/../.."
dest="$PWD/build/video-lab"
node research/video/geometry.mjs
export BAKU_RUNTIME_DIR="$dest/run"
mkdir -p "$BAKU_RUNTIME_DIR"
session="filmqa-$$"
baku_command() { "$PWD/build/lab/bin/ba" --session "$session" "$@"; }
trap 'baku_command session.shutdown >/dev/null || true' EXIT
stage_test() {
  baku_command session.open --path "$PWD/build/lab/forge/Factory.blend" > "$dest/$1/open.log"
  (echo 'const index=2'; cat site/film/feature/stage.js) | baku_command script - --root "$dest/$1" --timeout_ms 240000 > "$dest/$1/stage.log"
}
test_frame() {
  local stem="$dest/$1/f$2-s$3$4"
  baku_command render.frame --frame "$2" --width 960 --height 540 --device GPU --samples "$3" --path "$stem.png" > "$stem.json"
  echo "$stem"
}
stage_test base
test_frame base 40 12 ''
test_frame base 38 12 ''
test_frame base 39 12 ''
test_frame base 40 12 '-repeat'
stage_test fixed
test_frame fixed 40 12 ''
stage_test base
for n in 48 128; do
  for f in 38 39 40; do test_frame base "$f" "$n" ''; done
done
