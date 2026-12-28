# Changelog

## 2.0

### Ride and replay

- The ride guide previews up to a quarter mile of elevation, shows the distance to the next chapter and opens all 24 splits. Chapter links jump to a specific point on the illustrated lap.
- **Ghost** adds a comparison rider for a practice lap, time goal or recorded GPS reference. The rider appears close ahead. Map and timeline markers follow the reference at the current elapsed time. The time gap compares riders at the same distance. Uncertain GPS sections stay blank.
- **Time and weather** supports Pacific departure times, Morning, Midday and Golden hour presets, clouds, fog, rain, wind and reduced animation. Replays can use logged starts and conditions. The visual preview leaves the ride clock unchanged and makes no forecast requests. [SunCalc v1.9.0](https://github.com/mourner/suncalc/tree/v1.9.0) runs locally under the [BSD-2-Clause license](assets/ride/SUNCALC-LICENSE.txt).

### Fullerton goals and patterns

- **Insights** saves one elapsed goal per rider. Choose **Break 50** for 49:59, select 45:00 or 40:00, or enter a custom time. Preview required average speed and chapter budgets, edit or delete the goal, race it or replay your latest matched lap against it.
- Complete clockwise GPS matches drive goal counts, best and latest times, a comparison of the last three laps with the prior three and repeated chapter overruns. Check older candidates in batches of up to eight.
- **Lap patterns** separates the fastest individual lap from repeated group medians. Explore equipment, three-hour Pacific start windows, weather, traffic, effort, power and stops. Comparisons require at least three laps in each of two groups. Shared factors narrow the sample where available.
- `npm run example` now includes an optional [25-lap synthetic backup](README.md#try-25-synthetic-laps-locally). Restore `.local/fullerton-synthetic-laps.json` through **Export & restore** in an empty local Rider B profile. The invented laps illustrate repeated setups and a one-off fast ride. Nothing is imported automatically.

**Upgrade note.** Apply [0001_rider_goals.sql](drizzle/0001_rider_goals.sql) after the library migration for existing D1 installations. The local demo runs pending migrations at startup. Saved goals remain separate from version 1 library backups.

### History and planning

- Insights compares four or twelve weeks with the preceding period. Select a week, inspect equipment and conditions, or compare repeat efforts using course and effort evidence.
- Compare adds a chapter chart and **Ride B against A** for two matching Fullerton laps. Other timed rides retain their overall comparison.
- The planner shows both estimated returns, including stops, and Fullerton sunset margins. Open a goal in the player or download a generic calendar event. Imported routes support Pacific scheduling without local solar estimates.

### Library portability

- **Export & restore** downloads version 1 JSON backups, CSV summaries and individual GPX tracks. Large JSON backups split into independently restorable parts.
- Restore validates each file before saving. Existing rides and setup names are preserved. An interrupted restore can resume by retrying the same part.
- Manual rides recalculate moving time when recorded stop minutes change.

## 1.0

- Introduced the illustrated clockwise Fullerton Loop using open map geometry and USGS terrain, interactive playback and a chapter map.
- Added reviewed cycling imports, saved ride replays, bike setups, side-by-side comparisons and two-scenario estimates.
- Added a loopback SQLite demo, a separate authenticated Worker adapter and synthetic examples.
