#!/bin/bash
set -eo pipefail
bs=${BLOODSHOT:-bloodshot}
dest=${OUTPUT:-Factory}
mkdir -p "$dest"
cp timeline.json Factory/shot.json
"$bs" project validate Factory/shot.json
"$bs" project render Factory/shot.json --codec prores -o "$dest/The-Factory.mov"
ffmpeg -v error -xerror -y -i "$dest/The-Factory.mov" -filter_complex '[0:v]split=2[hi][lo];[lo]scale=1920:1080:flags=lanczos[hd]' -map '[hi]' -map 0:a -c:v libx264 -threads 9 -crf 15 -preset veryfast -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 320k -movflags +faststart "$dest/The-Factory-4K.mp4" -map '[hd]' -map 0:a -c:v libx264 -threads 4 -crf 17 -preset veryfast -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart "$dest/The-Factory-HD.mp4"
for f in "$dest"/The-Factory-*.mp4; do
 ffmpeg -v error -xerror -i "$f" -f null -
 ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,sample_rate -of csv=p=0 "$f"
done
