#!/bin/bash
set -eo pipefail
ffmpeg -v error -framerate 24 -start_number "$1" -i Factory/%03d.jpg -frames:v "$(($2-$1))" -vf 'scale=in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv' -color_primaries bt709 -color_trc bt709 -colorspace bt709 -pix_fmt yuv422p10le -c:v prores_ks -threads 7 -profile:v 3 -y "Factory/$1.mov"
