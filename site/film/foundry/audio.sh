#!/usr/bin/env bash
set -euo pipefail
mkdir -p Factory
for effect in splatter drips pop; do
  ffmpeg -v error -i "../../public/$effect.wav" -ac 2 -ar 48000 -c:a pcm_s16le -bitexact -y "$effect.wav"
done
bun mix.mjs
