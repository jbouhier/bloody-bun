#!/bin/bash
set -eo pipefail
name=$1
bs=${BLOODSHOT:-bloodshot}
cp timeline.json "$name/shot.json"
"$bs" project validate "$name/shot.json"
"$bs" project render "$name/shot.json" --codec prores -o "$name/$name-4K.mov"
ffmpeg -v error -y -i "$name/$name-4K.mov" -c:v libx264 -crf 14 -threads 8 -preset fast -pix_fmt yuv420p -color_primaries bt709 -colorspace bt709 -color_trc bt709 -c:a aac -b:a 320k -movflags +faststart "$name/$name-4K.mp4"
ffmpeg -v error -y -i "$name/$name-4K.mov" -vf 'scale=1920:1080:flags=lanczos' -colorspace bt709 -color_primaries bt709 -color_trc bt709 -threads 5 -c:v libx264 -preset veryfast -pix_fmt yuv420p -crf 17 -c:a aac -b:a 256k -movflags +faststart "$name/$name-HD.mp4"
