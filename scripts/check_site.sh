#!/bin/bash
# Check the live site: locked without a login, working with one.
# Uses a login that lasts 5 minutes, signed with the same key as /unlock.
#   check_site.sh [new|classic]
set -euo pipefail

URL="https://d3mtfyb3f9u51j.cloudfront.net"
MODE="${1:-new}"
fail() { echo "::error::$1"; exit 1; }

pages="index.html data/dashboard.json"
[ "$MODE" = new ] && pages="$pages classic/index.html classic/data/dashboard.json"
for path in $pages; do
  code=$(curl -s --retry 5 --retry-delay 5 -o /dev/null -w '%{http_code}' "$URL/$path")
  [ "$code" = 401 ] || fail "$path answered $code without a login. Expected 401."
done
echo "Locked without a login"

key=$(aws ssm get-parameter --name /training-os/session-key --with-decryption --query Parameter.Value --output text)
echo "::add-mask::$key"
expires=$(( $(date +%s) + 300 ))
cookie="tos=$expires.$(printf %s "$expires" | openssl dgst -sha256 -hmac "$key" -r | cut -d' ' -f1)"
echo "::add-mask::$cookie"
tmp=$(mktemp -d)
get() { curl -s --compressed -H "Cookie: $cookie" -o "$tmp/out" -w '%{http_code} %{content_type}' "$URL/$1"; }

# The page can take a moment to reach every edge after a deploy
want="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/_site/index.html"
for try in $(seq 1 12); do
  get index.html > /dev/null
  cmp -s "$tmp/out" "$want" && break
  [ "$try" = 12 ] && fail "The live page is not the one just built"
  sleep 10
done
echo "The live page is the one just built"

if [ "$MODE" = new ]; then
  for file in $(grep -oE 'app/[A-Za-z0-9_-]+\.(js|css)' "$want" | sort -u); do
    got=$(get "$file")
    case "$got" in "200 "*javascript*|"200 text/css"*) echo "$file ok" ;; *) fail "$file answered $got" ;; esac
  done
  got=$(get classic/index.html); [ "${got%% *}" = 200 ] || fail "The previous site answered $got"
  got=$(get classic/assets/js/index-page.js); case "$got" in "200 "*javascript*) ;; *) fail "The previous site's script answered $got" ;; esac
fi

# Missing files come back as the home page with a 200, so read the JSON.
# Print counts only. These logs are public.
data="data/dashboard.json data/upcoming_events.json"
[ "$MODE" = new ] && data="$data classic/data/dashboard.json"
for file in $data; do
  get "$file" > /dev/null
  python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$tmp/out" 2>/dev/null || fail "$file is not readable data"
done
echo "Data loads with a login"
rm -rf "$tmp"
