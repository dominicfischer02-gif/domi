#!/bin/sh
# Baut tattoo-3d/index.html (three.js wird eingebettet). Voraussetzung: npm i three esbuild in $TOOLS
TOOLS=${TOOLS:-/tmp/claude-0/three}
cd "$(dirname "$0")"
NODE_PATH=$TOOLS/node_modules $TOOLS/node_modules/.bin/esbuild src/app.js --bundle --minify --format=iife --outfile=/tmp/bundle.js --log-level=warning
python3 - <<'PY'
t=open('src/template.html').read(); b=open('/tmp/bundle.js').read().replace('</script','<\\/script')
open('index.html','w').write(t.replace('/*BUNDLE*/',b))
PY
