#!/bin/bash
# Put together the folder that goes live, in _site/.
#
# Data never comes from the repo. The collector Lambda writes data/ in S3.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/_site"
rm -rf "$OUT"
mkdir -p "$OUT"

(cd "$ROOT/app" && npm ci --no-audit --no-fund && npm test && npm run build)
cp -R "$ROOT/app/dist/." "$OUT/"

# Strava sends people back to this address, so it has to be there
[ -s "$OUT/strava-callback.html" ] || { echo "The Strava return page is missing"; exit 1; }

# Bookmarks to the pages of the first site land on the matching page of the app.
# The edge sends /classic/ addresses here too (cdk/.../edge/site_lock.js).
moved() {
  printf '<!doctype html><html lang="en"><meta charset="utf-8"><title>Training OS</title><script>%s</script><p><a href="./">Open Training OS</a></p></html>\n' "$2" > "$OUT/$1"
}
moved cycling.html     "location.replace('./#/ride/sport/ride')"
moved running.html     "location.replace('./#/ride/sport/run')"
moved rowing.html      "location.replace('./#/ride/sport/row')"
moved cardio.html      "location.replace('./#/ride/sport/row')"
moved other.html       "location.replace('./#/ride/sport/row')"
moved race-stream.html "location.replace('./#/racing')"
moved about.html       "location.replace('./#/today/architecture')"
moved activity.html    "var id=new URLSearchParams(location.search).get('id');if(id&&id[0]!=='i')id='i'+id;location.replace(id?'./#/today/session/'+encodeURIComponent(id):'./#/today/sessions')"

echo "Built the site"
