# V2 Dashboard Changelog

## 2 January 2027: 16 results, not 25

- **Wrong:** 25 races in Forecast against result were too many to read on a phone.
- **Now:** it shows the newest 16 at every width, with the marks on a phone back to full size. The heading says how many there are in all. The older results stay on their rides.
- **Checked:** 25 results at 1440, 900, 390 and 360 px, with every ring and dot measured against its figure; 39 views of the other pages and panels. No cost change.

## 2 January 2027: the last 25 results on every screen

- **Wrong:** Forecast against result showed only as many races as fitted the screen, so a phone stopped at 17.
- **Now:** it shows the newest 25 at every width, with smaller marks on a phone. Past 25, the heading says how many there are in all.
- **Checked:** 25 and 68 results at 1440, 900 and 390 px, with every ring and dot measured against its figure; 39 views of the other pages and panels. No cost change.

## 2 January 2027: where each race was expected to end, and where it did

- **New:** a Forecast against result card on the Racing page, with one column for each rated race, oldest first. A ring marks the expected place and a dot the real one. Lime is better than expected, white is as expected, orange is worse, and the key counts each. Tapping a column opens the race.
- **How it reads:** height is the place as a share of the field, from Front to Back, so a race of 8 and one of 90 share a scale. Where there are more races than fit, the newest are shown and the card says how many.
- **Range check:** the foot of the card counts how many of the first ten results landed inside the likely range. The range stays if at least 7 do. What the page does if fewer do has not been designed, so it only gives the count.
- **Last race:** with a result, "Finished" takes the place of "Climbed", and a line compares the expected and real place. The best 5 and 20 minutes are shown against the 90-day best, for races inside those 90 days.
- **Data:** the coach writes the result in "Race result", a field of its own on the ride in Intervals.icu. The collector stores rides as they are sent, so the field arrived with no change to it. A result that cannot be read is left out.
- **Checked:** new unit tests, written first, including a field of one and a forecast made for a bigger field than finished; every ring and dot measured against its figure in a browser; none, one, 17 and 68 results at 1440, 900 and 390 px. No cost change.

## 2 January 2027: the next race, and how well each course suits

- **New:** a Next race card at the top of the Racing page. It shows the course, distance and planned time, how well the course suits, what it rewards with a rank for each, the likely finish, and a one-line plan. Everything comes from the lines the coach writes in the race's Intervals.icu entry.
- **New:** Coming up shows the fit score beside each bike race, and says when a race is not rated or its route is still to confirm.
- **New line:** `COURSE: Long Loop, Hill Island, hilly`. The card needs the course name, and race entries word their first line in different ways, so it has a line of its own. The coach starts writing it once this is live.
- **Missing shows as missing:** "Forecast not read", "Not rated, so no forecast", "Route to confirm" and "Course weights not known". With no bike race in the calendar the card is hidden. Run races keep their own card.
- **After a race:** today's race leaves the card once a race is recorded from an hour before its start, so a warm-up race earlier in the day does not clear it.
- **Fixed on the way:** in Coming up, the large "Today" could run into the race name. "Zwift:" is dropped from planned titles, as it already was from recorded ones.
- **Checked:** new unit tests, written first, for every situation above; seven calendars at 1440, 900 and 390 px, and every other page and panel, on real data. No cost change.

## 2 January 2027: read what the coach writes about a race

- **New:** the app reads six labelled lines from a race's Intervals.icu entry: course fit, whether the race is rated, course weights, ranks, forecast and plan. The daily collector already copies the calendar, so nothing in AWS changes.
- **Shown now:** a forecast line in the coach's note appears on Today. The lines in a race entry are kept out of the plan text. Cards that use them follow in the next change.
- **Mistakes show:** a line that cannot be read stays in the plan text. Anything the coach did not write is missing, never guessed.
- **Order matters:** the coach adds these lines to race entries only once this is live. Before it, Today would print them as plain text.
- **Checked:** new unit tests, written first, for each line, for lines it cannot read and for each thing an entry can lack; Today and the plan panel in a browser at 1440 and 390 px. No cost change.

## 30 December 2026: the week ahead is written out on Today

- **Wrong:** the next seven days showed as bars, and what each session was only appeared on hover, so a phone never showed it.
- **New:** below the bars, every planned session has its day, name, description and TSS, with its distance or time. Tapping one still opens the full plan. Days with nothing planned are named at the end.
- **How descriptions read:** written advice comes first, then the workout steps with every figure kept. A session with no TSS says so and never shows 0.
- **Layout:** Next races, Where you stand and Latest sessions share the column beside it.
- **Checked:** new unit tests on the wording; 1440, 900 and 390 px with this week's real plan, an empty week, a rest day, a race and a session already done. No cost change.

## 30 December 2026: show one race effort at a time

- **New:** on the race power chart, picking Sprint, 1 min, 5 min, 20 min or Average in the key shows that power alone for every race. Picking it again brings back the full range.
- **How it reads:** bars start at zero, with the figure on top where there is room. The scale fits the length, as the difference between two 20 minute efforts is lost on a 1,000 W scale. Average, 20 and 5 minutes share one scale, so switching between them compares them. A race too short for a length shows a gap.
- **Checked:** mouse, touch and keyboard; every bar against its figure for all five lengths; 1440 and 390 px. No cost change.

## 30 December 2026: best effort figures above the bar

- **Changed:** in "How close to your best", the length, 90 day, 12 month and best ever figures share one line, with the bar at full width below. Phones already had this layout. It now applies at every width, on Ride and run and in the sport panels.
- **Fixed on the way:** "Half marathon" ran into the figure beside it in the running panel.
- **Checked:** 1440, 1100 and 390 px with real data. No cost change.

## 30 December 2026: sprint, 1, 5 and 20 minute power for every race

- **New:** the race power chart has a bar for each bike race with average, 20 minute, 5 minute, 1 minute and 5 second power. It shows the last 12, 26 or all, and tapping a bar opens the race.
- **How it reads:** the top of each colour is the real best for that length. The figures are layered, not added, because the best minute lies inside the best five. Added up they would reach about 2,300 W, a power never ridden.
- **Data:** the collector asks Intervals.icu for the best power in every ride, in one extra call a day. Nothing is recalculated. If the call fails, the last good set is used. A length a race was too short for is left out, and a race with no figures shows its average alone. Needs a collector deploy.
- **Checked:** new unit tests in the app and the collector; every band measured against its figure in a browser; 1440, 900 and 390 px, with and without the new data. No cost change.

## 30 December 2026: the previous site is gone

- **Removed:** the old pages at `/classic/` and the `docs/` folder, with its old copies of the data. The last version is in git at commit `3569990`.
- **Trap avoided:** a missing file comes back as the app's home page. An old `/classic/` bookmark would have opened the app at the wrong depth, where it looks for `classic/data/` and says the data did not load. The edge now sends those addresses to the matching page.
- **Moved into `app/`:** the Strava return page, at the same address, and the YouTube browser key the app was reading out of an old page.
- **Rolling back:** enter a commit of `main` in the Deploy frontend workflow. It covers any bad release, not only a return to the old site. Go back no further than this change without expecting the last check to complain, because older versions look for `/classic/`.
- **Checked:** every old address, with and without a login; the live check now reads the return page and the old addresses, so a missing one cannot pass as the home page. No cost change.

## 30 December 2026: a page that runs a sync

- **New:** `/sync` has a button that starts the collector and then waits until the new data is on the site. Nothing links to it.
- **Secure:** the page being unlinked is not counted as protection. The function checks the site login itself, because the API has its own address that anyone can call. It then needs a separate 6-digit PIN. Five wrong tries start a wait that doubles from 15 minutes to 24 hours, counted apart from the site PIN. One sync every ten minutes at most. It can start the collector and nothing else, always with the same fixed request.
- **To set or change the PIN:** AWS Systems Manager, Parameter Store, `/training-os/sync-pin`, SecureString, 6 digits. Until it exists the page says it has not been set up.
- **Fixed on the way:** `dashboard.json` and `upcoming_events.json` were held at the edge for 5 minutes, so a finished sync looked as if it had failed. The edge now checks for a new copy each time. Needs a collector deploy.
- **Checked:** 9 new unit tests, covering forged, expired and missing logins, lockout, the ten minute gap and a PIN that is not set; the page in a browser against each reply. Every infrastructure deploy now checks that the route is shut without a login. One small Lambda that runs only when used, so no real cost change.

## 30 December 2026: 12 month best beside best ever

- **New:** "How close to your best" has a 12 month column to the left of Best ever, and a paler bar behind the 90 day one. The percentage is still measured against best ever. The sport panels show it too.
- **Data:** Intervals.icu's own one-year curve. The collector makes the same number of calls and asks for one more curve in each. Needs a collector deploy.
- **Fixed on the way:** the app took any curve that was not all time to be the 90 day one, so a third curve could have passed for it. Curves are now told apart by id, with tests.
- **Older data:** with no one-year curve in the file, the column stays away and nothing else changes.
- **Checked:** 53 unit tests; 1440, 1100 and 390 px, with and without the new curve. No cost change.

## 30 December 2026: more backgrounds, changing every second day

- **New:** seven more night-sky mountain photos join the original. The date picks the photo, so every device shows the same one. It changes every second day and repeats after 16.
- **Weight:** only the photo in use loads, and each is about the size of the original. If one is missing, the plain night colour shows.
- **Credit:** every photographer is named in the info panel. All photos are under the Unsplash licence.
- **Checked:** the rotation has tests. Contrast of text that sits straight on the photo was measured for all eight, and every page was looked at. No cost change.

## 30 December 2026: course profile on the last race

- **New:** the last race chart shows the course height along the bottom, behind the power line. Height reads on the right-hand scale. Moving along the chart gives the time, the power and the height together.
- **Data:** the height already saved in the race's stream file. A race without it shows power alone.
- **Checked:** 1440 and 390 px with the race of 30 December, and again with the height removed. No cost change.

## 30 December 2026: one chart for HRV, resting heart rate and sleep

- **New:** the Body page has one chart with sleep as blue bars and HRV and resting heart rate as lines. Sleep reads on the right-hand scale, in hours. The two scales share the same lines across.
- **Removed:** the Watch sync card. The page heading still says when the watch last sent HRV if it goes quiet.
- **Changed:** the page opens on 3 months. Sleep is blue and resting heart rate is coral wherever they are drawn on this page, so a colour means one thing.
- **Wrong:** the shading under a line ran straight across missing days, so Sleep over time looked as if it had readings it did not. It now stops at a gap, on every chart.
- **Checked:** 1440, 900 and 390 px with real data, including the gap in HRV from 7 November to 16 December, which shows as a gap. No cost change.

## 30 December 2026: ramp rate under the fitness chart

- **New:** a stepped strip under the fitness chart shows ramp rate, green when fitness is rising and blue when it is falling, with the latest figure beside it.
- **Data:** Intervals.icu's own `rampRate`, which the collector already saved. Nothing is recalculated.
- **How it reads:** it follows the 6 week, 3 month and 6 month buttons and shares its cursor with the chart above. A day with no reading is a gap.
- **Checked:** 1440 and 390 px with real data, and day by day against the source file. No cost change.

## 30 December 2026: calendar shows the latest week first

- **Wrong:** the training calendar ran oldest to newest, so the current week was the bottom row.
- **Fix:** weeks run newest to oldest within a month. Days still run Monday to Sunday across, and each week keeps its own TSS total.
- **Checked:** 1440 and 390 px with real data. No cost change.

## 27 December 2026: the coach's note leads Today

- **Wrong:** Today opened with an automatic line and a readiness score out of 100. The score did not say what to do, and coaching notes had nowhere to show.
- **Coach's note:** the newest calendar note named `COACH` and today's date is now the first thing on the page. With no note, or one that can't be read, the page says so.
- **This morning's call:** Go, Trim, Easy or Rest, with the session to do. The page works it out from HRV, resting heart rate, sleep and form, against your own normal. It replaces the readiness score. With no watch readings it never says Go. If it says Easy or Rest, it takes over the headline and last night's note moves below.
- **Also:** Next races lists three. Coach's notes stay out of the plan and the race list.
- **Checked:** 47 unit tests; the rule gives the same answer as the coach's own version on 3,000 invented cases; note, no note, unreadable note, each verdict, race day, empty calendar and silent watch in a browser; 1440, 900 and 390 px; automated accessibility scan. No cost change.

## 26 December 2026: architecture joins the new site

- **Wrong:** Architecture in the info panel opened the old page, and the old pages had no way back.
- **Fix:** it is now a panel in the app, opened from Info. Old architecture addresses go there. Every page under `/classic/` has a button back to the new site, and the build fails if one is missing.
- **Corrected:** the old text was out of date. It gave 7 stacks (there are 8), TypeScript CDK (it is Python), a public shutdown address (removed) and a cost of about $0 ($1.64 in November before credits). Stack, function, table and alarm counts now come from the CDK code at build time.
- **Also:** the Strava sign-in return page matches the new colours.
- **Checked:** facts against the live AWS account, every link in the app followed, all old pages at two widths, and the interaction and accessibility run. No cost change.

## 26 December 2026: clearer charts and a new session view

- **Wrong:** today's fitness, fatigue and readiness counted the planned session as already done, because Intervals.icu projects it. Readiness read 61 when it was 76. **Fix:** today is left out until the session is recorded.
- **Wrong:** the 90-day line in a session's best-effort chart used the first close length, not the nearest. **Fix:** both use one lookup, with a test.
- **Charts:** every chart now has marks up the side and along the bottom. Each measure keeps one scale per sport, such as 0 to 400 W for ride power in 50s, so sessions compare by eye.
- **Session view:** full width, with headline figures and map together, an FTP line, rank against other sessions of the same kind, and three best-effort lines.
- **Now against best:** each effort shows as a share of the best ever, with the month it was set.
- **Design:** the photo shows on every page behind glass cards. The star field is only on Year, in its own panel. Readiness shows its parts. Racing checks recent running against the next run race.
- **Checked:** 31 unit tests, best efforts compared with the source file, every page and four session types at two widths with real data, and the interaction and accessibility run. No cost change.

## 26 December 2026: the new Training OS

- **New site:** a React app in `app/` replaces the eight separate pages and the sidebar. Six pages slide left and right: Today, Fitness, Ride and run, Body, Racing, Year. Sessions, workouts and sport detail open in panels over them.
- **Data:** the same files the collector already writes. There are no placeholder values, and anything missing is shown as missing. Every star in the background is a session, or a night of HRV on the Body page.
- **New to the site:** the A race further out, searchable session list, linked charts in a session, best efforts against 90 days, and a training calendar with planned days.
- **Previous site:** at `/classic/`, linked from the info button. Its overview script loaded from fixed addresses, so it stuck on "Loading" there. The addresses are now relative. Old bookmarks go to the matching new page.
- **Deploys:** one script builds the site, one sends it, one checks it live with and without a login. Pull requests now run the app's type check, tests and build. `deploy_frontend.ps1` is gone, because running it would have deleted the app.
- **Roll back:** Actions, Deploy frontend, Run workflow, `classic`.
- **Checked:** unit tests; every page and panel at 1440, 900 and 390 px with real data; keyboard, swipe, back button and search; automated accessibility checks on six pages and four panels; empty, missing and expired-login cases; deploy and rollback against a local copy of S3. No cost change.

## 26 December 2026: groundwork for the redesign

- **Races:** the collector now also fetches A, B and C races for the next year. It only looked 21 days ahead, so a goal race further out never reached the site.
- **Fallback route:** `/classic/data/*` serves the one live copy of the data, so the previous site keeps working from `/classic/` after the redesign.
- **PIN screen:** colours match the new design.
- **Checked:** unit tests for the race merge, and the PIN screen from end to end in a browser. No cost change.

## 26 December 2026: activity maps showed "API KEY REQUIRED"

- **Cause:** CARTO's map tiles now need a key.
- **Fix:** switched to OpenStreetMap's own tiles, which need no key and cost nothing. `activity-page.js` bumped to `?v=20261226-2`.
- **Checked:** rendered a virtual ride and an outdoor run in a browser.

## 26 December 2026: activity page "Invalid Date sync"

- **Wrong:** the sidebar sync line on every activity page read "Invalid Date sync".
- **Cause:** `sync_streams_14d()` wrote `synced_at` as `isoformat() + "Z"`. The time already ends in `+00:00`, giving `+00:00Z`, which JavaScript cannot parse.
- **Fix:** the collector now writes `isoformat()` alone. The page strips a stray `Z` after an offset, so stream files already in S3 still work. If the date cannot be read, the sync line is left unchanged and never shows "Invalid Date". `activity-page.js` bumped to `?v=20261226-1`.
- **Checked:** `node --check` and `python -m compileall cdk`. Not tested in a browser or against live S3 files.

## 26 December 2026: deploy automation, alerts and cost controls

- **Deploys:** merging to `main` now deploys through GitHub Actions with a short-lived AWS login. No AWS keys are stored in GitHub. CloudShell is no longer needed for routine deploys.
- **Alerts:** the alerts topic had no email subscriber, so alarms and budget warnings went nowhere. Alerts now go to `lee.hopkins@gmail.com`. Needs one click to confirm.
- **Budget:** now counts spend before credits. It read $0 while credits lasted, so no tier could fire.
- **PIN login:** a correct PIN now unlocks the site. CloudFront was removing the login cookie from the reply. Each infrastructure deploy now checks the live lock.
- **Site PIN:** the whole site, data files included, sits behind a 4-digit PIN. A device stays unlocked for 90 days. After five wrong tries the wait starts at 15 minutes and doubles up to 24 hours, because a 4-digit PIN is quick to guess otherwise. Set or change the PIN in AWS Systems Manager, Parameter Store, `/training-os/pin`. To sign every device out, delete `/training-os/session-key` and run the infrastructure deploy.
- **Data API:** the nine data routes now need an AWS sign-in, because they returned the same data to anyone. The pages can no longer fall back to the API if `dashboard.json` is over 48 hours old.
- **Removed the public `/trigger-sync` route.** Unknown addresses started the collector on 18 and 20 December. Run a manual sync from the Lambda console.
- **Removed the shutdown token.** The shutdown function never read it. The budget-triggered shutdown is unchanged.
- **Pinned `aws-cdk-lib`** so a deploy builds the same template each time.
- **Issues:** the `claude` label or an `@claude` comment starts Claude, which opens a pull request.

## 26 December 2026: watch data on the overview page

Garmin HRV, sleep, resting HR and steps stopped reaching Intervals.icu after 6 November. That is upstream of this repo. It exposed three faults here:

- **Readiness read the oldest days, not the newest.** `recent` is oldest first, but `calculateReadiness()` took `slice(0, 3)` and `[0]`, so sleep and HRV came from about six months ago. It now uses the last 3 and 7 days, and drops a part that has no readings.
- **Old readings looked current.** 6 November values showed with a "0 · 7d avg" chip. The chip now gives the date of the last reading.
- **Overview sparklines ran backwards.** The data was already in date order and was reversed before drawing.

## Session: 2026-07-16 — Performance Improvement Programme (branch: perf-improvements)

**Rollback tag:** `pre-perf-work-20260716` (commit `5015ccb`)
**Plan of record:** PERFORMANCE_IMPROVEMENT_HANDOVER.md (14 July 2026)

### Baseline measurements (before any change) — 16 July 2026, curl via CloudFront/API Gateway, Accept-Encoding: gzip

**Frontend (CloudFront, compressed transfer size):**
| Page | Status | Time | Transfer |
|---|---|---|---|
| index.html | 200 | 1.24s | 25.2KB |
| activity.html | 200 | 0.88s | 37.7KB |
| cycling.html | 200 | 2.31s (cold) | 8.0KB |
| running.html | 200 | 0.66s | 8.1KB |
| cardio.html | 200 | 0.59s | 2.8KB |

**API Gateway (gzip requested — responses returned UNCOMPRESSED, confirming WP3):**
| Endpoint | Status | Time | Transfer |
|---|---|---|---|
| /activities?days=90&limit=1000 | 200 | 3.14s | 312.9KB |
| /wellness?days=180 | 200 | 1.74s | 209.0KB |
| /weekly-tss?weeks=52 | 200 | 0.63s | 4.9KB |
| /ytd | 200 | 0.55s | 0.9KB |
| /athlete | 200 | 1.46s | 114.0KB |
| /power-curve | 200 | 0.95s | 45.9KB |
| /pace-curve | 200 | 0.79s | 21.7KB |
| /hr-curve | 200 | 0.73s | 17.5KB |

Total page-load API payload (index): ~726KB uncompressed across 8 calls; slowest call 3.14s.

### About page rebuild — 25 July 2026 — awaiting `deploy_frontend.sh`

**Rollback tag:** `pre-about-redesign-20260725` · original preserved before edit.

Brief: easier to read, easier to extract information from, better imagery.

**Root cause of the long-deferred contrast complaint — measured, not guessed:**

| Foreground | on page `#0a0b0c` | on card `#14161a` | on inset `#1b1e23` |
|---|---|---|---|
| `--fg`   | 16.82 | 15.46 | 14.27 |
| `--fg-2` | 12.22 | 11.23 | 10.36 |
| `--fg-3` |  7.69 |  7.07 |  6.52 |
| `--fg-4` |  **3.91** | **3.60** | **3.32** |

Body text was never the problem. `--fg-4` **fails AA on every surface**, and it was carrying
every small label on the page — section eyebrows, stat labels, table headers, resource
strings, tags. The text a reader scans first was the least legible text on the page.
Promoted to `--fg-3` throughout. Retained on `.edge` strokes and `.tl-dot` borders, which are
graphical objects and clear the 3:1 threshold under WCAG 1.4.11.

Second cause: the card surface (`--bg-1` `#101113`) sat **1.04:1** above the page background,
so card edges were invisible and six identical card grids read as a single wall. Page-local
surface raised to `#14161a` (1.09:1) with a visible `rgba(255,255,255,0.11)` hairline — the
border does most of the separating work.

**What changed**
- **Architecture diagram rebuilt** as a hand-drawn SVG with orthogonal routing, showing the
  real topology and separating the daily write path from the read path. The read path is
  drawn in accent to make the WP2 result visible: a normal page load touches CloudFront and
  S3 only — no Lambda, no DynamoDB, no API Gateway.
- **Every emoji replaced** with an inline SVG sprite — 17 symbols, 32 references, all verified
  resolving and rendering with a non-zero bounding box.
- **Colour carries meaning** — service categories coded consistently (compute / storage /
  delivery / security / scheduling) with a legend, so the diagram becomes readable by colour.
- **Nine service cards → a nine-row table.** Tabular data scans faster as a table.
- **Dropped the 01–06 section numbering** — those sections are not a sequence, so the numbers
  encoded nothing.
- **Stale stat removed:** "278 activities synced" (frozen, would drift) replaced with
  "0 API calls per page load" — verified true post-WP2.
- **Light theme** given its own category colour values; the dark-theme lime measured 1.7:1 on
  a white card.

**Verification (headless Chromium):** zero page and console errors; all 32 icon references
render; no horizontal overflow at 390px; keyboard focus ring present on tab; reduced-motion
honoured for both the reveal animation and the budget ladder fill; light and dark themes
both checked visually.

**Trade-offs, stated plainly:** 10.8KB → 13.5KB gzipped for the diagram and icon sprite, and
HTML is served `no-cache`, so that is a per-visit cost. Page height 6,712px → 7,052px —
slightly longer, but denser per section.

**Deploy:** `bash scripts/deploy_frontend.sh` (frontend only). `about.html` is HTML, served
`no-cache` — no cache-bust bump needed, and the page has no external JS of its own.

**Noted, not changed:** the shared sidebar nav still uses emoji glyphs (`📺`, `☀️`, and the
geometric nav icons). It is identical markup across all nine pages, so replacing it is a
separate change that should be made everywhere at once.

### Cycling / running / cardio page audit — DEPLOYED and verified 25 July 2026

Deployed via `deploy_frontend.sh`. Lee confirmed the cardio page live reads
**20 sessions / 15.6 hours / 847 TSS YTD** — matching the independent calculation over the
full 400-day dataset exactly, and up from the truncated 15 / 11.9 / 685 the 90-day window
was reporting.

**Rollback tag:** `pre-page-audit-20260725`

Same method as the activity-page audit: `eslint no-undef` over every inline script (extracted
and linted in its correct `sourceType`) plus `assets/js/*`, then a headless Chromium pass
checking SVG/canvas content, unfilled placeholders and console output.

**Two real bugs fixed:**

- **`fix(index)`: pace-curve filter could never match.** The filter tested `curve.type`
  against `'Run'`/`'VirtualRun'`/`'TrailRun'`, but on the pace-curve endpoint `type` is the
  **curve** type (`'PACE'`), not the sport — `sport` is `null` on every entry. It logged
  `Filtered running curves: 0` every load and always fell through to `list[0]`. That fallback
  was correct *by luck* (Intervals returns `'90 days'` at index 0, `'All time'` at index 1);
  an upstream reorder would have silently rendered all-time bests labelled as 90-day. Now
  selected by label, `list[0]` retained as fallback. **Closes the item deferred at WP2 close.**
- **`fix(cardio)`: YTD computed over a 90-day window.** `cardio.html` derives YTD
  sessions/hours/TSS from the activities array itself (unlike `cycling.html`, which reads the
  pre-aggregated `ytd` object) but called `DATA.loadAll()` with no arguments — and `loadAll`
  defaults to `activityDays: 90`. **YTD cardio was under-reported by 5 of 20 sessions (25%),
  3.7 hours and 162 TSS**; everything before 26 April was invisible. Now passes 400, matching
  `running.html` and `rowing.html`. No extra network cost — `dashboard.json` already carries
  400 days. Post-fix the page reads 20 / 15.6h / 847, matching an independent calculation over
  the full dataset.

**Curve payload ordering (all three, verified 25 July):** `power_curve`, `pace_curve` and
`hr_curve` each return `[0] '90 days'`, `[1] 'All time'`. Every other call site
(`index-page.js` power curve, `cycling.html` ×2) still indexes `list[0]` directly. Correct
today, order-dependent in principle — logged, not changed, to keep this task minimal.

**Investigated and confirmed NOT bugs** (recorded so they are not re-raised):
- `cy-dist-bar` / `cy-hrs-bar` / `cy-tss-bar` and the running equivalents render as childless
  divs — they are progress bars whose width is set in JS. Measured live at 58.5% / 36% / 42.4%
  on cycling. Working correctly.
- `pb-mar` / `pb-mar-pace` show `—` because `athlete.profile.pb_marathon` genuinely does not
  exist in the Intervals payload. `pb_5k` (1196s), `pb_10k` (2505s) and `pb_half_marathon`
  (6552s) are present and render 19:56 / 41:45 / 1:49:12. Note the PB fields live at
  `athlete.profile.*`, **not** at the top level of the athlete payload.
- Two `effort-time` tiles show `—` because `PACE_TARGETS` includes Half (21,097m) and Marathon
  (42,195m) while the 90-day pace curve only extends to 12,000m. No 90-day best exists for
  those distances. Whether to hide empty tiles is a design call, not a defect — flagged for Lee.
- `renderSegments` flags under `no-undef` in both page modules; it is a deliberate global from
  `segments.js` (classic script), same pattern as `formatDuration`. False positive.

**Verification:** zero page errors and zero console errors on `index.html`, `cycling.html`,
`running.html` and `cardio.html`. index 6/6 visible canvases painted; cycling and running
6/6 SVG with content; cardio 40/40 stat values populated across 10 cards.

**Deploy:** `bash scripts/deploy_frontend.sh` (frontend only). Cache-bust
`index-page.js?v=20260725-1`. `cardio.html` is HTML — served `no-cache`, no bump needed.

**Noted, not changed:** `cycling.html` and `running.html` still carry ~11KB inline module
scripts each — WP1-style extraction never covered them. Same cacheability argument as WP1;
worth a follow-up.

### Activity page — data/render fixes — DEPLOYED and verified 25 July 2026

Deployed via `deploy_frontend.sh`; browser-verified by Lee. HR zone percentage labels now
render (first time ever — see fix 1 below), and the duration curve card is correctly absent
on HR-only Workout activities.

The `i is not defined` error carried in the backlog since WP6a is now closed.

**Rollback tag:** `pre-activity-fixes-20260725`

Audit method: `eslint no-undef` across every file in `docs/assets/js/` (each linted in its
correct `sourceType`), then a headless Chromium sweep over six activities spanning Run,
VirtualRide and Workout, checking every `<canvas>` for *visible-but-unpainted* rather than
merely unpainted — a hidden card reads as zero ink and must not be counted as a defect.

- **`fix(activity)`: stray `ctx.font` referencing out-of-scope loop variable.** The
  `pctLabels` plugin's `afterDatasetDraw` set `ctx.font` using `i` *before* the `forEach`
  that declares it. This is the long-standing `i is not defined` page error logged during
  WP6a as pre-existing. It was not cosmetic: the throw occurred at the top of the hook, so
  the `forEach` below never ran and **the percentage labels above the HR zone bars have
  never rendered**. The line duplicated the correct per-bar assignment inside the loop;
  deleting it restores the labels and changes nothing else.
  - This was the **only** genuine undeclared identifier in the frontend. `segments.js`
    `formatDuration` flags under `no-undef` but is a deliberate global supplied by
    `cycling.html` / `running.html` before the script loads — false positive, left alone.
- **`fix(activity)`: duration curve card left visible on HR-only activities.**
  `buildPrimaryTrace` early-outs when an activity has neither `watts` nor `velocity_smooth`
  and hides `power-row` — but `curve-row` is a **sibling** of `power-row` in `activity.html`,
  not a child, so it stayed visible: an empty canvas under placeholder text
  ("Power Curve / — W / peak effort vs 90-day"). Hits every `Workout`-type activity
  (Hyrox, Cardio), which carry only `time` + `heartrate` (+`respiration`) streams.

**Verification (headless Chromium, local serve with `data/*` proxied to CloudFront):**
| Activity | Type | Before | After |
|---|---|---|---|
| i168751357 | Run | `i is not defined` | 0 errors, 7/7 visible painted |
| i167532276 | VirtualRide | `i is not defined` | 0 errors, 8/8 visible painted |
| i168097527 | Workout (Hyrox) | curve card blank | 0 errors, 2/2 visible painted |
| i167688816 | Workout (Cardio) | curve card blank | 0 errors, 2/2 visible painted |
| i166802710 | Run | — | 0 errors, all painted |
| i166670542 | — | — | 0 errors, 8/8 visible painted |

Cards with no underlying data (`chart-elevation`, `chart-primary`, `chart-curve`,
`chart-cadence`, `chart-speed`) are now correctly suppressed on Workout activities.
`chart-speed` remains hidden on runs by design — the speed chart is cycling-only.

**Deploy:** `bash scripts/deploy_frontend.sh` (frontend only). Cache-bust
`activity-page.js?v=20260725-1` covers both fixes.

**Noted, not changed:** an anonymous `leaflet-zoom-animated` canvas reads as unpainted in the
sweep on GPS activities — a thin polyline slips through pixel sampling, not a defect.

### WP7 — DEPLOYED and verified 25 July 2026

- `deploy_frontend.sh` run; all 8 stale files purged from S3 by Step 3's `--delete`.
- `list-objects-v2 --prefix data/ --delimiter /` returns exactly the 6 expected keys:
  `dashboard.json`, `hr_curves_90d.json`, `pace_curves_90d.json`, `power_curves_90d.json`,
  `segments.json`, `upcoming_events.json`. Every Lambda-managed file intact — the exclusion
  list correctly protected them from `--delete` as well as from upload.
- New HEAD-based last-sync code confirmed live at the edge in `race-stream.html`.
- Deleted paths now return the index.html fallback (`200 text/html`), not a true 404 —
  expected WP6b behaviour, deliberately unchanged.

**Performance programme status:** WP1–WP7 and WP9 complete and live. Remaining: WP6b
(infrastructure 404 handling — deferred, needs explicit approval), WP10 (custom domain —
independent, any time), WP8 (CloudFront price class — September 2026).

### WP7 prepared — 25 July 2026

**Rollback tag:** `pre-wp7-20260725`

- **WP7** `chore(data)`: removed 7 V1-era static snapshots from `docs/data/`, all confirmed to
  have **zero** references across `docs/`, `scripts/` and `cdk/` (`--include="*.html" --include="*.js"`
  plus a full-tree sweep): `activities.json` (231KB), `wellness.json`, `weekly_tss.json`,
  `ytd.json`, `athlete.json`, `heatmap_1y.json`, `heatmap_3y.json`.
  - `heatmap_1y.json` / `heatmap_3y.json` were **not** in the handover's WP7 list — found during
    the reference sweep, same provenance (frozen content, deployed 9 June, unreferenced since the
    heatmap moved to `dashboard.json` in WP2).
  - Live S3 state before the change: all 8 files (incl. `meta.json`) dated `2026-06-09T10:05:29Z`,
    ~363KB total, content frozen at `2026-03-31` per `meta.json`.
- **WP7** `fix(race-stream)`: `meta.json` was the only stale file with a live consumer —
  `race-stream.html`'s "last sync" widget, which is linked from the nav on **every** page.
  That widget was already broken two ways: it read `d.last_update` while the file's key is
  `last_updated`, and the file had not moved since March. It rendered `NaNh NaNm ago` in
  production. Now sourced from the `Last-Modified` header of the collector-written
  `data/dashboard.json` via a **HEAD** request — no body transferred, no new Lambda work,
  no S3 PUT, no cost. Guards added for non-200, missing header, and unparseable date;
  the existing `.catch` → `'Unknown'` behaviour is preserved. `meta.json` then removed.
  - Verified against live CloudFront before commit: `HEAD` → 200,
    `last-modified: Sat, 25 Jul 2026 06:01:07 GMT`, renders `9h 6m ago`, **0 bytes** of body.
  - No cache-bust bump needed: the block is inline in `race-stream.html`, and HTML is served
    `no-cache, no-store, must-revalidate` by Step 1 of the deploy script.

**Deploy:** `bash scripts/deploy_frontend.sh`. Step 3's `--delete` purges all 8 files from S3 —
none of them appear in the exclusion list, and the 6 Lambda-managed files that *are* excluded are
skipped for deletion as well as for upload, so they are untouched.

**Verification after deploy:**
- `aws s3api list-objects-v2 --bucket fitness-dashboard-frontend-656370357696 --prefix data/`
  should list only `dashboard.json`, `segments.json`, `power_curves_90d.json`,
  `pace_curves_90d.json`, `hr_curves_90d.json`, `upcoming_events.json` and `streams/*`.
- `race-stream.html` "last sync" shows a real elapsed time, not `NaN`.
- Every other page unchanged (nothing else referenced the deleted files).

**Noted, out of scope:**
- `data/segments.json` is **30 bytes** (`{"cycling":[],"running":[]}`). **This is correct
  behaviour, NOT a bug — do not "fix" it.** `sync_segments()` only keeps efforts with
  `pr_rank <= 3` on Strava-sourced cycling/running activities. Lee's riding is predominantly
  Zwift/ZRL, so top-3 PR efforts on Strava segments are genuinely rare and an empty file is
  the expected output. The collector writes it successfully every morning. Confirmed by Lee,
  25 July 2026. (Flagged in error during WP7 — logged here to prevent it being re-raised.)
- `race-stream.html` loads `assets/css/main.css` and `assets/js/theme-toggle.js` **unversioned**
  under the 1-year cache rule — the same latent stale-cache risk WP6a fixed for `data-loader.js`.
  Not touched here (neither file changed); log for a future pass.

### WP2 prepared (commits 494d05b, fb1dfe4, f3f2018) — awaiting deploy sequence

**Rollback tag:** `pre-wp2-20260716`

- **WP2** `feat(collector)`: `write_dashboard_json()` runs LAST in the daily handler and writes `data/dashboard.json` to S3 (ContentType application/json, CacheControl max-age=300). Payloads are sourced by replicating the query Lambda's DynamoDB queries verbatim (paginated `table.query` on the GSI, never scan, never the public API, never re-derived from Intervals), wrapped under the exact API response shapes: `activities`, `wellness` (180d), `weekly_tss` (52w), `ytd`, `athlete`, `power_curve`, `pace_curve`, `hr_curve`, plus `generated_at`.
  - **Design deviation from handover (justified):** handover specified 90-day activities, but `running.html`/`rowing.html` call `loadAll({activityDays: 400})` — a 90-day file cannot serve them. The file holds **400 days** (already in DynamoDB); the frontend filters to each page's window client-side, replicating the API's `start_date >= since` behaviour. CloudFront `compress=True` keeps the transfer manageable.
  - **Second deviation:** handover said index uses `DATA.loadAll()`; in reality post-WP1 `index-page.js` has its own fetch block (4 calls + a deferred 365-day heatmap call). Both `data-loader.js` (4 sport pages) and `index-page.js` (index main block + heatmap) were converted — heatmap now also serves from the static file, so a normal index load makes zero API Gateway calls.
- **WP2** `chore(deploy)`: `data/dashboard.json` added to the Lambda-managed exclusion list in `deploy_frontend.sh` and `deploy_frontend.ps1`. Also fixed: the `.ps1` was missing the `data/upcoming_events.json` exclusion entirely (latent wipe risk on any PowerShell deploy).
- **WP2** `perf(frontend)`: static-first load in `data-loader.js` and `index-page.js` with hard API fallback on ANY failure (non-200, non-JSON content type, missing top-level key, or `generated_at` older than 48h). Path used is logged to console. API code paths fully preserved. Cache-bust bumps: `data-loader.js?v=20260716-2` (4 sport pages), `index-page.js?v=20260716-2` (index).

**Deploy order (per handover):** (1) `deploy_frontend.sh` — exclusion + frontend land together; frontend safely uses API fallback until the file exists; (2) CloudShell `git pull` + full CDK deploy of FitnessDashboardCollector; (3) trigger sync, verify `curl -s .../data/dashboard.json | python3 -m json.tool | head` shows current `generated_at`; (4) reload index in incognito — console should report the static path, Network tab zero `j2zxz92vd4` calls.

### WP2 deployed and verified — 16 July 2026, ~16:45 UTC

- Frontend deployed (invalidation `I76PSQSFN3GJT7UG6VUQXMDNFQ`); collector deployed via full CDK deploy (two passes — first surfaced a missing IAM grant, fixed in `1f99a84`: wellness + curves tables needed `grant_read_data`; activities already had it from segment sync).
- Manual sync run: `dashboard.json {"bytes": 1878195, "activities": 325, "wellness": 181}` — no errors.
- **Shape verification vs live API (sandbox, 16 July):** `/wellness?days=180` — 181/181 entries byte-identical, envelope keys identical. `/ytd` — deep-equal. Activities: all normalisation fields present (`start_date`, `type`, `icu_training_load`, `icu_average_watts`, `moving_time`, `average_speed`, `icu_intensity`). `power_curve` raw item preserved (`list` key / "90 days" labels untouched).
- **Transfer:** 1,878,195 bytes raw → **328,657 bytes compressed** through CloudFront (`compress=True`), replacing ~726KB uncompressed across 8 API calls; slowest previous call was 3.14s.
- **Browser verification complete (16 July):** index loads via static path (console confirms), heatmap served from the file (313 activities, no API call), all charts render. `weekly_tss` deep-equal to live API (51/51 weeks). A twelve-zero Rowing series in the weekly load chart was investigated and is true data — no Rowing/VirtualRow activity in the last 12 weeks. **WP2 closed.**
- Deferred item noted (pre-existing, not WP2): index pace-curve filter `Filtered running curves: 0` never matches typed running curves and always falls through to `list[0]` — works via fallback, log for later.

### Batch B — DEPLOYED (record backfilled 25 July 2026)

The section below was left reading "awaiting CDK deploy" — the deploy did happen on
16 July and was never recorded. Verified against live infrastructure on 25 July:

- **WP3 live:** `aws apigateway get-rest-apis` → `minimumCompressionSize: 1024` on `j2zxz92vd4`.
  `/activities?days=90&limit=1000` with `Accept-Encoding: gzip` returns **43,851 bytes**
  against a 312,943-byte baseline — **−86%**. (Fallback path only post-WP2, but the ops
  dashboard and trigger-sync polling benefit on every call.)
- **WP9 live:** collector `LastModified 2026-07-16T16:38:05Z`. CloudWatch Logs
  `filter-log-events --filter-pattern "Batch activity fetch"` shows the batch path on every
  06:00 run from 17 July through 25 July: `requested 8, received 8` / `requested 9, received 9`.
  **Zero** `batch returned a stub` fallback lines in nine days — the batch endpoint returns
  full activities for every id in the window, so per-activity Intervals calls really are
  2N → N+1 in production, not just in principle.

### Batch B prepared (commits af7c2be, f859b03) — deployed 16 July, see above

- **WP3** `perf(api)`: `min_compression_size=Size.kibibytes(1)` on the RestApi. Validated by full local `cdk synth` — template renders `MinimumCompressionSize: 1024`. Requires FULL deploy of FitnessDashboardApi (not hotswap).
- **WP9** `perf(collector)`: `sync_streams_14d` now fetches meta+laps for the entire window in ONE batched call (`athlete/{id}/activities/{ids}?intervals=true`) instead of one `activity/{id}?intervals=true` call per activity. Per-activity Intervals calls: 2N → N+1 (~47% fewer; 20-activity window: 40→21).
  - **Design deviation from handover (justified):** handover proposed merging streams into `_fetch_laps` and deleting `_fetch_stream_data`. Verified against the Intervals OpenAPI spec (2026-07-16): NO endpoint returns streams together with activity/interval data, so that merge is impossible. The batch endpoint achieves the quota reduction instead. `_fetch_stream_data` retained (streams have a dedicated endpoint only).
  - Shaping extracted to pure `_build_laps_and_meta()` shared by batch and fallback paths — **proven functionally identical** to the previous `_fetch_laps` output (50 meta fields + laps, exact JSON equality on synthetic input).
  - Robust fallback: batch failure, missing id, or Strava-stub result (per spec) → per-activity `_fetch_laps` call, i.e. worst case = today's behaviour exactly. Early-exit for streamless activities preserved.
  - Hotswap deploy acceptable (Lambda code only). Before-copies of all 9 current stream files captured for post-deploy shape diff.

### Batch A — DEPLOYED 16 July 2026, verified live

**After-measurements (compressed transfer via CloudFront):**
| Page | Before | After | Change |
|---|---|---|---|
| index.html | 25.2KB | 7.9KB | −68% |
| activity.html | 37.7KB | 10.2KB | −73% |

All extracted JS (`index-page.js`, `activity-page.js`, `data-loader.js`) confirmed serving with `cache-control: public, max-age=31536000`. Live index on cdnjs Chart.js 4.4.1, zero jsdelivr references. Browser verification by Lee: index, calendar, activity pages all good.

### Batch A contents (commits 708afdf, 8e7c339, be5612e, 0059764)

- **WP1** `perf(frontend)`: inline scripts extracted — `index.html` 129KB→50KB (module → `assets/js/index-page.js`, 79KB), `activity.html` 157KB→51KB (plain script → `assets/js/activity-page.js`, 104KB). Extracted JS proven byte-identical to original inline blocks via git diff. Both files auto-covered by deploy script's `assets/js/*.js` 1-year cache rule. Versioned `?v=20260716-1`.
- **WP4** `perf(frontend)`: index.html moved from jsdelivr chart.js@4.4.0 to cdnjs Chart.js/4.4.1 (matching activity/cardio/rowing); `preconnect` to cdnjs added. cycling/running load no CDN Chart.js — no change needed.
- **WP5** `perf(frontend)`: `upcoming_events.json` fetch memoised in index-page.js — 3 fetches → 1 per load (verified in headless browser: exactly 1 request).
- **WP6a** `fix(frontend)`: content-type guards on all 6 JSON fetch sites (data-loader `_fetch`, upcoming_events helper, 2× curve fetches in index-page, stream + 2× curve fetches in activity-page). Missing stream files now show the friendly "kept for 14 days" message instead of a JSON parse error. `data-loader.js` gained `?v=20260716-1` on cardio/cycling/rowing/running (previously unversioned under a 1-year cache — latent stale-cache risk now fixed).

**Verification (headless Chromium against local serve + live API/data):**
- index.html: 0 page errors, 0 console errors, 7/7 charts painted, upcoming_events fetched once
- activity.html (i164158909): 13/13 charts painted, no visible errors
- cardio/cycling/running/rowing (modified data-loader path): 0 errors, content rendered
- Pre-existing bug found (NOT introduced, confirmed identical on pre-change page): `activity.html` throws `i is not defined` page error without visible impact — logged for the activity-page data-issues task

**Deferred from WP6:** infrastructure-level 404 handling (layer b) — per plan, not changing `error_responses` without explicit approval. `youtube_videos.json` reconciliation — nothing in repo reads/writes it; confirm with Lee before removing from Lambda-managed list.


## Session: 2026-05-29 — Activity Page Flight Deck Redesign

### Changes Delivered

---

#### Activity Page — Flight Deck Hero Redesign

**Scope:** Visual reskin of `new_activity.html` (cycling) and creation of `new_running_activity.html` (running). Pages `activity.html` and `run-activity.html` are **untouched** — they remain the rollback baseline.

**Rollback tag:** `pre-activity-redesign` (commit `8b4725c`)

**Files Changed:**
- `docs/new_activity.html` — updated
- `docs/new_running_activity.html` — new file

**What changed (new_activity.html):**
- Added `data-theme="dark" data-accent="lime"` to `<html>` tag
- Added `design-system.css` and `layout.css` to `<head>` — matching `new_cycling.html` shell
- Replaced old `rl-header` + cockpit card grid hero with **Flight Deck hero**: 3-column layout (TSS ring · identity+stat strip · readings column)
- TSS ring: arc fill driven by IF (cycling) or rIF (running) — animates on load via CSS transition; no new data field
- Stat strip: Distance / Moving / Elevation / Avg Speed / Avg Power / Norm Power / Work — all from existing stream JSON fields
- Readings column: Peak Power (max of `streams.watts`) / Variability (NP÷AP) / Avg+Max HR (cycling); Best Pace / rIF / HR (running) — all derived from existing fields, no new API fields
- Updated nav: added `new_cycling ✦` and `new_running ✦` links; `new_cycling.html` marked active
- Added `buildFlightDeck(data, ftp, hrmax)` function wired in `init()` alongside existing `buildHero()`
- All existing build functions (`buildHero`, `buildWorkoutStats`, `buildPrimaryTrace`, `buildHrSection`, `buildCadenceSpeed`, `buildSegments`, `buildLaps`, `buildDurationCurve`, `rlPatch`) completely untouched

**What changed (new_running_activity.html):**
- New file, copy of `new_activity.html`
- `data-accent="coral"`, title "Run Activity — Training OS"
- Coral accent CSS override (`oklch(0.76 0.19 30)`)
- `DS_ACCENT` constant set to coral hex `#e8714a`
- Running nav active; breadcrumb defaults to Running / ▷

**What was NOT changed (per handoff rules):**
- No new API endpoints or response fields
- No mock values rendered (location, weather, kudos count, aerobic decoupling, auto-analysis → not displayed)
- Tweaks panel not shipped
- `activity.html` and `run-activity.html` untouched
- All data stream functions identical to pre-change state

**Deployment:** Run `bash scripts/deploy_frontend.sh` from CloudShell after `git pull`.

---



### Issues Identified & Resolved

---

#### 1. Strava Segments Not Displaying
**Issue:** Strava segment PRs and top-3 performances showed "No PR or top-3 performances" on cycling and running pages.

**Root Cause (Architecture):** V2 data collector Lambda (`data_collector/handler.py`) only synced from Intervals.icu. The `build_segments()` logic from V1 `collect_data.py` was never ported. `segments.json` in S3 was a static empty file `{"cycling":[],"running":[]}`.

**Root Cause (Deployment):** `aws s3 sync docs/` on every frontend deploy uploaded the repo's empty `docs/data/segments.json` on top of any Lambda-written version, resetting it to empty.

**Fix:**
- Added Strava client helpers (`get_strava_creds`, `strava_get_access_token`, `strava_get`) to `data_collector/handler.py`
- Added `sync_segments()` mirroring V1 `build_segments()` — calls Strava `GET /activities/{id}?include_all_efforts=true`, filters `pr_rank <= 3`, writes `data/segments.json` to S3
- Added IAM `s3:PutObject` permission on `data/*` for the collector Lambda role (`collector_stack.py`)
- Added `FRONTEND_BUCKET` env var to Lambda
- Added `scripts/deploy_frontend.ps1` and `scripts/deploy_frontend.sh` with `--exclude` flags to permanently prevent S3 sync from overwriting Lambda-managed files

**Files Changed:**
- `cdk/fitness_dashboard_aws/lambda/data_collector/handler.py`
- `cdk/fitness_dashboard_aws/collector_stack.py`
- `scripts/deploy_frontend.ps1` ← **use this for all future deployments**
- `scripts/deploy_frontend.sh`

**Deployment Rule Going Forward:** Never run bare `aws s3 sync docs/ s3://...`. Always use `scripts/deploy_frontend.ps1` which excludes the four Lambda-managed files.

---

#### 2. Activity Heatmap Missing Activities (Overview Page)
**Issue:** Heatmap showing sparse data — only ~90 days of activities visible on the 1-year view.

**Root Cause:** `sync_activities()` default window was 90 days. The frontend requests 365 days for the heatmap, but DynamoDB only had 90 days of data.

**Fix:** Changed `sync_activities()` default from 90 → 400 days in `data_collector/handler.py`. Triggered one-time Lambda run with `{"backfill_days": 400}` to backfill historical data (278 activities synced).

---

#### 3. Cycling Power Curve Chart vs Card Mismatch
**Issue:** Power curve chart annotation showed ~358W for 5min, card showed 346W.

**Root Cause:** `formatDurationLabel(270s)` and `formatDurationLabel(300s)` both return `"5min"`. The chart used `labels.indexOf('5min')` which found index 86 (270s = 358W) instead of index 89 (300s = 346W).

**Fix:** Added `secs` field to `powerBests` array in `cycling.html`. Changed `buildPowerCurveChartLine()` to use `data.findIndex(d => d.secs === N)` for exact second-based index lookup instead of label string matching.

**File Changed:** `docs/cycling.html` (two small changes, no other logic affected)

---

#### 4. Running 5k/10k Best Times Not Displaying
**Issue:** Running page showed `—` for 90-day 5k and 10k best times.

**Root Cause:** V2 `sync_athlete()` stored only the raw Intervals.icu athlete profile. Unlike V1 which stored `pb_5k`/`pb_10k` in `athlete.json`, V2 never calculated or stored these values. The running page reads `athlete.pb_5k` and `athlete.pb_10k` — both always null.

**Initial (Wrong) Fix Attempted:** Calculated PBs by scanning DynamoDB activities and estimating time from `average_speed`. This gave inaccurate results (25:34 instead of 19:56) because activity speed data is not precise enough and the 15% distance tolerance included non-PB runs.

**Correct Fix:** Added `get_running_pbs()` to `data_collector/handler.py` which calls Intervals.icu `GET /pace-curves?type=Run&curves=all` (all-time best pace curve). Reads `distance[]` and `values[]` arrays directly to find exact 5k (19:56) and 10k (41:45) times. This is the same authoritative source as the Intervals.icu UI.

**File Changed:** `cdk/fitness_dashboard_aws/lambda/data_collector/handler.py` only

---

#### 5. Running Activity Cards Missing Pace
**Issue:** Last 14 days activity cards on running page showed `—` for pace.

**Root Cause:** `_normaliseActivity()` in `data-loader.js` did not map `average_speed` → `avg_speed`. The running card template used `a.avg_speed` which was always undefined.

**Fix:** Added `avg_speed: a.average_speed != null ? a.average_speed : (a.avg_speed ?? null)` to `_normaliseActivity()` in `docs/assets/js/data-loader.js`.

---

#### 6. Rowing All-Time 2k/5k Bests Not Displaying
**Issue:** Rowing page showed `—` for 2K and 5K all-time bests.

**Root Cause:** `DATA.loadAll()` fetched only 90 days of activities. Rowing PB activities were older than 90 days.

**Fix:** `loadAll()` in `data-loader.js` now accepts optional `activityDays` parameter (default 90). `rowing.html` calls `DATA.loadAll({ activityDays: 400 })` to load full history.

---

### Lambda-Managed S3 Files (Never overwrite with s3 sync)
These four files are written by the Lambda collector on every run. The repo contains stale/empty placeholder versions that must never be synced to S3:

| File | Written by | Content |
|------|-----------|---------|
| `data/segments.json` | Lambda `sync_segments()` | Strava PR/top-3 segment efforts |
| `data/power_curves_90d.json` | Lambda `sync_curve()` | 90-day power curve from Intervals |
| `data/pace_curves_90d.json` | Lambda `sync_curve()` | 90-day pace curve from Intervals |
| `data/hr_curves_90d.json` | Lambda `sync_curve()` | 90-day HR curve from Intervals |

---

### Deployment Commands (V2)

**Lambda deploy (CDK):**
```powershell
cd C:\Users\leeho\Documents\Claude.ai\Fitness-Dashboard_AWS\repo\cdk
cdk deploy FitnessDashboardCollector --require-approval never --exclusively
```

**Frontend deploy (always use script, never bare s3 sync):**
```powershell
cd C:\Users\leeho\Documents\Claude.ai\Fitness-Dashboard_AWS\repo
powershell -ExecutionPolicy Bypass -File scripts\deploy_frontend.ps1
```

**Trigger Lambda manually (test tab, payload `{}`):**
Lambda function: `fitness-dashboard-data-collector`
Console: https://eu-west-2.console.aws.amazon.com/lambda/home?region=eu-west-2#/functions/fitness-dashboard-data-collector

---

### Current Branch
`fix/power-chart-label-mismatch` — contains all fixes from this session. Merge to main after verification.

---

## Session: 2026-04-11 — CloudWatch Ops Dashboard

### Changes Delivered

#### 1. TrainingOS-Ops CloudWatch Dashboard
**Objective:** Native AWS ops dashboard with manual sync trigger — no frontend changes.

**What was built:**
- New `FitnessDashboardSyncWidget` Lambda added to `FitnessDashboardApi` CDK stack
- Reads last sync timestamp from `/aws/lambda/fitness-dashboard-data-collector` CloudWatch Logs
- Invokes `fitness-dashboard-data-collector` asynchronously on button click
- CloudWatch custom dashboard `TrainingOS-Ops` with 8×4 widget
- IAM role scoped to `lambda:InvokeFunction` + `logs:DescribeLogStreams` on collector

**Files Changed:**
- `cdk/fitness_dashboard_aws/api_stack.py` — SyncWidgetRole, SyncWidgetFunction, CfnDashboard
- `cdk/fitness_dashboard_aws/lambda/sync_widget/handler.py` — new Lambda handler

**Result:** Dashboard live at CloudWatch → Dashboards → TrainingOS-Ops. Last sync timestamp and Trigger sync now button both working.

**Deploy note:** CloudShell must be on `fix/power-chart-label-mismatch` branch. `main` branch does not have this code.

---

## Session: 2026-04-11 (continued) — Sync button fix

**Issue:** Button in TrainingOS-Ops dashboard did nothing.

**Root cause:** `cwdb-action` HTML tag is not processed by the CloudWatch dashboard iframe renderer despite being documented. Multiple syntax variations tried — all failed silently.

**Fix:** Replaced `cwdb-action` with a plain `<a href>` link to a new `GET /trigger-sync` API Gateway endpoint backed by `fitness-dashboard-trigger-sync` Lambda. Opens in new tab, returns plain text confirmation, invokes `fitness-dashboard-data-collector` async.

**Verified:** CloudWatch Logs confirm multiple invocations at 11:51 UTC triggered by button clicks from the dashboard.

**Files changed:**
- `cdk/fitness_dashboard_aws/api_stack.py` — added TriggerSyncRole, TriggerSyncFunction, GET /trigger-sync route
- `cdk/fitness_dashboard_aws/lambda/trigger_sync/handler.py` — new Lambda
- `cdk/fitness_dashboard_aws/lambda/sync_widget/handler.py` — button changed to plain href link

## Session: 2026-04-23 — Phase 8 Chart Truncation Fix

### Issue: Chart Right-Side Truncation (GitHub Issue #5)

**Reported Issue:** All time-series charts on activity.html showed visible truncation on the right side with dead space. Multiple prior attempts to fix had worsened the issue.

**Symptoms:**
- Power, HR, cadence, and speed charts clipped on right edge
- Last data points not visible
- Inconsistent chart widths across different chart types
- Dead space visible between chart area and container edge

**Root Causes Identified:**

1. **Insufficient y-axis width:** Charts were using `width = 50px` which was inadequate for 3-digit power values with 'W' suffix
2. **Incomplete x-axis padding removal:** `afterFit` only removed `paddingRight`, leaving `paddingLeft` intact
3. **Inconsistent axis configurations:** Different chart types had varying y-axis width settings
4. **Scale merging logic:** The spread operator `{...baseScales,...scalesOpts}` could allow individual chart configs to override critical settings
5. **Missing explicit padding:** Layout padding wasn't setting all four sides explicitly

**Fix Applied (Commit f81ae23):**

Updated `makeChart()` function in `docs/activity.html`:
- Increased y-axis width from 50px to 56px (base configuration)
- Added explicit tick padding control (`padding: 0` for x-axis, `padding: 4` for y-axis)
- Enhanced `afterFit` on x-axis to remove both `paddingLeft` and `paddingRight`
- Improved scale merging logic to preserve critical `afterFit` settings
- Set explicit layout padding for all four sides: `{top:0, right:0, bottom:0, left:0}`
- Applied consistent 56px y-axis width across ALL chart types:
  * Primary trace charts (power/pace)
  * HR trace chart
  * Cadence/Speed charts
  * Duration curve charts
  * Elevation profile overlay axes (yR1, yR2, yR3, yR4)

**Files Changed:**
- `docs/activity.html` (makeChart function + 10 individual chart configurations)

**Testing Required After Deploy:**
1. Open activity.html on live URL
2. Inspect canvas elements with DevTools
3. Verify charts extend fully to container right edge
4. Test cycling, running, and rowing activities
5. Confirm uniform chart widths across all chart types

**Outstanding Investigation:**
If truncation persists after this fix, the issue is likely:
- Container div CSS width problem (check parent element computed styles)
- Chart.js version-specific rendering behavior
- Browser-specific canvas rendering differences

**Deploy Command:**
```bash
cd ~/fitness-dashboard-aws && git pull && bash scripts/deploy_frontend.sh
```

---

## Session: 2026-04-23 — GitHub Issue #5: Upcoming Events Sync

### Issue: Upcoming Events Showing Stale Past Events

**Reported Issue:** Frontend displays March/April 2026 events in "Upcoming Events" section, all of which are in the past (current date: April 23, 2026).

**Symptoms:**
- `data/upcoming_events.json` contains events from March 31 - April 14, 2026
- All events shown as "upcoming" are actually past events
- Calendar view shows no future events despite having scheduled workouts

**Root Cause:**
V2 AWS migration never ported the upcoming events sync from V1. The `upcoming_events.json` file in the repository is static data from the old V1 system. The Lambda data collector had no function to fetch fresh upcoming events from Intervals.icu.

**Fix Applied (Commit c131e4c):**

Added `sync_upcoming_events()` function to Lambda handler:
- Fetches events from Intervals.icu `/athlete/i5718022/events` API endpoint
- Date range: today + 14 days (rolling window)
- Writes to S3 `data/upcoming_events.json` (replaces stale static file)
- Runs automatically every day at 06:00 UTC alongside other sync functions
- Returns: `{"count": N, "date_range": "YYYY-MM-DD to YYYY-MM-DD", "s3_write": True}`

Updated deploy script exclusions:
- Added `--exclude "data/upcoming_events.json"` to `scripts/deploy_frontend.sh`
- Prevents frontend deploys from overwriting Lambda-managed file
- Consistent with existing exclusions for segments, curves, and streams

**Files Changed:**
- `cdk/fitness_dashboard_aws/lambda/data_collector/handler.py` (added function + handler call)
- `scripts/deploy_frontend.sh` (added exclusion)

**Testing Required After Deploy:**
1. Deploy Lambda: `cd cdk && cdk deploy FitnessDashboardCollector --require-approval never --exclusively`
2. Trigger manually: `aws lambda invoke --function-name fitness-dashboard-data-collector --payload '{}' --cli-binary-format raw-in-base64-out response.json`
3. Check logs: `aws logs tail /aws/lambda/fitness-dashboard-data-collector --since 5m | grep "upcoming"`
4. Verify S3 file: `aws s3 cp s3://fitness-dashboard-frontend-656370357696/data/upcoming_events.json - | jq '.[0] | {name, start_date_local}'`
5. Expected: Events from April 23, 2026 → May 7, 2026 (today + 14 days)
6. Verify frontend displays future events, not past events

**Deploy Command:**
```bash
cd ~/fitness-dashboard-aws && git pull
export PATH=~/cdk-local/node_modules/.bin:$PATH
cd cdk
cdk deploy FitnessDashboardCollector --require-approval never --exclusively
```

---

## Session: 2026-04-24 — GitHub Issue #5 Resolution Complete

### Issue #5: Upcoming Events Not Displaying (RESOLVED)

**Final Status:** ✅ FULLY RESOLVED

**Problem Summary:**
Frontend displayed "0 events" despite having upcoming events scheduled in Intervals.icu. Root cause was three-fold:
1. V2 Lambda never had upcoming events sync (not ported from V1)
2. Wrong API endpoint URL (double 'i' prefix causing 403)
3. Browser caching preventing fresh data display

**Resolution Timeline:**

**Commit c131e4c** - Initial implementation
- Added `sync_upcoming_events()` function to Lambda handler
- Fetches events from Intervals.icu for today + 14 days
- Writes to S3 `data/upcoming_events.json`
- Added to deploy script exclusions
- **Bug:** Used `/athlete/i5718022/events` instead of `/athlete/5718022/events`

**Commit a35a67a** - Documentation
- Added comprehensive CHANGELOG entry with root cause analysis

**Commit 5b58a93** - API endpoint fix
- Fixed double 'i' prefix bug in events API URL
- Changed from `/athlete/i{ATHLETE_ID}/events` to `/athlete/{ATHLETE_ID}/events`
- ATHLETE_ID constant is already `"5718022"` (numeric only, no prefix)
- Resolved 403 Forbidden error

**Commit 217b15a** - Browser cache fix
- Added `{ cache: 'no-cache' }` to both `fetch('data/upcoming_events.json')` calls
- Frontend was caching old March/April stale data
- CloudFront served fresh data but browser wouldn't fetch it

**Verification Steps Completed:**
1. ✅ Lambda deployed with corrected endpoint
2. ✅ Manual invocation successful: `{"count": 8, "date_range": "2026-04-24 to 2026-05-08", "s3_write": true}`
3. ✅ S3 file updated with fresh events (April 25 - May 8, 2026)
4. ✅ CloudFront invalidation completed
5. ✅ Frontend displays 4 events within 7-day window:
   - April 25: Z2 Easy Ride — 45min pre-Liege
   - April 26: ECRO: Liege Monument
   - April 28: ZRL R4-4: Double Span Points
   - April 30: Group Run — steady Z2/Z3, optional quality
6. ✅ Calendar view shows upcoming events on correct dates
7. ✅ Auto-sync scheduled for daily 06:00 UTC via EventBridge

**Technical Details:**
- Intervals.icu API endpoint: `GET /athlete/5718022/events?oldest=YYYY-MM-DD&newest=YYYY-MM-DD`
- Authentication: HTTP Basic Auth with `API_KEY:{secret}` from Secrets Manager
- Data format: JSON array of event objects from Intervals.icu calendar
- Frontend filter: Shows events within next 7 days only (configurable in code)
- S3 file: `data/upcoming_events.json` (Lambda-managed, excluded from deploys)
- Cache strategy: `no-cache` on frontend, CloudFront caches with invalidation on sync

**Lessons Learned:**
1. Always verify API endpoints match V1 working implementation
2. ATHLETE_ID constant usage: numeric `"5718022"` for most endpoints, `"i5718022"` only for activity-specific calls
3. Browser caching requires explicit `cache: 'no-cache'` for frequently-updated JSON files
4. CloudFront invalidation alone insufficient if browser has cached response
5. Testing sequence: Lambda → S3 → CloudFront → Browser (each layer can cache)

**Files Modified:**
- `cdk/fitness_dashboard_aws/lambda/data_collector/handler.py` - Added sync function
- `scripts/deploy_frontend.sh` - Added exclusion for upcoming_events.json
- `docs/index.html` - Added cache-busting to fetch calls
- `CHANGELOG.md` - Documentation

**Issue Status:** CLOSED ✅

---
