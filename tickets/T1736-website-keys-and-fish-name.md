# T1736 — On the website, Space presses every control and the fish's name follows the page

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1736 | On the website, Space presses every control and the fish's name follows the page | IN PROGRESS — merged, in v1.1.0-rc.2 | 22b471a1e | 1.1.0 in production |

Release: this release
Affects: web app

Source: r8-unread-1 and r9-unread-app-1 of the bug hunt of 2026-12-22. Dawson said yes to both on the All findings page (2026-12-22, no
notes).

## r8-unread-1
Space did nothing on round choices, tick boxes, tabs and menu rows (react-native-web gives Space to buttons only; the switches had their own
fix). The app's one `Pressable` now answers it for all of them (`spaceKey`), so a new control has it from the start. Held down, it presses once.

## r9-unread-app-1
On a water with one limit for two whitefish, swiping to the second fish kept "Lake whitefish, 1 of 2" above it: the web never sends the event
the name waited for. The name now follows the scroll. A mouse can press a dot, and the arrow keys turn the page.

Tried in Chromium on staging data: the wheel, a dot and an arrow key on the Chilliwack River's whitefish; Space on every setting.
No new words, no new look.
