# T2013 — Each closed fish says "Closed" when it is read aloud

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2013 | Each closed fish says "Closed" when it is read aloud | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 83, r83-heard-1 (high, live in 1.0.0) and r83-heard-2.

## The bug
Skeena River above the Babine: chinook, coho, sockeye and chum stand beside one red "Closed". A screen reader said "Closed" only for the first of them.
Sockeye was read as "Sockeye. Sizes (DFO): sockeye 30 cm or more to keep". Trout that must go back, and closed steelhead, were read as a name alone,
and "Release" came just before the closed steelhead.

## Built
- Each row of a closed, release or "Check DFO" group says the group's word, and its date, right after the fish: "Sockeye. Closed. Sizes (DFO): …",
  "Steelhead. Closed. reopens Jul 1. …", "Lake trout. Release".
- A fish with a date of its own says that date, not the group's (found by the second-agent review: Andi Creek's bull trout, "until Jun 30" before its
  true "until Dec 31").
- Salmon: `KeepBox.tsx` (`ShutGroup`). Trout: `regs/trout.ts` (the label of the trout table; `docs/design/trout-table-contract.md` 2.8).
- The words are the ones on the screen. Nothing on the screen changes.

## Checked
- One part for each of the 2,047 rule sets of the staging release, on 5 days: 12,317 release and closed trout rows, all say their word and only their own date; no row of a
  "Keep" box does.
- The Skeena page in the web app: the names a screen reader gets.
- Not checked: a real VoiceOver or TalkBack.

## Owner
- [x] 2026-12-25 — r83-heard-1 and -2, on a card in the bug hunt chat: "Yes, fix it now" (the card: "Each closed or release fish is read with its own
  word, for salmon and trout. It goes into 1.1.0. Nothing on the screen changes.")
