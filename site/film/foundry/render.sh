#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bash audio.sh
bun film.mjs Factory 3840 0 960
bash plate.sh 0 390
bash plate.sh 390 762
bash plate.sh 762 960
bash finish.sh
