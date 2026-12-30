# T2159 — /changes tells a changed rule for all of B.C. once, not on every water

Status: OPEN — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2159 | One reworded rule for all of B.C. listed 19,798 of 19,834 waters on /changes and stopped rc 4's checks | OPEN | in its pull request | merge |

Release: this release
Affects: web app

"No fishing within 100 m of a fish counting, passing or rearing facility" now ends ", unless otherwise designated" (T2120). The rule belongs
to every water, so every water counted as changed: about 160 KB against the page's 30 KB. Without it 617 waters changed.

## Built (`app/tools/seo` only: no data file changes)
- A rule for all of B.C. is a provincial rule (`zp:`) whose only extent is every region, 65 in rc 3. Its content is compared once and told
  above the list with its page in the Synopsis. The list of waters compares it by name and place.
- Rules for streams, for some regions or for one region are compared on each water, as before.
- The 30 KB limit stays. The snapshot holds these rules; an older one is refused with the command that rewrites it.

Measured on the Mac: rc 4 against rc 3 is 1 rule and 617 waters, 12 KB; against the public release 1 rule and 2,709 waters, 30,270 of
30,720 B.

## What the check no longer notices
A mistake that changes the content of a rule for all of B.C. no longer stops the build by its size: it shows as one line on /changes.
A rule for all of B.C. that is added, dropped or narrowed still moves every water, so the check still stops there.

## Owner
- [x] 2026-12-30 — How does /changes tell a changed rule for all of B.C., and may the check compare it once? Asked with pictures, "Before and
  now" recommended: "This is good"
