# T1572 — Share a spot: a link that shows the spot, and adds it to the app of a reader who has it

Status: IN PROGRESS — merged #926 (049ff0111) for rc.3; left (Claude): the release chat's staging /spot/ deploy proves a tapped link opens the app; iPhone untested

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1572 | Spot share mints a link: web shows the spot; the app offers to add it | IN PROGRESS | 049ff0111 | release chat: staging /spot/ deploy proves the link opens the app; iPhone untested |

Source: owner 2026-12-14: "share for spots doesnt seem to share actual spo info either.... it should mint a url that is
able to show the spot info in web or if other user has app it will download the spot to the app. (possible?)"

## What is there
The app opens verified links on canifishthis.ca and staging.canifishthis.ca for `/water/…` and `/`
(app.json `intentFilters` autoVerify, iOS `associatedDomains`). Sharing a spot today does not carry the spot.

## Proposal (answered "possible: yes" in the release chat)
- The link carries the spot itself, no server storage: `https://canifishthis.ca/spot/#<lat>,<lng>,<name>,<note>,<date>`
  (fragment: never sent to the server, never in logs). Photos stay on the sharer's phone (too big for a link).
- App installed: the link opens the app (add `/spot/` to the Android intent filter and to the site's
  apple-app-site-association + assetlinks.json paths), which shows the spot and asks "Add this spot to your spots?".
- No app: a read-only web page shows the spot on the map, with "Get the app" links.

## Owner
- [x] 2026-12-14 — the no-app web page and the release: owner picked "Web page yes, in rc.3" (a read-only page for a
  shared link only; no spot list, no saving on web; the 12-05 "no spot features on web" stands otherwise).
- [x] 2026-12-14 — owner: "coudl generate one time webpages using url ?" Answer: yes, that is the design: one static
  `/spot/` page draws the spot from the link's fragment in the browser; nothing is stored, nothing to expire, and the
  page carries noindex.
- [x] 2026-12-14 — owner, web `/spot/` page: "A is good" (one card). He added: "Also we should have the app version add the visits too with stars and dates where user could get visits fully reconstructed? Thoughts?"
- [x] 2026-12-14 — owner, phone sheet: "B: map first, full screen" (and the map's scale bar must not touch the status bar).
- [x] 2026-12-14 — owner, visits in the link (after the size and privacy limits were explained): "On rc3 we need a good way to send data. Maybe as a param in url? Compressed?" Answer: compressed, in the URL's FRAGMENT, not a `?` query param. A query parameter is sent to the server with the request and lands in its logs; a fragment (`#`) never leaves the browser. Format v1: `https://canifishthis.ca/spot/#v1.<base64url(deflate-raw(JSON))>`, one codec (fflate) for the site page and the app.
- [x] 2026-12-14 — owner, privacy page: "Add one line (Rec.)": keep "spots stay on your device" and add "If you share a spot, its place, name and note go in the link you send. We do not see or keep it." (names visits when they are included).
- [x] 2026-12-14 — Design note (not an ask): visits are sent only when the sharer turns on "Include my visits (N)" (default off). Never photos, never the frozen day record (reading, weather, panel, trace). The receiver refills each visit's day record from history where the refresh path can; what it cannot know stays null.
- [x] 2026-12-14 — Design note (W69 review, not an ask): Cloudflare's automatic Web Analytics beacon is injected outside this repo. Its docs (developers.cloudflare.com/web-analytics/faq/) say it does not log query strings; they do not say what it does with a #fragment, so it is not proven to drop it. `/spot` and `/spot/` therefore send `Cache-Control: ... no-transform` (developers.cloudflare.com/web-analytics/get-started/: with `no-transform` "the Beacon script will not be automatically injected"), pinned in `spotPageBuild.test.ts`. No zone setting was changed. Open for the owner: the page's "See this place on the map" link is `/?fit=<box about 2 km across>`, a query our server and its logs see (the web map reads only `location.search`, never a fragment), which sits beside the privacy line "We do not see or keep it"; the line may need rewording.
- [x] 2026-12-14 — owner, the map button's query (a place box the server sees): picked "Reword the line (Rec.)". The button stays; the privacy line is now "If you share a spot, its place, name and note go in the link you send. We do not keep them. If the person you sent it to opens it on our map, our server sees the area so it can draw the map." The /spot/ page's line says the same in plain words.
- [x] 2026-12-14 — owner, the new words "The spot could not be saved. Please try again.": answered "Yes (Rec.)".
