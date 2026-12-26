# T2050 — The name on a Facts map leaves the layers button free

Status: DONE — merged 2026-12-26 (61e9c030b, PR 1443)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2050 | The name on a Facts map leaves the layers button free | DONE | 61e9c030b | — |

Release: this release
Affects: both apps

Source: seen while T2027 was tried. At the largest text on a phone 320 px wide, "Campbell River" and "Chilliwack River" lay over the layers button.

## Owner
- [x] 2026-12-26 — isbug-facts-name-1: yes to "The layers button can be pressed." No note.

## Built
`layersRoom` (`shell/MapLayersMini.tsx`): the name ends 8 px before the button, or before the + / − over it, and wraps. A river's map and a lake's map.

## Checked
In Chrome at 320, 390 and 1280 px, text at 1 and 2.0: the button is the thing under the finger on two rivers and a lake, and the open key is still whole (T2027).
