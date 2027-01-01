#!/bin/sh
# Run before each commit. Tags each script link with a hash of the file, so phones never mix a new page with old code.
cd "$(dirname "$0")" || exit 1
for f in songs music app; do
  h=$(sha1sum $f.js | cut -c1-8)
  sed -i "s/src=\"$f\.js[^\"]*\"/src=\"$f.js?v=$h\"/" index.html
done
grep '<script src' index.html
