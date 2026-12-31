#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
test -d bs/.git || { echo 'Prepare the Bloodshot checkout per README.md'; exit 1; }
PACK=1 bun film.mjs Shot 1280 0 96
bun convert.cjs
ffmpeg -v error -i ../../public/pop.wav -ac 2 -ar 48000 -c:a pcm_s16le -bitexact -y pop.wav
bun mix.mjs
cp shift.blood bs/src/examples/flagship/
(
 cd bs
 ./scripts/bloodshot build shift
 ./target/shift --lint --json
 mkdir -p target/shot
 BLOODSHOT_SPP=12 BLOODSHOT_DENOISE=oidn ./target/shift --stills target/shot --at "$(printf 'f%s,' {0..94})f95" --size 1280x720
)
session="factory-$$"
baku_run(){ ba --session "$session" "$@"; }
trap 'baku_run session.shutdown' EXIT
baku_run script stage.js --root "$PWD" --timeout_ms 180000
baku_run session.save --path "$PWD/shift.blend"
baku_run render.sequence --out_dir "$PWD/cycles" --frame_start 1 --frame_end 96 --width 1280 --height 720 --samples 6 --device CPU --chunk_size 24
bash export.sh
