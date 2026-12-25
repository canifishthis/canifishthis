# T1765 — The app's own update: "No thanks", no restart over your typing, and an iPhone's hotspot

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1765 | The app's own update: "No thanks", no restart over your typing, and an iPhone's hotspot | IN PROGRESS | — | the pull request; the phone checks below in the release pass |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-23, round 19 (phone tests 34 and 36).

| ref | what was wrong | fix |
|---|---|---|
| r19-native-1 (Android) | Update, then "No thanks" on Google's screen: the bell said "Downloading the update" and had no Update button | the app hears Google Play's answer (refused, cancelled, or a failed download), and the button comes back |
| r19-native-3 (Android) | the app restarted by itself when the download ended, over a visit being typed | the Play package no longer restarts the app. The app does, once no spot, visit, folder name, alert or report is being written and no camera, photo or permission screen is open |
| r19-native-2 (iPhone) | another phone's hotspot counted as Wi-Fi, so "Wi-Fi only" was not kept | the app asks iOS itself whether the connection costs data, and hears each change |

## Owner

- [x] 2026-12-23 — Are these three bugs? Yes to each on the All findings page, with no note.

## Notes

- For r19-native-3 the page gave two ways: "The app waits until you are done, or shows 'Restart now'." Built: it waits. No new
  words, so nothing to agree. The bell's "The app restarts when it is ready." stays true.
- A downloaded update that still waits when the app is closed is installed by the next press of Update (no new download). Not by
  itself at an opening: an install that keeps failing would then restart the app each time.
- Left: home Wi-Fi with iOS's Low Data Mode on. The app still counts it as Wi-Fi, but iOS holds a big update there, so the bell
  can stay at "Downloading… 0%". Counting it as mobile data would make the app say "You are on mobile data", which is not so.
- (Bug hunt, r89) No signal for a moment on a hotspot: the iPhone's half keeps the last network's word, as T1109's point does for
  mobile data, so a download that waits for Wi-Fi goes on waiting. What iOS itself says with no network was not tried.
- The patch of `expo-in-app-updates` is checked by `app/tools/in-app-updates-patch.test.ts` in the installed package.

## Test on the Mac

Before the merge: only that both apps still compile (Kotlin in the patch, Swift in `modules/bg-download`); a cloud thread cannot.
In the release pass: phone tests 34 (hotspot) and 36 (an update from Google Play) of the bug hunt.
