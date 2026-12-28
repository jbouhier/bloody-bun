#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p Transfusion Squeeze
node mix.mjs
for film in Transfusion Squeeze; do
  node film.mjs "$film" 3840 0 480
  bash encode.sh "$film"
  bash master.sh "$film"
  ffmpeg -v error -xerror -i "$film/$film-4K.mp4" -f null -
done
