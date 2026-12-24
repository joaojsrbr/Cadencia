#!/bin/sh
# Compila o Blood para WebAssembly e monta o site em dist/.
set -eu
cd "$(dirname "$0")"
blood check
blood test
rm -rf dist && mkdir dist
blood build cad --cdylib --target wasm32-unknown-unknown -o dist/cadencia.wasm
cp -R web/. dist/
touch dist/.nojekyll
node tests/site.mjs
echo "Pronto em dist/. Para abrir: python3 -m http.server -d dist 8000"
