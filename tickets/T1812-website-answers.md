# T1812 — Website: the title, the boat list, old river links, and land closed in part

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1812 | Website: the title, the boat list, old river links, and land closed in part | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: Dawson's answers on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — q-searches-1, "Is “BC Fishing Regulations Map — Can I Fish This?” okay as the website title?": "yes". His note: "make sure
  each specifici water page has the name too"
- [x] 2026-12-23 — q-bugs-6, "Which waters should this list show?": "Only waters with a real boat rule"
- [x] 2026-12-23 — q-words-52, "Should the text for Google say it too?" (44 waters are partly on closed land): "Yes: “Some parts have no public access.”"
- [x] 2026-12-23 — r13-site-1, "Old web links to seven big rivers open the home map": "yes", no note

## What it does now
- **The home page's title** is "BC Fishing Regulations Map — Can I Fish This?" (`store-listing/listing.json`, `tools/web-shell.mjs`). The app's name does not
  change. Every water's page already has its own title, which starts with the water's name: "Vedder River fishing regulations, B.C. — Can I Fish This?".
- **"Boat and motor rules"** lists a water with a rule under Boats, or one under Methods that names a boat or a motor. "1 line (2 while alone in a boat)" under
  Gear put about 7,000 more on it. A count of lines is no boat rule wherever it stands (Kootenay Lake's main body).
- **The text for Google** says "Some parts have no public access." after the open days, where some of the water is on such land and not all of it. Not where
  it is under 1% of the only part on such land (Hayward Lake). The build stops when a page leaves it out.
- **A water nobody may fish on any part** (the Seymour River: one part closed all year, the other all watershed land) says "Closed all year" first.
- **The old links** /waterbody/100, 300, 400, 500, 600, 700 and 990 open the Fraser, Columbia, Skeena, Nass, Stikine, Taku and Alsek. The generator took
  the three digits for a lake's key; they are the river's watershed group.

## Limits
- The old links' rows were filled by hand from the slug map: the registry the generator reads is not in the cloud. The generator's rule is mended for its next run.
