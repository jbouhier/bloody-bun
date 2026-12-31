#!/bin/bash
set -eu
cd "$(dirname "$0")"
for file in Factory-HQ.mov Factory.mp4;do
 ffmpeg -v error -xerror -i "$file" -f null -
 ffprobe -v error -show_entries stream=codec_name,profile,width,height,r_frame_rate,duration,nb_frames,sample_rate,channels -of compact "$file"
 test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$file")" = 96
done
ffmpeg -v error -y -i Factory.mp4 -vf 'select=eq(mod(n\,8)\,3),scale=340:-2,tile=3x4' -frames:v 1 -q:v 2 reel.jpg
