#!/usr/bin/env bash
# Source from a renderer with an isolated work directory.
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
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
# Reuse the exact vector paths. The Blood pixel shader handles the two
# unsupported SVG features, radial lighting and repeating halftone patterns.
{
  echo 'namespace shot'
  echo 'fn vector_mark()->str {"'
  sed -e '/<defs>/,/<\/svg>/!d' -e '/<clipPath/d' -e '/<pattern/d' \
    -e '/<radialGradient/,/<\/radialGradient/d' -e '/id="lobe"/d' \
    -e '/clip-path/d' -e '/<\/svg>/d' -e 's/url(#dot)/#ff3045/' \
    -e 's/translate(318 235) //' "$here/../../public/bun.svg" | tr '"' "'"
  echo '"}'
} > app/mark.blood
