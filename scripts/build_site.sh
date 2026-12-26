#!/bin/bash
# Put together the folder that goes live, in _site/.
#
#   build_site.sh new       the app at /, the previous pages at /classic/
#   build_site.sh classic   the previous pages at /, as they were (rollback)
#
# Data never comes from the repo. The collector Lambda writes data/ in S3.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/_site"
rm -rf "$OUT"
mkdir -p "$OUT"

if [ "${1:-new}" = classic ]; then
  cp -R "$ROOT/docs/." "$OUT/"
  rm -rf "$OUT/data"
  echo "Built the previous site"
  exit 0
fi

(cd "$ROOT/app" && npm ci --no-audit --no-fund && npm test && npm run build)
cp -R "$ROOT/app/dist/." "$OUT/"
cp -R "$ROOT/docs/." "$OUT/classic/"
rm -rf "$OUT/classic/data"

# Every previous page carries a way back, so nobody gets stuck there
for page in "$OUT"/classic/*.html; do
  [ "$(basename "$page")" = strava-callback.html ] && continue
  sed -i 's#</body>#<a href="../" style="position:fixed;right:16px;bottom:16px;z-index:9999;padding:14px 20px;border-radius:26px;background:\#c8f169;color:\#0a1024;font:600 16px system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 18px \#0008">Back to the new Training OS</a></body>#' "$page"
  grep -q "Back to the new Training OS" "$page" || { echo "No way back on $page"; exit 1; }
done

# Strava sends people back to this address, so it stays where it was
cp "$ROOT/docs/strava-callback.html" "$OUT/"

# Old bookmarks land on the matching page of the app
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
moved classic/about.html "location.replace('../#/today/architecture')"
moved activity.html    "var id=new URLSearchParams(location.search).get('id');if(id&&id[0]!=='i')id='i'+id;location.replace(id?'./#/today/session/'+encodeURIComponent(id):'./#/today/sessions')"

echo "Built the new site"
