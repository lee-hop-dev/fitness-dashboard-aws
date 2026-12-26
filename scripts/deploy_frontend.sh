#!/bin/bash
# Send _site/ (from build_site.sh) to S3, then clear the CloudFront cache.
#
# data/ belongs to the collector Lambda. Nothing here may write to it or
# delete from it.
set -euo pipefail

BUCKET="s3://fitness-dashboard-frontend-656370357696"
DISTRIBUTION_ID="E2A1SYDA1ZW3KS"
SITE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/_site"
[ -f "$SITE/index.html" ] || { echo "Run scripts/build_site.sh first"; exit 1; }

# 1. Files a page needs, before the page itself. Names under app/ change with
#    their content, so browsers can keep them for a year.
[ -d "$SITE/app" ] && aws s3 sync "$SITE/app/" "$BUCKET/app/" --no-progress \
  --cache-control "public, max-age=31536000, immutable"
aws s3 sync "$SITE/" "$BUCKET/" --no-progress --exclude "*" \
  --include "*assets/js/*.js" --include "*assets/css/*.css" \
  --cache-control "public, max-age=31536000"
aws s3 sync "$SITE/" "$BUCKET/" --no-progress \
  --exclude "*.html" --exclude "app/*" --exclude "data/*" \
  --exclude "*assets/js/*.js" --exclude "*assets/css/*.css" \
  --cache-control "public, max-age=300"

# 2. The pages, never cached
aws s3 cp "$SITE/" "$BUCKET/" --recursive --no-progress --exclude "*" --include "*.html" \
  --cache-control "no-cache, no-store, must-revalidate" --content-type "text/html; charset=utf-8"

# 3. Remove what this version no longer has. Old app/ files stay, so a tab
#    left open across a deploy still works.
aws s3 sync "$SITE/" "$BUCKET/" --no-progress --delete --size-only --exclude "data/*" --exclude "app/*"

aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION_ID" --paths "/*" --query Invalidation.Id --output text
