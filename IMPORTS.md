# Local cycling import

Import the named export `importFiles` from `assets/lab/import.js`. The module has no runtime packages. It expects browser File/Blob, DOMParser, TextDecoder and DecompressionStream supporting gzip and deflate-raw. There is no network access or persistence. Render all text as textContent. Filenames are returned for errors and skips only. Titles and bike labels can be user-entered, so review the results before sharing.

    for await (const item of importFiles(input.files, {units:'mi', signal})) {
      if (item.ride) review(item.ride)
      else report(item.file, item.error ?? item.skipped)
    }

## Data

A ride contains title, sport ('Ride'), source, distance (m), optional UTC start string, elapsed and moving (s), gain (m), hr (bpm), power (W), cadence (rpm), temp (°C), providerId, bike, unclassified and points. An absent or generic sport gives unclassified=true. Known noncycling activities are skipped. Each GPS sample holds [latitude, longitude, elevation m, elapsed s, cumulative m, heart rate, power, cadence]. Unavailable sample values are null. GPX plans can have no timestamps. No timestamp is invented for missing point times. Each track or course is a separate result. Segments belong to the same ride and GPS gaps add no straight-line distance. Avoid plotting straight lines across gaps where cumulative distance is unchanged but coordinates jump.

Activity totals take priority over simplified points. Where source totals are missing, distance comes from successive odometer deltas or GPS great-circle steps, moving time from intervals over 0.5 m/s, gain from positive elevation changes with 2 m downward hysteresis, and sensor summaries from available sample means. The FIT timer is a fallback for absent FIT moving time. Clock intervals include recorded stops. Pauses without observations cannot be positioned within an interval. Simplification retains endpoints and prioritizes stationary interval endpoints and segment breaks. At most 7,500 GPS points per ride are retained. Summary-only rides have no points.

English CSV headings are expected. Bare display distances default to km. Set units to mi for imperial display distances, climb in feet and temperature in Fahrenheit. Strava duplicate raw metre and elapsed columns take precedence. Strava activity dates without an offset are assumed UTC, other dates with no timezone use the browser's local time. A CSV filename reference can join a unique matching GPS basename at the same ZIP depth, ignoring the gzip suffix. A corrupt original still permits summary fallback. Cross-archive deduplication is the caller's responsibility.

## Limits and verification

Up to 1 GiB total input, 1 GiB expanded content, 20,000 directory entries, 20,000 results, 32 MiB per activity file, 128 MiB per nested ZIP, three ZIP layers, 150,000 raw measurements per ride. ZIP supports stored and deflated entries. No ZIP64, encrypted, multipart or concatenated FIT support. FIT handles standard cycling session, course and record fields. Unknown/developer fields are skipped. No device details, contact fields, profile names, descriptions or serial numbers enter the returned object.

Run `node --test tests/import.test.mjs` with Node 24 and Python 3. The tests use synthetic data and a Python ElementTree adapter for the browser's XML DOM subset. They do not verify particular browser builds or private provider exports.

References include the [Garmin FIT activity specification](https://developer.garmin.com/fit/file-types/activity/), [protocol](https://developer.garmin.com/fit/protocol/), [field number reference](https://github.com/dtcooper/python-fitparse/blob/master/fitparse/profile.py), [Strava export information](https://support.strava.com/en-us/articles/15401919-how-do-i-export-my-strava-data) and [community reports of older Strava GPX codes](https://stackoverflow.com/questions/61903437/what-do-the-strava-gpx-type-type-elements-mean). The implementation is independent of the Garmin SDK.
