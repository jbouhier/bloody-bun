#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sdk=${1:-${BLOOD_SRC:-}}
if [[ -z "$sdk" ]]; then
  sdk="$work/blood"
  git clone --filter=blob:none --no-checkout --quiet https://github.com/anomalyco/blood.git "$sdk"
  git -C "$sdk" checkout aa125881d7d57b630ba001fdc11c8612951fd9cb -- pkg/{motion,timeline,svg,xml,color}
fi
mkdir "$work/app" "$work/pkg"
cp "$here"/*.blood "$work/app/"
case "${FACTORY_CARD:-1}" in
  [1-5]) sed "s/treatment()->u64 {1}/treatment()->u64 {${FACTORY_CARD:-1}}/" "$here/management.blood" > "$work/app/management.blood" ;;
  *) echo "FACTORY_CARD must be 1 through 5" >&2; exit 1 ;;
esac
for dep in motion timeline svg xml color; do
  cp -R "$sdk/pkg/$dep" "$work/pkg/"
done
cd "$work"
echo 'Workspace { members: [".", "pkg/**"] }' > workspace.blood
cat > package.blood <<'PACKAGE'
Package {
    name: "shot"
    version: "0.1.0"
    entry: "shot.main"
    src: "app"
    deps: [Dep { name: "motion" }, Dep { name: "timeline" }, Dep { name: "svg" }]
}
PACKAGE
blood build --release -o "$work/film"
bash "$here/video.sh"
bash "$here/mix.sh"
ffmpeg -v error -xerror -i trailer.mp4 -f null -
ffmpeg -v error -ss 4.0 -t 7.2 -i trailer.mp4 -filter_complex 'fps=12,scale=512:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer' -loop 0 preview.gif
mv trailer.mp4 "$here/../../public/trailer.mp4"
mv preview.gif "$here/../../../docs/assets/preview.gif"
