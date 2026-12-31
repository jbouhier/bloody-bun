#!/usr/bin/env bash
# Inputs are the Blood renderer and completed master in the film workspace.
set -euo pipefail
./film 3601 4501 1080 | ffmpeg -v error -f rawvideo -s 1080x1920 -pix_fmt rgba -r 60 -i - \
  -vf 'scale=out_color_matrix=bt709:out_range=tv' -colorspace bt709 -color_trc bt709 -color_primaries bt709 \
  -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart frank.mp4
ffmpeg -v error -i trailer.mp4 -filter_complex "
  [0:v]trim=end=23,setpts=PTS-STARTPTS[v0];
  [0:a]atrim=end=23,asetpts=PTS-STARTPTS,afade=t=out:st=22.94:d=0.06[a0];
  [0:v]trim=start=32.9:end=35.5,setpts=PTS-STARTPTS[v1];
  [0:a]atrim=start=32.9:end=35.5,asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=2.54:d=0.06[a1];
  [0:v]trim=start=51.65:end=56.05,setpts=PTS-STARTPTS,fade=t=out:st=4.2:d=0.2[v2];
  [0:a]atrim=start=51.65:end=56.05,asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=4.15:d=0.25[a2];
  [v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[v][a]" \
  -map '[v]' -map '[a]' -c:v libx264 -crf 17 -preset fast -c:a aac -b:a 192k -movflags +faststart factory-30.mp4
for file in frank.mp4 factory-30.mp4; do
  ffmpeg -v error -xerror -i "$file" -f null -
done
