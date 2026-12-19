#!/usr/bin/env bash
# Sets ?v=<version> on the CSS/JS URLs in the staged index.html so browsers
# fetch fresh files after every deploy instead of a cached older copy.
# Usage: cache-bust.sh <site-dir> <version>
set -euo pipefail

site_dir="${1:?usage: cache-bust.sh <site-dir> <version>}"
version="${2:?usage: cache-bust.sh <site-dir> <version>}"
html="$site_dir/index.html"

for ref in ./style.css ./script.js ./assets/data.js; do
  # Replace the local preview version with the deployment revision.
  sed -i -E "s|\"$ref(\\?v=[^\"]*)?\"|\"$ref?v=$version\"|g" "$html"
  grep -qF "\"$ref?v=$version\"" "$html" || { echo "cache-bust: $ref not referenced in $html" >&2; exit 1; }
done
echo "cache-bust: stamped assets with v=$version"
