#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p forge/air
ffmpeg -v error -i ../../public/pop.wav -ac 2 -ar 48000 -c:a pcm_s16le -bitexact -y pop.wav
bun forge/mix.mjs
bun forge/atmos.mjs
session="foundry-$$"
run_scene(){ ba --session "$session" "$@"; }
trap 'run_scene session.shutdown' EXIT
run_scene session.open --path "$PWD/shift.blend"
run_scene script forge/patina.js --root "$PWD"
run_scene script forge/detail.js --root "$PWD"
run_scene session.save --path "$PWD/forge/Factory.blend"
sequence(){
 run_scene render.sequence --device "${DEVICE:-GPU}" --width 1920 --height 1080 --samples 12 --frame_start "$1" --frame_end "$2" --out_dir "$PWD/forge/$3" --chunk_size 12
}
sequence 1 12 first
sequence 13 96 main
bash forge/finish.sh
