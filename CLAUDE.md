# Training OS V2

Serverless fitness dashboard. Static pages in `docs/` are served by CloudFront from S3. A daily Lambda pulls from Intervals.icu and Strava. Infrastructure is AWS CDK (Python) in `cdk/`.

## Rules
- One task per pull request. Make the smallest change that fixes it.
- Never push to `main`. Merging to `main` deploys to production.
- Intervals.icu is the source of truth. Do not recalculate its metrics from raw activities.
- No hardcoded data and no placeholder values. Show missing data as missing, never as 0.
- Keep AWS costs flat. Say so in the pull request if a change adds a billable resource.
- Edit pages in place. Do not create `new_*.html` copies.
- Study how a page loads its data before changing it.
- Never commit keys, tokens or passwords. This repo is public.

## Frontend
- `dashboard.json` is the only data source for visitors. The API needs an AWS sign-in, so the fallback calls to it fail. `index-page.js` has its own loader. The other pages use `DATA.loadAll()` in `data-loader.js`.
- Sport pages pass `activityDays: 400`, or year-to-date figures come out short.
- JS and CSS are cached for a year. After changing one, bump `?v=YYYYMMDD-N` on every page or import that loads it.
- Use local dates, not `toISOString()`, for day cut-offs.
- Chart.js cannot read CSS variables. Use literal colours. Leave unused axes out of `scales`.
- Index chart annotations by seconds, never by duration label.
- GPS comes from the Strava polyline. The Intervals `latlng` stream holds latitudes only.
- Files the Lambda writes to `docs/data/` in S3 are excluded in `scripts/deploy_frontend.sh`. Keep it that way.

## Infrastructure
- A merge that touches `cdk/` deploys the monitoring, shutdown, budget, API and frontend stacks. The other stacks are run by hand from the Actions tab.
- The next full collector deploy needs a check for drift first.
- `segments.json` being nearly empty is expected.

## Before opening a pull request
- `node --check` each changed script, `python -m compileall cdk`, and `cdk synth` if `cdk/` changed.
- Add an entry at the top of `CHANGELOG.md`: what was wrong, the cause, the fix, how it was checked.
- Conventional commit messages, UK English.
