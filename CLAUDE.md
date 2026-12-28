# Working on Fullerton Loop with Claude Code

Open a terminal in your fork. Create a feature branch with `git switch -c feature/ride-detail` and run `claude` if Claude Code is installed. Start with a small request such as “Read README.md, trace Garage to the planner, then add a test for the bike weight control.” Use synthetic files only. There is no connection to a rider’s account or another site.

## Development loop

- Use Node 24, npm and Python 3. Run `npm ci`, `npm test`, `npm run verify`, then `npm run dev`. The test and dev commands rebuild templates. For a synthetic matching GPX, run `npm run example`. Stop the demo with Ctrl+C.
- The app uses plain browser JavaScript modules and some ordered renderer scripts. Edit source files and rebuild. Never edit or commit generated `build/pages.js`, local databases or real exports.
- After a change, check sign-in, both local riders, import, replay, a scrub near the start and finish, a phone viewport and a desktop viewport. Compare a pair of identical plans before testing a single changed setting.
- Review `git diff` and `git status`. Commit only intended source, add tests and push the feature branch to your fork. Open a pull request with test results and synthetic screenshots. Merging source does not publish a site.

## Where to edit

| Work | Source |
| --- | --- |
| Player, handlebars, MPH and controls | `worker/ride.html`, `assets/ride/player.js`, `bars.svg`, `vehicle.js`, `style.css` |
| Terrain, local landmarks, plants and WebGL | `assets/ride/trail.js`, `fl4-landmarks.js`, `plants.js`, `fallback.js` |
| Route, scene alignment, chapters and timing | `course-data/PUBLIC-DATA.md`, `assets/ride/course.js`, `shared.js`, `alignment.js`, `pace.js`, `activity.js` |
| Private pages, file parsing, review, sensors and route replay | `worker/library.html`, `assets/lab/library.js`, `import.js`, `review.js`, `replay.js` |
| Equipment snapshots, comparisons and estimates | `assets/lab/setup.js`, `library.js`, `plan.js` and corresponding CSS |
| Identity boundary and persistence | `host/worker.mjs`, `access.mjs`, `dispatch.mjs`, `worker/server.js`, `drizzle/` |
| Demo only | `host/dev.mjs`, `host/example.mjs`, `tests/fixtures/` |

## Invariants

- Only host adapters may set internal identity. Never run the demo login on a public host or trust client-supplied rider headers. Scope SQL, mutations and deduplication to the verified owner. Preserve request origin, viewer and version checks. Never log tokens or activity bodies.
- Keep raw files in-browser. Render imported strings as text. Keep consent, limits, noncycling filters, missing samples and pause handling intact. Add ordered migrations rather than editing applied SQL. Test existing and empty databases.
- Keep physics in SI units internally. Display units explicitly. Add body mass, bike and cargo exactly once. Keep measured data distinct from estimated and elapsed values. Do not train on provider data or introduce third-party lookups.
- Preserve data and license notices. Do not add a proprietary GPS route, personal photo or service key. Follow QUICKSTART.md before configuring an independent production host.
