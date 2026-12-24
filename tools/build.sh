#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
blood build -o bbun
# JavaScriptCore on Apple Silicon needs this entitlement to compile hot code.
codesign --force --sign - --entitlements tools/bbun.entitlements bbun
codesign --verify --strict bbun
