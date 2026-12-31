#!/bin/bash
set -eu
mkdir -p exports
encode(){
 ffmpeg -v error -y -framerate 24 -start_number "$2" -i "$3" -framerate 24 -start_number 0 -i mist/%03d.png -i sound.wav \
 -filter_complex "[0:v]format=gbrp[v];[1:v]format=gbrp[s];[v][s]blend=all_mode=screen:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]" \
 -map "[out]" -map 2:a -c:v libx264 -threads 4 -crf 13 -preset fast -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart "exports/$1.mp4"
}
if [[ ${1:-all} != cycles ]]; then
 encode bloodshot 0 bs/target/shot/f%d.png
 encode three 0 Shot/%03d.jpg
fi
if [[ ${1:-all} != first ]]; then
 encode cycles 1 cycles/frame_%04d.png
 ffmpeg -v error -y -i exports/cycles.mp4 -i exports/bloodshot.mp4 -i exports/three.mp4 -filter_complex '[0:v][1:v][2:v]vstack=inputs=3[out]' -map '[out]' -map 0:a -c:v libx264 -crf 13 -preset fast -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a copy -movflags +faststart exports/comparison.mp4
fi
cp review.html exports/
