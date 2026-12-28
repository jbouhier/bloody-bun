#!/bin/bash
set -eo pipefail
n=$1
ffmpeg -v error -framerate 24 -i "$n/%03d.jpg" -frames:v 480 -vf 'scale=in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv' -color_primaries bt709 -color_trc bt709 -colorspace bt709 -pix_fmt yuv422p10le -c:v prores_ks -profile:v 3 -y "$n/plate.mov"
