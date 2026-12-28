#!/bin/bash
set -euo pipefail
bs=${BLOODSHOT:-bin/bloodshot}
python3 foley.py
ffmpeg -v error -y -framerate 30 -i frames/%03d.jpg -frames:v 90 -vf 'scale=in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv' -color_primaries bt709 -color_trc bt709 -colorspace bt709 -pix_fmt yuv422p10le -c:v prores_ks -profile:v 3 plate.mov
"$bs" project validate shot.json
"$bs" project render shot.json --codec prores -o Transfusion.mov
ffmpeg -v error -y -i Transfusion.mov -vf format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -crf 14 -preset fast -c:a aac -b:a 256k -movflags +faststart Transfusion.mp4
ffmpeg -v error -y -i Transfusion.mp4 -an -c:v copy -movflags +faststart Transfusion-silent.mp4
ffmpeg -v error -y -ss 2.7 -i Transfusion.mp4 -frames:v 1 -vf scale=1280:720 -q:v 1 poster.jpg
