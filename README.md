# Training OS V2

A personal training dashboard. It collects rides, runs, gym work, sleep and heart data every morning and shows them on one private site.

## How it works

```
Intervals.icu, Strava
        |
EventBridge (daily) -> Collector Lambda -> DynamoDB
                              |
                              v
Browser -> CloudFront + PIN check -> S3: the app and data/*.json
                 |
                 v
          Unlock Lambda (checks the PIN)
```

- The site is static. It reads JSON the collector has already prepared, so a visit starts no database or Lambda work after the PIN.
- CloudFront checks a signed cookie on every request, data files included.
- CloudWatch alarms, a budget and an automatic shutdown guard against faults and cost.

## Folders

| Folder | Holds |
| --- | --- |
| `app/` | The site: React, TypeScript, Vite |
| `cdk/` | AWS infrastructure and Lambda code: CDK, Python |
| `docs/` | The previous pages, served at `/classic/` as a fallback |
| `scripts/` | Build, deploy and live check |
| `tests/` | Python tests |

## Run it

```
cd app
npm ci
npm run check
REAL_DATA=/path/to/data npm run dev
```

There is no sample data. Without a copy of the live `data/` folder the app shows its error screen.

## Change it

Work on a branch and open a pull request. Checks run the tests, build the site and synthesise the infrastructure. Merging to `main` deploys, then tests the live site.

To roll back: Actions, Deploy frontend, Run workflow, choose `classic`.

`CLAUDE.md` has the working rules and `CHANGELOG.md` the history. The `PHASE*`, `*_PLAN` and similar files in this folder are records of the original build and are out of date.

Sky photo by Benjamin Voros on Unsplash. Maps by OpenStreetMap contributors.
