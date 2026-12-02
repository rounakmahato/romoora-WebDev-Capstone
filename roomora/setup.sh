#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Node.js not found. Install Node 22 LTS from https://nodejs.org"; exit 1; }
node setup.mjs
