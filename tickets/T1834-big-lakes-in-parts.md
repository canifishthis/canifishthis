# T1834 — Search finds the lakes in parts by any town they pass

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1834 | Search finds the lakes in parts by any town they pass | IN PROGRESS | — | the pull request, after T1814's |

Release: this release
Affects: both apps

Source: r27-new-1 of the bug hunt, what T1814 left of r14-free-2.

## Owner
- [x] 2026-12-23 — r14-free-2, "Search finds nothing for “okanagan lake kelowna”": "yes", no note

## What it does now
- Babine, Kootenay and Williston Lake are listed by their parts alone ("Babine Lake — Main Body"), so "babine lake granisle" found nothing.
- With a town that no part says, the big parts within 150 km of it are shown, the biggest first. A part that says the town itself still
  comes alone ("kootenay lake kaslo").
- "babine lake vancouver" and "kootenay lake kelowna" still find nothing: too far.
