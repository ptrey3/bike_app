# Fullerton Loop 2.0

Ride a virtual 11.05-mile lap in Fullerton, California. Drag the elevation profile to jump from the shaded creek path to the ridge, Laguna Lake or the tunnels by the golf course. Try a sub-50-minute lap, follow a ghost rider and see where your own recorded laps gained or lost time.

The trail runs in the browser with WebGL and a simpler fallback. It works without a video stream, a fitness account or a map service. A separate sign-in and database layer keeps each rider’s library apart.

[Release notes](CHANGELOG.md) · [Running and hosting](QUICKSTART.md) · [Import formats](IMPORTS.md) · [Working with Claude Code](CLAUDE.md)

## Try a lap

Use Node.js 24 and npm. Python 3 is needed for the XML tests. The package lock has no external dependencies. From the repository root, run

```sh
npm ci
npm run build
npm test
npm run verify
npm run example
npm start
```

Open [the local demo](http://127.0.0.1:4173), select **Sign in** and choose **Rider A**. **Use synthetic data only.** Anyone with access to this computer can choose either demo rider. Keep the demo on loopback.

1. Press **Play**. Select **Menu → Chapters** to jump to a landmark, or open the map to see where you are. Select a chapter title and **Copy link** to share its position on the illustrated course.
2. Select **Menu → Ghost rider** for a practice partner. Open **Menu → Ride guide** to try a session goal in minutes or use a saved goal. The rider appears on the trail when close ahead. The blue markers on the map and timeline show the reference position at the same instant. The guide compares elapsed times at the same location.
3. Open **Menu → My rides → Import rides** and select `sample.gpx` from the repository’s generated `.local` directory. Review the selection and confirm the save. Open the ride and choose **Ride with this pace**.
4. Import the two generated ZIPs and the standalone FIT to try other routes and a summary-only ride. In **Garage**, save a bike setup. Apply it through **Edit ride** and record surface, weather and effort. Later changes to the preset leave that ride’s setup intact.

| Keyboard | Action |
| --- | --- |
| Space | Play or pause |
| ← / → | Move 0.05 mile |
| [ / ] | Previous or next chapter |
| Home / End | Jump to the start or finish |
| H / F / M | Change the cockpit view, toggle full screen or toggle sound |

Playback speed changes how quickly the ride advances. The bike computer still reports miles per hour in ride time. The temporary **Load GPX or TCX** option on the bike computer keeps the file in the tab. Save through **My rides** to keep it between visits.

Open **Menu → Time and weather** to set a Pacific date and start time or choose **Morning**, **Midday** or **Golden hour**. Try clear skies, clouds, fog or rain, set wind speed and direction, or reduce animation and handlebar movement. Replaying a saved lap uses its available start and weather details. **Use logged conditions** returns to them after an adjustment. Missing weather defaults to clear and snow appears as cloud cover. These visual settings leave the pace and saved ride unchanged. There is no forecast lookup.

## Take turns on a trail hunt

Choose **Trail hunt** from the ride to visit five landmarks together. Each correct answer earns a patch. Miss a clue and you get a hint, with no clock or penalty. A second round offers five different clues. **Exit hunt** or Escape returns you to the original ride with its playback, weather and ghost settings. Your patches last until you reload or leave the page. They are never saved to your journal.

| At the trailhead | Your first clue | The patch collection |
| --- | --- | --- |
| ![Player](docs/trail/ride.jpg) | ![Question at Sunny Hills](docs/trail/clue.jpg) | ![Completed hunt](docs/trail/patches.jpg) |

On the course map, tap a spot or focus the route and use the arrow keys, Home or End. Press Enter to go there. In **Menu**, the back button returns to the previous set of options. Closing the dialog resumes a playing ride and keeps a paused ride still.

## Aim for a lap in the 40s

Open **Insights** and select **Break 50**. The target is **49:59**, or **13.26 mph** over the illustrated lap including stops. With two minutes stopped, the moving average would need to be about **13.82 mph**. You can also choose **45:00**, **40:00** or enter a custom `mm:ss` from `10:00` to `1440:00`. Preview the 24 chapter budgets and choose **Save goal**. **Edit goal** lets you change or delete it.

- **Race goal** opens the simulation with a ghost following the target. The chapter budgets scale the illustrated pace to your elapsed goal. They cannot predict where you will stop.
- **Replay vs goal** uses your latest matched ride as the playback clock. **Race latest** and **Race best** use a recorded lap as the ghost. The guide distinguishes modeled and recorded references. Gaps in GPS coverage can hide the ghost or a split.
- Goal progress uses complete, timed clockwise GPX, TCX or FIT laps starting and ending near the courthouse. Insights checks the newest eight candidates first. Check older laps in batches of up to eight to extend the sample. Incomplete or uncertain matches, overlapping duplicates, manual entries and labeled simulations are excluded from ordinary goal results. GPS alone cannot detect every simulated track.

Best times and goal counts cover all checked laps, including rides recorded before the goal was saved. The trend compares the median of the latest three with the previous three. A chapter becomes a suggested focus when it runs at least three seconds over budget in at least 75% of the latest three to five laps. Review stops and conditions before drawing a conclusion.

### Try 25 synthetic laps locally

The optional `npm run example` command writes files without changing a library. Use the following example **only in an empty local Rider B profile**. Keep it separate from personal rides and online accounts.

1. Sign out of Rider A and choose **Rider B**. Open **My rides → Export & restore → Restore → Choose backup**.
2. Select `.local/fullerton-synthetic-laps.json`. Review the 25 rides, check **Save these records to my library** and select **Restore selected records**.
3. In **Insights**, save **45:00** and check older candidates until all 25 are matched. Two laps meet the goal. The fastest is a **43:08** midday loaner ride. In **Lap patterns**, compare the single fastest ride with the lowest median for a repeated setup.

The other 24 laps repeat each combination of two bikes, two tire choices and two Pacific start windows three times. The times, GPS drift, two stops per lap, sensors, setups and weather are invented. The course comes from the bundled public map and elevation data. This file includes no saved goal or garage presets. Only the local Rider B goal and pattern panels accept these labeled examples, and they consider only those examples. The ordinary history views can still show all saved records.

## Compare rides and plan another

**Lap patterns** uses the checked Fullerton laps. Expand **Compare equipment, starts and conditions** to inspect bike and tire combinations, tire pressures, three-hour Pacific start windows, weather, traffic, power, stopped time and other recorded details. A median comparison needs two groups of at least three laps each. The chart shows the middle 50% of each group. Expand a row to inspect its rides. Where available, **Compare similar laps** narrows the sample to shared factors such as equipment and effort. Differences can still reflect fitness, traffic or conditions.

The broader **Insights** history compares four or twelve weeks ending on the latest dated ride, or on a ride you choose through **Explore similar rides**. Pick distance, elapsed time, climbing or median power, then select a week. Missing readings reduce coverage. A change appears only when both periods have complete data for that measure.

**Repeat efforts** looks back through earlier rides, using GPS previews or a saved course name, distance and available ascent. Similar effort uses average power within 10% or perceived effort within one point. When both measures are present, both must agree. Setup and condition counts describe what you recorded. They cannot establish why one ride was faster.

**Compare** works with two timed rides. When both match the clockwise Fullerton course, select **Ride B against A** or a chapter in the split chart. The player uses B’s clock and A’s reference pace. Splits include stops. Uncertain GPS sections have no time comparison. Other routes keep their own replays and overall comparisons.

**Plan** estimates two scenarios. Copy A to B, change one assumption and compare moving and elapsed time. The model includes rider, bike and cargo mass, slope, rolling resistance, wind, a speed cap and stopped time. It cannot infer grip or rolling resistance from tire pressure. The time bands show sensitivity to power and rolling resistance.

Under **Departure & calendar**, choose a Pacific start time. Fullerton shows estimated sunrise, sunset and the return margin for each scenario. **Ride with goal** scales the illustrated route clock to the chosen elapsed time. The model does not know where you will stop. Imported routes keep Pacific scheduling without Fullerton daylight estimates. **Calendar** creates a local `.ics` file titled *Bike ride* with UTC start and end times. It includes no route, account or sensor data.

## Back up a library

Open **My rides → Export & restore** or **Export** on one ride. Downloads are **unencrypted**. Keep them private.

| Format | Contents | Best use |
| --- | --- | --- |
| JSON | Saved rides, available GPS and sensor samples, notes and setups | Restore a library, garage or individual ride |
| CSV | Statistics, equipment, notes and custom fields without GPS coordinates | Spreadsheet analysis |
| GPX | One saved GPS track with available times and sensor readings | Another track viewer |

For a large backup, use **Download next part** until every file is saved. Under **Restore**, choose each JSON part separately, review the groups, confirm and select **Restore selected records**. Matching rides and existing setup names are skipped even if details differ. If interrupted, refresh the library and try the part again. Earlier additions are kept. Saved lap goals are separate from library backups.

Ordinary imports can enrich an existing summary with GPS details. Strava and Garmin imports use files you provide. The app has no provider sign-in, background sync or account scraping. Originals stay on the device. Only selected, processed records go to the configured server. The library retains up to 7,500 points per ride, so keep original files separately if you need every sample. Titles, times, locations, sensor readings and notes can identify a rider. Delete a saved record from its edit dialog. Downloads remain on your device.

For a private deployment, follow the [authenticated hosting guide](QUICKSTART.md). Configure a separate Cloudflare Access policy and D1 database. Apply pending database migrations in order, including [0001_rider_goals.sql](drizzle/0001_rider_goals.sql) for saved goals. The local demo applies pending migrations on startup. Never serve the repository or generated bundle directly from a static host.

## Course and credits

The [public course data](course-data/PUBLIC-DATA.md) combine OpenStreetMap paths with USGS 3DEP elevation samples. The illustrated clockwise lap has 24 chapters, a shared start and finish, and a simulated duration of 1:13:30. Connections, grade, planting, shadows and structures are approximate. The scene stays visible after dusk. Use current local trail information for navigation.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). Terrain courtesy of USGS 3DEP and [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Optional rider video links open externally. No footage or music is bundled.

The ride uses selected [Tabler Icons](https://github.com/tabler/tabler-icons/tree/494c26da296605baa5758c1d825faef6f49392ab/icons/outline) bundled with their [MIT notice](assets/ride/TABLER-LICENSE.txt). The five trail patches are original illustrations.

[SunCalc v1.9.0](https://github.com/mourner/suncalc/tree/v1.9.0) calculates solar position and daylight locally without remote lookups. Keep its [BSD-2-Clause notice](assets/ride/SUNCALC-LICENSE.txt) and the notices for [Three.js](assets/ride/THREE-LICENSE.txt), [Inter](assets/ride/INTER-LICENSE.txt) and [Barlow](assets/ride/BARLOW-LICENSE.txt) with redistributed assets. These licenses cover their respective components. No separate open-source license is granted here for the original application code.
