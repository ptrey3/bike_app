# Local cycling import

## Import rides and courses

Open **Journal → Import files**. Select one file, several files, a Strava export ZIP or a Garmin export ZIP. You can drop files onto the picker. For a Strava export, keep `activities.csv` and the original activity files together so a summary can supply a title or bike name for its GPS recording.

1. Check units for CSV files with unlabelled distances. Changing units during review scans the files again and resets your choices.
2. Read the separate ride and course counts. **Select all cycling** includes recognized cycling records. Check each unclassified item individually if it belongs in your cycling library. Expand **items to review** for file errors and skipped activities.
3. If a planned GPX track has simulated times, choose **Use as course** on that row. **Keep as ride** restores the original preview before saving.
4. Optionally select a **Garage setup**. The preview shows which equipment, weights and planning settings will be copied and how many selected rides lack a bike. This applies across all pages. The importer leaves courses, rides with an imported bike and existing library setups alone. Typical watts stay separate from measured power. Preset notes, custom fields and conditions are excluded.
5. Confirm the selection and save. Changing a selection, course choice or setup clears confirmation. If a batch fails, **Review remaining** shows items to retry.

When GPS updates an existing summary, a saved bike takes priority over a selected Garage setup. If the summary has no bike, the importer can fill missing equipment fields. Your notes, custom fields, conditions and existing equipment values stay in place. Expand **Affected rides** in the results to see which setups were skipped or only partly applied.

Only the selected, processed records go to the signed-in rider's library. The original files stay on this device. GPS points, dates, titles, sensors and bike names can still identify a rider. Keep your originals if you need every point.

| File | How it is handled |
| --- | --- |
| GPX `trk` | Timed tracks default to rides. Untimed tracks become courses. Partly timed or inconsistent clocks are rejected. |
| GPX `rte` | Route points always become a course, even when they include target times. The line connects supplied points directly. Sparse waypoints cannot recover missing trail bends. |
| TCX | Each `Activity` is processed independently. Each `Course` needs a GPS track with at least two positions. A list of cues alone is insufficient. |
| FIT | Activity sessions and course files are supported. A course keeps its GPS track even when it contains virtual pacing or session data. |
| CSV | English activity summaries can stand alone or accompany original GPS files. A summary alone cannot supply a replay. The importer skips spreadsheet rows marked Course or Setup. Restore a JSON backup or import a GPX file to recover course geometry. |
| ZIP and GZIP | Stored and deflated ZIP members, nested Garmin archives and individual compressed activities such as `.fit.gz` and `.gpx.gz` are supported within the limits below. |

Courses keep title, source, distance, GPS geometry and available elevation or gain. The library stores them without dates, elapsed times, sensor readings or setup defaults. They can be used for planning and stay out of ride totals and goal histories. A GPX track with valid times alone cannot distinguish a real effort from a simulated ride. Check the preview before saving.

**A recorded ride can have GPS without a clock.** If a TCX Activity or FIT recording has positions but lacks elapsed time, it keeps its start date and sensor readings when available. Review shows it as a recorded ride. A matching CSV can supply the missing duration. The importer leaves individual point times blank, so a summary clock alone cannot reproduce the rider’s pace.

## Reader API

Import the named export `importFiles` from `assets/lab/import.js`. The module has no runtime packages. It expects browser File/Blob, DOMParser, TextDecoder and DecompressionStream supporting gzip and deflate-raw. There is no network access or persistence. Render all text as textContent. Filenames are returned for errors and skips only. Titles and bike labels can be user-entered, so review the results before sharing.

    for await (const item of importFiles(input.files, {units:'mi', signal})) {
      if (item.ride) review(item.ride)
      else report(item.file, item.error ?? item.skipped)
    }

## Data

A ride contains title, sport ('Ride'), source, distance (m), optional UTC start string, elapsed and moving (s), gain (m), hr (bpm), power (W), cadence (rpm), temp (°C), providerId, bike, unclassified and points. An absent or generic sport gives unclassified=true. Known noncycling activities are skipped. Each GPS sample holds [latitude, longitude, elevation m, elapsed s, cumulative m, heart rate, power, cadence]. Unavailable sample values are null. GPX plans can have no timestamps. No timestamp is invented for missing point times. Each track or course is a separate result. Segments belong to the same ride and GPS gaps add no straight-line distance. Avoid plotting straight lines across gaps where cumulative distance is unchanged but coordinates jump.

Activity totals take priority over simplified points. Where source totals are missing, distance comes from successive odometer deltas or GPS great-circle steps, moving time from intervals over 0.5 m/s, gain from positive elevation changes with 2 m downward hysteresis, and sensor summaries from available sample means. The FIT timer is a fallback for absent FIT moving time. Clock intervals include recorded stops. Pauses without observations cannot be positioned within an interval. The importer keeps both sides of each segment break, then prioritizes the ends of stops when reducing a track to 7,500 points. If the segment boundaries alone exceed that limit, split the file into smaller tracks. Summary-only rides have no points.

English CSV headings are expected. Bare display distances default to km. Set units to mi for imperial display distances, climb in feet and temperature in Fahrenheit. Strava duplicate raw metre and elapsed columns take precedence. Strava activity dates without an offset are assumed UTC, other dates with no timezone use the browser's local time.

A CSV filename reference can join a unique matching GPS basename within the same archive or selection, ignoring the gzip suffix. When both records have dates, their starts must be within one minute. Otherwise their distances must agree within 50 metres or 10% of the original distance, whichever is larger. Skipped activities and planned courses leave the summary available for a later matching recording. With no compatible recording, the summary remains separate. The reader sets `recorded: true` for TCX or FIT activities that still have GPS geometry without an elapsed time after pairing. Cross-archive deduplication is the caller's responsibility.

## Limits and verification

Up to 1 GiB total input, 1 GiB expanded content, 20,000 directory entries, 20,000 results, 32 MiB per activity file, 128 MiB per nested ZIP, three ZIP layers, 150,000 raw measurements per ride. ZIP supports stored and deflated entries. No ZIP64, encrypted, multipart or concatenated FIT support. FIT handles standard cycling session, course and record fields. Unknown/developer fields are skipped. No device details, contact fields, profile names, descriptions or serial numbers enter the returned object.

Run `node --test tests/import.test.mjs tests/import-courses.test.mjs tests/import-recordings.test.mjs tests/review.test.mjs` with Node 24 and Python 3. The tests use synthetic data and a Python ElementTree adapter for the browser's XML DOM subset. They do not verify particular browser builds or private provider exports.

References include the [Garmin FIT activity specification](https://developer.garmin.com/fit/file-types/activity/), [protocol](https://developer.garmin.com/fit/protocol/), [field number reference](https://github.com/dtcooper/python-fitparse/blob/master/fitparse/profile.py), [Strava export information](https://support.strava.com/en-us/articles/15401919-how-do-i-export-my-strava-data) and [community reports of older Strava GPX codes](https://stackoverflow.com/questions/61903437/what-do-the-strava-gpx-type-type-elements-mean). The implementation is independent of the Garmin SDK.
