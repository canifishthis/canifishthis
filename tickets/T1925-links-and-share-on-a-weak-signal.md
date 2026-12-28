# T1925 — A link, Share and a spot's days say what is true on a weak signal

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1925 | A link, Share and a spot's days say what is true on a weak signal | IN PROGRESS | — | the pull request; the link tapped on a phone with a weak signal (phone pass) |

Release: this release
Affects: both apps

Source: bug hunt round 60, cards isbug-r60-weak-3, -4 and -7 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r60-weak-3, whose card showed the new words: after about 10 seconds the app says "The app could not open this
  link", with the button "Try again". It also tries again when the signal is back.
- [x] 2026-12-25 — "yes" on isbug-r60-weak-4: "After a few seconds, share the link to the map without that sentence."
- [x] 2026-12-25 — "yes" on isbug-r60-weak-7: "Leave that line out until a day has a score."

## What was wrong
- The phone app asks the website which water a link names. It asked once, with no time limit, and a failure went only to the error log.
- Share counted an error answer as "this water has no page", kept that until the app was closed, and waited for ever on a silent line.
- A spot's day said "Based on 0 rated visits" while the forecast had not come: the number counts visits that could be compared with the forecast.

## What it does now
- A tapped link has 10 seconds (`LINK_ASK_MS`). Then a bar over the map says the words, with "Try again" and a close (`LinkFailedBar`).
  - It asks again by itself after 15 s, 30 s, 1, 2 and then every 5 minutes with the app in front, and at once when the phone is back online.
  - A newer link, the close, or opening another page lets the old link go: it never takes the reader away from what they opened since.
  - An address the app does not read, or a page the site does not have, says the same words with no button: asking again cannot help.
- Share waits 3 seconds for the water's page (`SLUG_WAIT_MS`), then sends the map's link and says nothing about a page. If the page's address
  comes later, the next press sends it. "This water has no page of its own" comes only when the site's list was read and does not name it.
- "Based on" is left out while no visit could be compared.

## Not checked
- A phone. The screens were run in a browser with stand-ins for the phone's links.
