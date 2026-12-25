#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
output=bbun
if [[ "${OS:-}" == Windows_NT ]]; then output=bbun.exe; fi
blood build -o "$output"
