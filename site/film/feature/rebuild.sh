#!/bin/bash
set -eu
cd "$(dirname "$0")"
test -e Factory.blend || cp ../comparison/forge/Factory.blend .
for t in music voice foley;do
 ffmpeg -v error -i ../factory/$t.flac -bitexact -ar 48000 -ac 2 -c:a pcm_s16le -y $t.wav
done
(cd ../foundry && bash audio.sh)
cp ../foundry/Factory/sound.wav effects.wav
node sound.mjs
node recut.mjs
node capture.mjs 0 480
node overlays.mjs
export FILM_SESSION=feature-$$
trap './ba session.shutdown' EXIT
bash render {0..12}
bash assemble
