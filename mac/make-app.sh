#!/bin/bash
# Builds dist/Famibox.app from the template and the built player (run src/build.py first).
set -e
cd "$(dirname "$0")/.."
rm -rf dist/Famibox.app && cp -R mac/Famibox.app dist/Famibox.app
cp dist/Famibox/Famibox.html dist/Famibox.app/Contents/Resources/
chmod 755 dist/Famibox.app/Contents/MacOS/Famibox
echo "dist/Famibox.app"
