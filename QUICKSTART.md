# Running the standalone ride library

For a private group on Cloudflare, see [Three friends and one course reviewer](docs/FRIENDS.md). It covers individual logins, first imports, the review queue and a deployment checklist.

## Local demo

Use Node.js 24 and npm. The file importer tests also need Python 3 on PATH for a small XML adapter. Python is unnecessary for running the app. The package lock has no external dependencies.

    npm ci
    npm run build
    npm test
    npm run verify
    npm run example
    npm start

Open [127.0.0.1:4173](http://127.0.0.1:4173), choose **Sign in**, then choose **Rider A** or **Rider B**. Open **My rides** to enter the Journal, then use **Import files** to review and save a synthetic fixture from .local. Try **Course requests** as Rider B, then open the review queue as Rider A. Sign out from the account screen and choose the other rider to check separation. The demo binds to 127.0.0.1 only. Set PORT before starting to choose another port. Run npm run dev to rebuild and start after editing assets or templates.

**Use synthetic data only.** Anyone with access to the computer can choose either demo rider. Demo identities and data persist in .local/demo.sqlite. Sessions live in memory and expire after 12 hours or on restart. Sign-out revokes the current session. Stop the server and move .local out of the working folder to start fresh. Keep the server on loopback and avoid tunnels or public proxies.

## Build and request flow

host/build.mjs embeds the HTML templates, the text assets in assets/lab and assets/ride, and five sign-in resources from public into build/pages.js. The Worker bundler picks up that generated module from host/dispatch.mjs. Rebuild after changes. Keep build/ and .local/ out of source control. **Do not serve the repository or build/ as a static directory.** Those files contain the entire ride application.

Both adapters discard incoming identity headers and forward an explicit allowlist of request headers. They set x-internal-rider-id and x-internal-rider-email from the trusted adapter before calling fetchRide. The application uses the stable subject for ownership. Its checks still require the correct viewer token and a same-origin request on writes.

## Optional production host

The production entry point is host/worker.mjs. It expects a Cloudflare Worker custom domain, a Cloudflare Access self-hosted application covering the entire hostname, and a new D1 database. It contains no demo login. Use a separate, explicitly authorized deployment process. None of the npm scripts deploys or sends data to a cloud service.

1. Set up the Access application and restrict its policy to the intended riders. Use personal user identities with an email claim. Access presents its own sign-in screen before requests reach the Worker.
2. Copy wrangler.example.jsonc to wrangler.jsonc. Replace the example hostname in both routes and ACCESS_HOST, enter the team slug in ACCESS_TEAM and the application's 64-character audience tag in ACCESS_AUD. Set the database name and ID for the DB binding. Use COURSE_ADMIN_EMAIL for the designated reviewer's verified address. Leaving this empty pauses submissions and the review queue. Riders retain access to their own existing requests and can withdraw them. Keep workers_dev and preview_urls disabled. Do not add an unprotected static asset binding.
3. Use a separately installed Wrangler 4 CLI. Inspect the bundle without publishing with the command below. Review and apply the SQL files under drizzle through [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) to the intended database. For an existing installation, back up D1 and apply pending migrations through [0003_recording_and_garage.sql](drizzle/0003_recording_and_garage.sql) before deploying this Worker. This preserves existing Garage entries and adds support for recordings with missing timing.

       wrangler deploy --dry-run --config wrangler.jsonc

4. On an authorized test host, check that signed-out users cannot load the ride or API, that two allowed users see distinct libraries, and that /logout reaches the Access logout endpoint.

The production adapter requires the configured HTTPS host and checks the [Access assertion](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) with Web Crypto RS256. Only the configured team’s HTTPS certificate endpoint provides keys. The adapter checks application type, issuer, audience, validity window, subject and email. Missing configuration or unavailable verification fails closed. Changing team or identity subjects changes the ownership namespace. Never mount worker/server.js directly as a network handler.

The test suite uses locally generated signing keys and a simulated key endpoint. The loopback integration test uses an in-memory database. These checks do not contact a live Access account or D1 database.
