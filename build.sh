#!/bin/sh
# Atalho para npm run build.
set -eu
cd "$(dirname "$0")"
exec node scripts/build.mjs
