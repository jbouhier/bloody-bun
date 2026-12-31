#!/bin/bash
set -eu
cd "$(dirname "$0")"
fx="[0:v]format=gbrp,split=2[beauty][hot];[hot]lutrgb=r='max(0,val-184)*0.47':g='max(0,val-184)*0.38':b='max(0,val-184)*0.35',gblur=sigma=19:steps=3[halation];[beauty][halation]blend=all_mode=screen[lit];[1:v]format=gbrp[air];[lit][air]blend=all_mode=screen:shortest=1,curves=all='0/0.009 0.17/0.142 0.48/0.486 0.82/0.85 1/1',vignette=angle=PI/5.7:eval=init,format=gbrp[out]"
if test "$#" -gt 0;then
 ffmpeg -v error -y -i "$1" -i "air/$2.png" -filter_complex "$fx;[out]scale=960:540[preview]" -map '[preview]' -frames:v 1 -q:v 2 "grade$2.jpg"
 exit
fi
mkdir -p frames
for file in first/frame_*.png main/frame_*.png;do ln -sf "../$file" "frames/$(basename "$file")";done
test "$(ls frames/frame_*.png|wc -l)" -eq 96
ffmpeg -v error -y -framerate 24 -start_number 1 -i frames/frame_%04d.png -framerate 24 -start_number 1 -i air/%04d.png -i sound.wav -filter_complex "$fx;[out]scale=out_color_matrix=bt709:out_range=tv,format=yuv422p10le[print]" -map '[print]' -map 2:a -c:v prores_ks -profile:v 3 -vendor apl0 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a pcm_s24le -movflags +faststart Factory-HQ.mov
ffmpeg -v error -y -i Factory-HQ.mov -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 13 -preset slow -c:a aac -b:a 320k -movflags +faststart Factory.mp4
