# T1572 — Share a spot: a link that shows the spot, and adds it to the app of a reader who has it

Status: OPEN — owner 2026-12-14: web page yes, in the rc.3 rebuild

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1572 | Spot share mints a link: web shows the spot; the app offers to add it | OPEN | — | build for the rc.3 rebuild: app import + read-only /spot/ page |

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
