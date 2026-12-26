# T1837 — Web addresses and links open the right water

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1837 | Web addresses and links open the right water | IN PROGRESS | — | the pull request; a map link tapped on a phone (phone pass) |

Release: this release
Affects: both apps

Source: five bugs of the All findings page (bug hunt rounds 25 and 26).

## Owner
- [x] 2026-12-24 — isbug-r26-links-1, "The old web addresses of the Thompson, Squamish, Pitt and Stave rivers open a small slough": "yes"
- [x] 2026-12-24 — isbug-r26-links-2, "Kootenay, Williston, Babine and Shannon Lake have no address of their own": "yes"
- [x] 2026-12-24 — isbug-r25-names-8, "The web address of 13 city creeks holds the name of another creek": "yes"
- [x] 2026-12-24 — isbug-r26-links-3, "A map link does not open that place in the phone app": "yes"
- [x] 2026-12-24 — isbug-r26-people-2, "The website does not say that a creek's class is not certain": "yes"
- [x] 2026-12-24 — isbug-r33-site-1, "On a phone, the end of a gauge page runs off the screen": "yes", with the note "Maybe hyperlink it?"
- [x] 2026-12-24 — isbug-r33-site-2, "A shared link to the Shuswap River shows a picture that says “Region 3”": "yes", no note

## What it does now
- The four rivers stand first in their rows of `app/seo/legacy-crosswalk.json`, and the generator puts them there (`FIRST`).
- `app/seo/moved-slugs.json` lists addresses that open another page by one 301: `/water/kootenay-lake`, `williston-lake`, `babine-lake` and
  `shannon-lake` open the lake's largest part, and so do their addresses on the old site.
- The 13 creeks have an address with their own name. The old one goes to the new one, so every saved link opens the same creek as before. A
  moved address is never given to a water again: Crab Creek is `crab-creek-r2`, because `crab-creek` was Nichols Creek's.
- The website build names every address that holds another water's name (a warning; none is left).
- The phone app opens the map at the place in `/?lat=&lon=&z=`. Beside a water, a box or a gauge the place is dropped and reported.
- The website's licence text says why a carried class may not apply here, in the app's own words. No new words.
- Under "Sources" on a gauge page the words "copyright terms" are a link, in place of the Province's long address, which was wider than a
  small phone and let the page slide sideways. The rest of the credit is as before, word for word.
- The picture of a shared link names every region its water runs through ("Regions 3, 8"), as the text beside it does: 59 waters.

## Not here
- Twelve lakes have a stocking number as address (`/water/1222` is Wilderness). It is no other water's name, so it stays.
