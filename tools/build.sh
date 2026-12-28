#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/bin
output=build/bin/bbun
if [[ "${OS:-}" == Windows_NT ]]; then output=build/bin/bbun.exe; fi
blood build -o "$output"
