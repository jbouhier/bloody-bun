#!/bin/sh
exec blood build --release --target wasm32-unknown-unknown \
  --emit cdylib -o ../public/mascot.wasm
