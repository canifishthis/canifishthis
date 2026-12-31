# T2164 — The Change map's "little change" rivers stand out from the map

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2164 | The Change map's "little change" rivers stand out from the map | IN PROGRESS | | The pull request; a look on a phone in the next release candidate |

Release: this release
Affects: both apps

Source: the owner on 1.1.0 rc 4 (build 66, Android, dark), with a picture of the Skagit and the Similkameen, 2026-12-31: "These blend in to".

## Owner
- [x] 2026-12-31 — "Pick the colour for 'little change' rivers in dark mode" (A teal, B near-white, C soft green, or today's; pictures of the same area beside today's,
  dark, light and zoomed out): **A: teal**. The option's words: "The same teal as "normal" in Flow; rivers that rise a little turn a paler blue so they stay apart." The
  light mode picture showed one darker green for A, B and C.

## What changed
| theme | token | before | now | why |
|---|---|---|---|---|
| dark | `color.change.steady` | `#948F7A` | `@color.flow.f4` (`#3FCBAE`) | the pick; 7.9:1 on a park's ground, was 4.9:1 |
| dark | `color.change.rise1` | `#8FC5FF` | `#B7CFF9` | the old blue was 5 from the teal for a colour-blind reader; the floor is 11.5 |
| light | `color.change.steady` | `#7C9081` | `#4E7860` | 3.0:1 on a park's ground, was 2.0:1; any darker and it comes nearer the big fall and big rise than the small ones |

The colour-blind theme is unchanged. The grey of creeks with no estimate is unchanged: every clearly more visible neutral grey sits under the style build's 12 from another map colour.
Zoomed out, the same colours fill the watersheds.

## Test
Release pass, on a phone: Conditions, Change, dark and light, near Manning Park; the rivers, the gauge dots, the Key and the zoomed-out areas show the new colours.
