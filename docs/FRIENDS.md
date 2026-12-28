# Three friends and one course reviewer

Use a dedicated subdomain of your existing Cloudflare site. Everyone gets an individual login and a personal journal. The owner can also review suggestions for future virtual rides. There is no public signup or in-app password list.

[Run the demo](../QUICKSTART.md) with synthetic files first. Rider A can review requests. Rider B can make one, see the status and withdraw it. The demo account chooser is local only.

![Journal with three invented rides and one saved course](journal/ride-journal.jpg)

## A rider’s first ten minutes

1. Sign in with your approved email. Open **My rides** from the trail menu, or bookmark **/journal**.
2. In **Garage**, create a setup for each bike and tire combination. Include pressures, weight, suspension and travel if you know them. **Backup & restore** can bring individual setups in from the app’s Garage or library JSON backups. It ignores the rides in a mixed file. Setup names are unique in your Garage regardless of capitalization or extra spaces. Rename a conflicting setup in the restore preview or clear its checkbox.
3. In **Journal → Import files**, select a [Strava or Garmin export](../IMPORTS.md) or one or more GPX, TCX, FIT or CSV files. Keep a Strava ZIP together for better matching between summaries and recordings. Check units, activity types and the ride and course counts. Review the optional Garage default before confirming. It applies only to selected rides missing bike data. Use separate batches for different bikes.
4. If a planner put simulated times on a GPX track, choose **Use as course**. Find routes under **Courses**, preview their GPS trace and try setups in **Plan**. A course is distinct from a completed effort. Importing a track does not generate a 3D world. Fullerton is the illustrated course.
5. On each ride, use **Edit ride** to add tires, pressures, bike and rider weight, terrain, weather, temperature, wind, traffic, stops and perceived effort. Add notes and up to 16 custom fields, such as sleep, fuel, group size or tire inserts. Use consistent names and units. Switching presets replaces the previous preset’s suggestions and keeps manual edits. Review conflicts before choosing **Use setup values instead**. Changes to a Garage preset leave earlier ride snapshots intact. **Log ride** works without a GPS file.
6. Search for words from a title, note, setup, custom field name or value. Use **Filters** to narrow by month, bike or replay type. Months and start times use the browser’s local time. Totals count only the timed rides in the current results. **Insights** and **Compare** help check repeat efforts. Conditions, fitness and stops can explain differences alongside equipment.
7. Add subsequent exports the same way. The importer checks for matching records and can upgrade a summary with a GPS track. Matching is approximate, especially if a clock or distance changed. Check the import report for skipped or partially applied equipment. An existing bike protects the whole setup. If the bike is missing, only blank equipment fields are filled. Keep original files for full-resolution records. There is no background sync, account linking or provider password entry.

A TCX or FIT activity without elapsed time stays in the Journal as an incomplete recording. A matching summary can supply the elapsed time. It cannot recreate point timing. Insights needs both a start date and elapsed time. CSV statistics label courses separately. Keep JSON or GPX for course geometry.

The planner and replay treat a position jump of at least 10 metres at unchanged cumulative distance as a GPS gap. Elevation changes across the gap do not count as climbing. A recorded clock can advance during the gap even though the position is unknown.

## Suggesting a trail

Open **Course requests** in the Journal, or **Request a virtual course** on a route without a Fullerton match. Enter a public trail name, general area and optional note. Review those fields before consenting. Editing them clears consent. Avoid addresses, contact details and personal landmarks. Free text can identify you even if obvious links and coordinates are rejected.

The reviewer opens **Course requests → Review queue** and marks suggestions Submitted, Reviewing, Planned or Built. The rider can check progress and withdraw a request at any time. Changing the status does not build the route or send a message. There is a limit of 20 saved requests per rider.

<img src="journal/review-queue.jpg" alt="Mobile review queue with one fictional request" width="300">

### Who can see what

| Person | What the app makes available |
| --- | --- |
| Signed-in rider | Their own journal, GPS data, gear, goals, downloads and request statuses. |
| Course reviewer | Their own library, plus request titles, areas, optional notes, submission dates, status and opaque request IDs. The queue omits rider identity, ride links, GPS and equipment. |
| Other riders | Their own records only. No group feed or automatic sharing. |

The Worker stores normalized records in one D1 database and scopes private queries by the verified identity. The reviewer role does not grant database access. A Cloudflare operator with database privileges can read stored records directly. Explain this before inviting anyone. Sign out on shared devices. Downloads are unencrypted. Store them privately. The library JSON backup covers rides, courses and setups. Preserve goals and requests separately when migrating the service.

## Set up Cloudflare

These steps are for the account owner when ready to launch. Creating a pull request leaves the service offline.

1. Pick an unused hostname such as `rides.example.com`. Leave the main site and any existing ride deployment alone. A [Worker custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) serves the entire hostname.
2. **Before attaching the Worker**, create a self-hosted Cloudflare Access application covering that hostname and all paths, including assets and `/api/*`. Enable [email one-time PINs](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/). Start with an [Allow policy](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/) listing the owner’s exact email under **Include → Emails**. Add only the three approved addresses when ready. Check for broad allow or bypass rules. Keep real addresses and screenshots of Access settings out of GitHub.
3. In the intended Cloudflare account, create a dedicated D1 database. Copy `wrangler.example.jsonc` to the ignored `wrangler.jsonc`. Use an unused Worker name. Set the custom domain and `ACCESS_HOST` to the same hostname without a scheme. Set `ACCESS_TEAM` to the team slug, `ACCESS_AUD` to the application audience tag, and `COURSE_ADMIN_EMAIL` to the reviewer’s exact verified login. The latter enables review and does not grant sign-in. An empty or invalid setting pauses new requests. Riders can still view and withdraw earlier requests. Set the database name and ID on `DB`. Keep `workers_dev` and `preview_urls` false. Use `host/worker.mjs` as the entry point. Do not expose the build folder as static files.
4. Use Node 24, Python 3 and Wrangler 4. Validate locally with the following commands. The example config has no real identifiers.

       npm ci
       npm test
       npm run verify
       wrangler d1 migrations apply fullerton-loop --local --config wrangler.example.jsonc
       wrangler deploy --dry-run --config wrangler.example.jsonc

5. For an approved launch only, confirm the account, hostname and database binding in the private configuration. Inspect [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) before applying. On a new database the expected migrations are `0000_rider_library.sql`, `0001_rider_goals.sql`, `0002_course_requests.sql` and [0003_recording_and_garage.sql](../drizzle/0003_recording_and_garage.sql). For an existing library, back up the database and check its migration history first. Apply pending migrations through 0003 before deploying this Worker. The migration leaves existing names intact, including duplicates. Give those setups distinct names when editing. Never reapply existing tables by hand.

       wrangler deploy --dry-run --config wrangler.jsonc
       wrangler d1 migrations list DB --remote --config wrangler.jsonc
       wrangler d1 migrations apply DB --remote --config wrangler.jsonc
       wrangler deploy --config wrangler.jsonc

6. Before sending links, try a signed-out browser and an unapproved address. Neither should reach a journal, protected asset or API result. Check sign-in, sign-out and sign-in again. With a second authorized tester and synthetic data, confirm journal and Garage separation, the request consent step, status updates and withdrawal. Only the designated reviewer should see the queue. Add the remaining approved addresses and share the journal link privately.
7. To remove access, remove the email from the policy and revoke active sessions. This leaves stored records in place. Arrange export or deletion with that rider. For a failed rollout, restrict the Access policy first, return the Worker to its last known working version and leave the additive request table in place. Keep the same identity issuer and subjects, as changing them changes the keys used to find a journal.

The Worker verifies the [Access assertion](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) before dispatch. A key-service outage returns a retryable 503. Never disable verification to recover from an outage. The app’s own tests use local fixtures. Check live Access behavior on the chosen hostname before accepting personal data.
