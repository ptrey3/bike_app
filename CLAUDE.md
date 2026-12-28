# Working on Fullerton Loop 2.0

Start with [README.md](README.md) for the rider workflow, [QUICKSTART.md](QUICKSTART.md) for the two hosts and [IMPORTS.md](IMPORTS.md) for supported formats. Use a feature branch and synthetic data. A useful first task is to follow a generated ride from import review through storage, replay and a JSON backup.

## Development loop

Use Node.js 24, npm and Python 3. Run these commands from the repository root.

```sh
npm ci
npm test
npm run verify
npm run example
npm run dev
```

The test and development scripts rebuild the templates and assets. Restart after source changes. For a build without starting the server, run `npm run build`. Never edit generated `build/pages.js`. Keep local state, exports, service configuration and credentials out of commits.

### Exercise a complete goal workflow

`npm run example` writes optional fixtures without touching a database. Use Rider A for the ordinary import flow. For the [25-lap example](README.md#try-25-synthetic-laps-locally), sign in as an empty local Rider B and open **My rides → Export & restore → Restore → Choose backup**. Select `.local/fullerton-synthetic-laps.json`, review the records and confirm the restore. Save **45:00** in **Insights**, check older laps until all 25 match and verify two goal hits. The 43:08 loaner lap stands alone. It cannot win a repeated-setup comparison.

The loopback host supplies the `examples-local` marker only for Rider B on `/insights`. Only that mode passes `examples:true` to the goal scan, which then considers only titles beginning with `Synthetic demo · Fullerton · `. Keep route and timing checks active in both modes. Never opt a production profile into this mode. The examples contain invented sensor, equipment and weather readings, with no account data, goals or garage presets. Both local profiles are accessible to anyone using the computer.

## Find the right layer

| Area | Start here |
| --- | --- |
| Player, handlebars, controls and chapter links | `worker/ride.html`, `assets/ride/player.js`, `vehicle.js`, `style.css` |
| Family hunt and patches | `assets/ride/hunt.js`, `hunt.css`, `trail-badges.js`, `tests/hunt.test.mjs` |
| Terrain, scenery, light and fallback | `assets/ride/trail.js`, `fl4-landmarks.js`, `vegetation.js`, `fallback.js` |
| Course, timing and GPS matching | `course-data/PUBLIC-DATA.md`, `assets/ride/course.js`, `shared.js`, `alignment.js`, `pace.js`, `activity.js` |
| Ride guide and ghost | `assets/ride/guide.js`, `ride-panel.js`, `saved.js`, `rival.js`, `ghost.js`, `guide.css` |
| Pacific starts, weather and reduced motion | `assets/ride/daylight.js`, `conditions.js`, `atmosphere.js`, `assets/lab/trip.js` |
| Fullerton goals and lap patterns | `assets/lab/goals.js`, `patterns.js`, adjacent styles, `worker/server.js`, `drizzle/0001_rider_goals.sql` |
| Library, import and export | `worker/library.html`, `assets/lab/library.js`, `import.js`, `review.js`, `transfer.js`, `replay.js` |
| History, equipment and scenarios | `assets/lab/insights.js`, `setup.js`, `plan.js`, `trip.js` and adjacent styles |
| Identity and persistence | `host/worker.mjs`, `host/access.mjs`, `host/dispatch.mjs`, `worker/server.js`, `drizzle/` |
| Local demo and examples | `host/dev.mjs`, `host/example.mjs`, `host/sample-laps.mjs`, `tests/fixtures/` |

### Database upgrades

Run [0000_rider_library.sql](drizzle/0000_rider_library.sql) on a fresh database before [0001_rider_goals.sql](drizzle/0001_rider_goals.sql). The local host records and applies pending migrations on startup. Apply pending migrations to the intended D1 database separately before an authorized upgrade. The owner-scoped `/api/goal` endpoint reads, replaces or deletes a single goal with GET, PUT or DELETE. The response contains `seconds`, an integer from 600 through 86400 or `null` when unset. Version 1 library backups omit this separate preference.

## Preserve these behaviors

- **Ride time.** Keep the displayed course distance distinct from the scenery coordinate system. Apply playback multipliers only to the player clock. Compare gaps at the same distance. Include recorded stops in splits and leave uncertain GPS sections blank. Preserve one-based chapter links.
- **Trail hunt.** Clues use renderer stations converted by `course.fromScene`. Draw the preview without moving the lap, running its clock or writing rider data. Check exit from both a moving and paused ride. Keep the [Tabler notice](assets/ride/TABLER-LICENSE.txt) with the menu icons.
- **Ghost.** Sample the reference at the current elapsed second. Project its mapped station once into scene coordinates. The scaled target already owns its time and speed. Keep map and timeline markers synchronized when paused or seeking. Suppress unreliable comparisons. The on-trail rider appears only when close ahead.
- **Goals.** Distinguish session goals, saved goals and recorded references. **Break 50** means 2,999 elapsed seconds. Preserve `/#personal=1`, `/?ride=ID#personal=1` and `/?against=ID`. Check up to eight GPS candidates per batch, verify full clockwise tracks with `libraryPace` and deduplicate overlapping laps. Compare the median of the latest three laps with the previous three. Require repeated chapter overruns before suggesting a focus.
- **Patterns.** Pass the same checked summaries and saved goal to `mountPatterns`. Use recorded setup snapshots. Keep the fastest single lap separate from group medians. Require at least three laps in each of two groups for a comparison. Use three-hour Pacific windows and show missing values, sample sizes and the factors shared by a matched subset. A difference alone cannot establish its cause.
- **Daylight.** Load the bundled `suncalc.js` before `daylight.js` in both templates. Use `LoopLight` for Pacific wall time, including daylight saving transitions. Restrict solar estimates to Fullerton. Keep calendar events generic and UTC. Retain the [SunCalc BSD-2-Clause notice](assets/ride/SUNCALC-LICENSE.txt).
- **Conditions.** Preserve a saved start as an instant, including the repeated autumn hour. Apply logged or manually selected weather, wind and motion preferences to the scene only. Keep these controls local to the tab and independent of the planner’s wind model. Avoid remote weather lookups.
- **Evidence.** Compute Insights from dated, timed rides. Missing readings differ from zeros. A setup’s typical watts are separate from recorded power. Preserve the coverage checks, direction-sensitive preview matching and explicit pair selection in Compare.
- **Planning.** Use SI units internally. Count rider, bike and cargo once. Add stopped time once. Keep modeled assumptions and observed measurements distinct.
- **Transfer.** Parse originals locally, render imported text safely and require confirmation before saving. Restore is insert-only. Keep the versioned JSON field list, size limits and duplicate checks. Test interrupted batches and spreadsheet formula handling. Preserve the ability to read prior backup versions when changing the format.
- **Access.** Only the host may supply identity. Check origin and viewer, scope every database operation to the verified owner and retain edit-version checks. Keep the demo on loopback. Never log tokens or activity bodies. Add ordered migrations and test both new and existing databases.
- **Data provenance.** Preserve [map attribution and generation instructions](course-data/PUBLIC-DATA.md). Use open course data and synthetic fixtures. Keep provider access, remote solar lookups and personal activity records out of the build.

## Before a pull request

For a focused regression pass on goals, examples, patterns and ghost timing, run

```sh
node --test tests/goals.test.mjs tests/sample-laps.test.mjs tests/patterns.test.mjs tests/rival.test.mjs
```

Run `npm test` and `npm run verify`. Check the changed workflow on phone and desktop layouts. For rider-facing changes, exercise the two local accounts, a scrub near each end of the course and a sign-out. For transfer changes, export a synthetic library, restore it twice and check that the second pass leaves saved records intact. For planner changes, compare identical A/B inputs before varying a single setting.

Review `git diff` and `git status`. Include test results, any unverified behaviors and synthetic screenshots where useful. Deployment is a separate action.
