#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
for track in music voice foley splatter drips pop; do
  src="$here/$track.flac"
  if [[ ! -f "$src" ]]; then src="$here/../../public/$track.wav"; fi
  ffmpeg -y -v error -i "$src" -ac 2 -ar 48000 -f f32le "$track.raw"
done
./film audio | ffmpeg -y -v error -i picture.mp4 -f f32le -ar 48000 -ac 2 -i - -c:v copy -c:a aac -b:a 192k -movflags +faststart trailer.mp4
