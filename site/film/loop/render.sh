#!/usr/bin/env bash
set -euo pipefail
work=$1
mkdir "$work/src"
cp mascot/src/*.blood "$work/src/"
sed '/^pub fn main()/d' mascot/src/render.blood > "$work/src/render.blood"
cp film/loop/loop.blood "$work/src/"
cp mascot/package.blood "$work/"
cd "$work"
for pose in open closed; do
  ffmpeg -v error -i "$pose.png" -pix_fmt rgba -f rawvideo "$pose.raw"
done
blood build --release -o loop
./loop | ffmpeg -v error -f rawvideo -s 1280x720 -pix_fmt rgba -r 25 -i - \
  -filter_complex 'format=rgb24,scale=512:288:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4' -loop 0 preview.gif
for pose in sliced ghost; do
  size=636x660
  if [[ $pose == sliced ]]; then size=900x720; fi
  ffmpeg -v error -f rawvideo -s "$size" -pix_fmt rgba -i "$pose.raw" -frames:v 1 "$pose.png"
done
./loop alpha | ffmpeg -v error -f rawvideo -s 1280x720 -pix_fmt rgba -r 25 -i - \
  -pix_fmt yuva420p -c:v libvpx-vp9 -auto-alt-ref 0 -b:v 0 -crf 19 -row-mt 1 mascot.webm
