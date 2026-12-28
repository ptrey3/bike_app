# Fullerton Loop

Ride an illustrated 11.05-mile mountain bike loop, replay cycling files, keep a garage of setups, and compare two plans for your next ride. The browser renders the trail, handlebars and bike computer. A small server protects pages and stores each rider's library separately.

## Start here

Use Node.js 24 with npm and Python 3 for the XML tests. There are no npm dependencies or API keys to install. The browser library uses WebGL with a simpler fallback. The trail and player run without streaming a video.

```sh
git clone https://github.com/ptrey3/bike_app.git
cd bike_app
npm ci
npm run build
npm test
npm run verify
npm run example
npm start
```

Open [the local demo](http://127.0.0.1:4173), click **Sign in**, then **Rider A**. The first launch creates SQLite tables from the SQL migrations. Use synthetic files only. Anyone at this computer can choose either local rider. Never expose or forward the local server to a network.

1. Open **My rides** and select **Import rides**. Add `.local/sample.gpx` for a simulated Fullerton lap or the two ZIP files and FIT file generated alongside it in `.local/` for four more rides. In a Mac file picker, Command + Shift + G opens the path field.
2. Review the cycling entries, confirm the save and open the synthetic Fullerton ride. **Ride with this pace** puts its timing on the handlebars. The speed stays in ride time even when playback runs at 16×. Other routes replay on their own trace. Summaries have no invented GPS.
3. Save a setup in **Garage**, then load it from **Edit ride**. Add tire pressure, rider weight, bike weight, equipment, water, conditions or a custom field. Changing a preset later leaves the saved ride intact.
4. **Compare** puts rides side by side. Effort, weather, route and traffic can confound equipment differences. Try **Plan this course**, copy A to B, and change one assumption. Compare moving time and elapsed time separately.
5. Sign out from the account menu in **My rides**. Select **Rider B** to check that its library is empty.

For daily development use `npm run dev` to rebuild and start. Restart after editing. Read [the Claude Code guide](CLAUDE.md), [hosting instructions](QUICKSTART.md) and [import formats and limits](IMPORTS.md).

## What is measured

The sample uses an [independent OpenStreetMap illustration and USGS terrain](course-data/PUBLIC-DATA.md). It has 24 chapters, a shared start and finish, smoothed heights, approximate scenery and a simulated 1:13:30 pace. It is unsuitable for navigation. This standalone version has its own geometry, grade profile, simulated planting, sign-in adapters and database. It includes no personal ride recording, raw private image or hosted service credentials.

The [planner](assets/lab/plan.js) balances slope, rolling resistance and signed aerodynamic drag against pedal power with 97% drivetrain efficiency. It uses total rider, gear and bike mass, an editable speed cap and separate stopped time. A sensitivity band varies power and rolling resistance. This is a steady-state estimate. It cannot infer grip, riding technique, rolling resistance or a causal gain from a tire brand or PSI. Missing heights trigger a level-ground assumption. No model learns from rides.

## Rider privacy

Files are parsed in the browser. Only normalized records selected at review are sent to the configured server. They can include precise GPS, timestamps, titles, sensor values and personal notes. Delete them from the edit dialog. The temporary handlebar loader stays in the tab. File import supports rider-provided Strava and Garmin exports. There is no account scraping, background sync, provider API or AI service. The [Strava API agreement](https://www.strava.com/legal/api_policy) and Garmin partner rules require separate review before any integration.

For a private deployment, use the [production adapter instructions](QUICKSTART.md) and configure your own Cloudflare Access application, identity policy and D1. It fails closed without a verified identity. A static host cannot protect these routes. Never publish the demo, database, secrets or personal data.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/), including general map features and building layouts. Terrain courtesy of USGS 3DEP and [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Road, landscape and hardware illustrations are approximate. References and external rider video links appear in the ride information panel. No original video or music is bundled.

Keep the notices for [Three.js](assets/ride/THREE-LICENSE.txt), [Inter](assets/ride/INTER-LICENSE.txt) and [Barlow](assets/ride/BARLOW-LICENSE.txt) with redistributed assets. Those licenses apply to their respective components. No separate open-source license is granted here for the original application code.
