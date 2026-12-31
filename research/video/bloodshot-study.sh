#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../build/lab/bs"
out=../../video-lab
mkdir -p "$out"/{bs-first,bs-reverse,bs-single}
./target/shift --lint --json > ../../../research/video/bloodshot-lint.json
export BLOODSHOT_SPP=12 BLOODSHOT_DENOISE=oidn
./target/shift --stills "$out/bs-first" --at f0,f48,f95 --size 1280x720
./target/shift --stills "$out/bs-reverse" --at f95,f48,f0 --size 1280x720
for i in 95 48 0; do
  ./target/shift --still "$out/bs-single/f$i.png" --at "f$i" --size 1280x720
  for mode in first reverse single; do
    cmp "target/shot/f$i.png" "$out/bs-$mode/f$i.png"
  done
done
shasum -a 256 "$out"/bs-single/f{95,48,0}.png > ../../../research/video/bloodshot-single.sha256
