#!/usr/bin/env bash
# Run from the isolated build directory. Each process renders one 15s reel.
set -euo pipefail
pids=()
for n in 0 1 2 3; do
  ( ./film $((900*n)) $((900*n+900)) 3840 |
    ffmpeg -y -v error -f rawvideo -s 3840x2160 -pix_fmt rgba -r 60 -i - \
      -vf 'scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv' -colorspace bt709 -color_trc bt709 -color_primaries bt709 \
      -threads 3 -pix_fmt yuv420p -c:v libx264 -crf "${FACTORY_CRF:-17}" -preset fast "$n.mp4" ) &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
printf 'file %s.mp4\n' 0 1 2 3 > reels
ffmpeg -y -v error -f concat -i reels -c copy picture.mp4
test "$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 picture.mp4)" = 3600
