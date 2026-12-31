#!/bin/bash
set -eu
for name in cycles bloodshot three comparison; do
 file=exports/$name.mp4
 ffmpeg -v error -xerror -i "$file" -f null -
 echo "$file"
 ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration,nb_frames,channels -of compact "$file"
 ffmpeg -v error -i "$file" -map 0:a -c copy -f hash -
 test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$file")" = "96"
 test "$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$file")" = "4.000000"
done
