#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if help=$(blood fmt --help 2>&1); then
    exec blood fmt "$@"
elif [[ "$help" == *"formatting is not implemented yet"* ]]; then
    echo "Blood lacks native formatting. Formatting package.blood only." >&2
    exec bun tools/format-package.ts "$@"
else
    echo "$help" >&2
    exit 1
fi
