# T1680 — The website map comes back by itself after a lost request

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1680 | The website map comes back by itself after a lost request | IN PROGRESS | — | the pull request |

Release: next release
Affects: web app

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| map-2 | one lost request for the decoder or the map file's description left the website without water until a reload |
| map-x1 | the same for the map file's first read, on the live site too |
| web-use-2 | in a private Chrome window the map had holes and said "That is a fault" |
| map-3 | a line drawn with a piece missing kept its gap after the connection was back |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
