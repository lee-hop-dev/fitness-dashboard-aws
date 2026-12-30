# Training OS V2

Serverless fitness dashboard. The site is a React app in `app/`, served by CloudFront from S3 behind a PIN. A daily Lambda pulls from Intervals.icu and Strava and writes JSON to `data/` in S3. Infrastructure is AWS CDK (Python) in `cdk/`. The first site was removed on 30 December 2026. Its last copy is in `docs/` at tag `classic-site`.

## Rules
- One task per pull request. Make the smallest change that fixes it.
- Never push to `main`. Merging to `main` deploys to production.
- Intervals.icu is the source of truth. Do not recalculate its metrics from raw activities.
- No hardcoded data and no placeholder values. Show missing data as missing, never as 0.
- Keep AWS costs flat. Say so in the pull request if a change adds a billable resource.
- Never commit keys, tokens or passwords. This repo is public.

## The app (`app/`)
- `src/data/load.ts` fetches, `model.ts` turns the raw files into one typed model, and pages only read the model. Put every sum or date rule in `model.ts` or `insights.ts`, with a test.
- Six pages in `src/pages/` slide sideways. Detail opens in panels from `src/panels/`. The address is `#/page/panel/id` (`src/route.ts`).
- `src/stars/` draws one star per session, shown on the Year page only. Every star is a real record, and none is decorative.
- Chart scales live in `src/lib/scales.ts`. Each measure has one fixed scale per sport, so sessions compare by eye. Use `atLeast` where the data may outgrow it. Every chart needs both axes.
- `src/data/bests.ts` compares the last 90 days with the best ever.
- Old addresses still work. `build_site.sh` points each old page at its match in the app, and the edge sends `/classic/` there too. Do not drop either: a missing file comes back as the app at the wrong depth, where it finds no data.
- `app/public/strava-callback.html` is where Strava returns after sign-in. Its address must not change.
- `src/panels/Architecture.tsx` describes the system. Update it when the infrastructure changes. Its counts come from the CDK code.
- Colours and spacing come from the variables at the top of `styles.css`, sport colours from `theme.ts`.
- Use local dates (`src/lib/dates.ts`), never `toISOString()`, for day cut-offs.
- CloudFront answers a missing file with the home page and a 200. Check the content type, as `load.ts` does.
- GPS comes from the Strava polyline. The Intervals `latlng` stream holds latitudes only.
- Power curve points are indexed by seconds. Pace curves repeat the last time past the distance run, and the model drops those.
- Run it with a private copy of the live `data/` folder: `REAL_DATA=/path/to/data npm run dev`. Never commit that folder.
- `youtube-key.txt` is a browser key. It ships in the site's script and works only from the site's own address. It is the one key allowed in this repo.

## Deploys
- `scripts/build_site.sh` puts `_site/` together, `deploy_frontend.sh` sends it, `check_site.sh` tests the live site. Merging `app/` runs all three.
- Roll back: Actions, Deploy frontend, Run workflow, enter the commit of `main` to go back to. Then revert the faulty change, because the next merge deploys the newest version again.
- `data/` in S3 belongs to the Lambda. No deploy step may write to it or delete from it.

## Infrastructure
- `/sync` runs a sync. Nothing may link to it. `POST /sync/run` checks the site login, a separate 6-digit PIN and a ten minute gap in `lambda/unlock/sync.py`. The PIN is the SecureString `/training-os/sync-pin`, set by hand. Never add an open route that starts the collector: strangers found the last one.
- `lambda/unlock/` holds both PIN functions. They share the wrong-try rules and keep separate counts.
- A merge that touches `cdk/` deploys the monitoring, shutdown, budget, API and frontend stacks. The other stacks are run by hand from the Actions tab.
- The next full collector deploy needs a check for drift first.
- `segments.json` being nearly empty is expected.

## Before opening a pull request
- In `app/`: `npm run check` and `npm run build`. Look at the change at desktop and phone width.
- `python -m compileall cdk`, and `cdk synth` if `cdk/` changed.
- Add an entry at the top of `CHANGELOG.md`: what was wrong, the cause, the fix, how it was checked.
- Conventional commit messages, UK English.
