#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
source "$here/prepare.sh"
blood build --release -o "$work/film"
bash "$here/video.sh"
bash "$here/mix.sh"
ffmpeg -v error -xerror -i trailer.mp4 -f null -
./film 3600 3601 3840 | ffmpeg -v error -f rawvideo -s 3840x2160 -pix_fmt rgba -i - -vf scale=1920:1080:flags=lanczos -frames:v 1 poster.png
mv poster.png "$here/../../public/poster.png"
bash "$here/cutdowns.sh"
mv trailer.mp4 frank.mp4 factory-30.mp4 "$here/../../public/"
