# T1738 — Search finds a place with "Lk" in its own name again

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1738 | Search finds a place with "Lk" in its own name again | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: r10-prs-web-3 of the bug hunt of 2026-12-22, a fault of our own fix T1702 (PR 1184), not in any release.

- T1702 reads a typed "lk" as "lake", so "chehalis lk bridge" was asked as "chehalis lake bridge". The place "Main logging road bridge
  ~2.4km downstream Chehalis Lk" was still kept as "lk", and was no longer found.
- Now the short words (ck, crk, lk) in a place's own name, and in its water's, are read the same way as the typed ones.

No new words, no new look.
