# T1633 — Google Play is live: its badge links the store in the web app and on the website

Status: OPEN — built as picked (A); the Mac arms the PR

Release: this release
Affects: web app

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1633 | Google Play is live: its badge links the store in the web app and on the website | OPEN | — | the Mac arms the PR; phone shots in the release pass |

Source: owner 2026-12-18, verbatim: "can we add link to website and anywhere else that needs link? it doesnt have to say
join testing just to download app. should have google play logo too". The app is on Google Play production; the store
page answered 200 from the cloud on 2026-12-18.

## Owner

- [x] 2026-12-18 — where the badge goes. Options (shots from the web app on staging and the fixture website, in the
  project chat): A (Rec.) badge in every Get the app block, a Get the app card in the web app's More, badge in the
  website's foot; B badge only where Get the app already is; C as A, but the website's badge in the top bar.
  Owner answer, verbatim (2026-12-18, the card): "A: Get the app, More, site foot".

- [x] 2026-12-19 — owner asked, verbatim: "can we add iphone button too? the same look?". Asked whether the iPhone app
  is on the App Store yet (Apple's badge may only link the App Store page). Owner answer, verbatim (the card): "Still
  TestFlight only". The iPhone side stays "Join the iPhone test" until the App Store page is public.

- [x] 2026-12-19 — then, verbatim: "Will be ready soon though". Built Apple's "Download on the App Store" badge behind
  `APP_STORE_PUBLIC` (still false): the day the App Store page loads, set it true and the badge shows everywhere Google's
  does, the App Store first (Apple's rule), with Apple's trademark line in the site's foot. Until then: TestFlight button.

## What changed (option A, the owner's pick)

1. `PLAY_PUBLIC = true` (core `storeLinks.ts`): every Get the app block's Android slot is the store link, not "Join the
   Android test"; the "coming" line names only the App Store. The iPhone side is unchanged (the TestFlight invite).
2. The Play link is Google's own badge (`ui-native/src/store/google-play-badge.png`, from
   play.google.com/intl/en_us/badges, unchanged), drawn by `PlayBadge` 64 px tall with its built-in clear space (a
   quarter of the badge's height, Google's rule); its round corners are Google's, the one exception to the square look.
   Screen readers hear its words, `WEB_SPOTS_WORDS.playButton` "Get it on Google Play" (was "Google Play").
3. Where: the web app's Spots tab and the gauge pages (`GetAppBlock`), the shared spot page (`spotPage.ts`), a Get the
   app card at the end of the web app's More (`MORE_WHERE.blocks.getApp: "web"`; a phone has none), and the foot of
   every website page but the gauge and spot pages, which have their own block (`footPlay`, html.ts), with Google's
   trademark line `WEB_SPOTS_WORDS.playTrademark` (proposal). The site serves the same PNG at `/badges/google-play.png`.

4. (2026-12-19) Apple's badge: the black US SVG from developer.apple.com/assets/elements/badges, drawn unchanged at 43 px
   tall with a quarter-height clear space into `store/app-store-badge.png` (604 x 260). One `StoreBadge` draws both
   (was `PlayBadge`); core's `STORE_BADGES` / `badgeDrawn` hold both files and sizes; the site serves `/badges/app-store.png`.

## Not done / not verified

- The words "Get it on Google Play" (the badge's alt) and the trademark line are Google's, kept as proposals in
  `WEB_SPOTS_WORDS` until the owner says yes.
- Water pages are the web app's own pane (no site foot): there the link is the web app's More and Spots cards. Gauge
  and spot pages draw their block by script, so a reader with JavaScript off sees no Play link there.

- Phone shots (320/360) and text scale 1.3 are left for the Mac; web shots were 1280 and 390 wide, light only.
- The App Store badge waits for the App Store page (`APP_STORE_PUBLIC`).
