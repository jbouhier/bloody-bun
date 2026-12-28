#!/usr/bin/env bash
# Keep routine build output in one place and print diagnostics on failure.
set -euo pipefail
logs="$(dirname "$0")/../build/logs"
mkdir -p "$logs"
name=$1
shift
if "$@" >"$logs/$name.log" 2>&1; then
  printf 'Passed %s (build/logs/%s.log)\n' "$name" "$name" >&2
else
  status=$?
  cat "$logs/$name.log" >&2
  exit "$status"
fi
