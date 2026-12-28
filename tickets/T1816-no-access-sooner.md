# T1816 — "No public access" comes together with the rules

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1816 | "No public access" comes together with the rules | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: r16-early-3 of the bug hunt. Dawson's answer on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r16-early-3, "“No public access” comes a moment later than “Open”": "yes", no note

## What it does now
- The page asks for the file of land labels (`access-tags`, 235 KB) with its own files. It used to ask only once the rules were in, so
  a first visit to Coquitlam Lake read "Open", trout and char 4 a day, for 1 to 3 seconds before the label came.
- The page does not wait for the label. On a very slow line it can still come after the rules.
