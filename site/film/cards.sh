#!/usr/bin/env bash
set -euo pipefail
work=$1
source_dir=$PWD
shift
source "$source_dir/film/factory/prepare.sh"
blood build --release -o film
./film cards
for item in logo:1024x1024 favicon:64x64 banner:1440x540 horizontal:1200x627 vertical:900x1600 open:636x470 closed:636x470; do
  name=${item%:*}
  ffmpeg -v error -f rawvideo -s "${item#*:}" -pix_fmt rgba -i "$name.rgba" -frames:v 1 "$name.png"
done
