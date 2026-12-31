#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
p=research/video/frames
mkdir -p "$p"
src=build/lab/full/exports/Factory-training.mp4
frame() {
  ffmpeg -v error -nostdin -i "$src" -vf "select=eq(n\,$1),$2" -frames:v 1 -q:v 2 -y "$p/$3.jpg"
}
frame 201 scale=1280:720 cover
frame 57 crop=1100:226:410:854 boots
frame 924 scale=960:540 title
ffmpeg -v error -ss 20 -i build/video-lab/product-study.mp4 -vf 'crop=1320:112:300:702' -frames:v 1 -y "$p/numerals.png"
for v in base fixed; do
  ffmpeg -v error -i build/video-lab/$v/f40-s12.png -vf 'crop=225:158:548:382' -frames:v 1 -y "$p/$v.png"
done
for v in cycles bloodshot three; do
  ffmpeg -v error -i build/lab/exports/$v.mp4 -vf 'select=eq(n\,48),scale=640:360' -frames:v 1 -q:v 2 -y "$p/$v.jpg"
done
