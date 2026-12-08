# T1123 — iPhone may still show the "New app version" notification toggle text

Status: IN PROGRESS (b012/1) — checked in code: iPhone never offers the switch; simulator picture owed.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1123 | iPhone may still show the "New app version" notification toggle text | IN PROGRESS (b012/1) | | not checked yet |

Source: the 0.9.1 chat's T1098 lane, 2026-11-25: "ui-native may still show 'New app version' toggle text on iPhone
(not checked)". Related: T1073 (the app-update notice only when the phone can install it), T234, T1110.

Check on the simulator whether the notification settings on iPhone show a "New app version" toggle, and what it
does there (an iPhone gets its updates from the App Store or TestFlight; the app's own update check is Android's).
If it shows and does nothing, remove it on iPhone or make it true; the privacy page's sentence follows.

Acceptance: a picture of the iPhone settings; the toggle either works or is gone, with a test. Severity: low.
Release: 0.9.2, with T1073. Model: Sonnet. Size: S. Owner: no.

## 2026-12-07 (b012/1)
By the code: the switch shows only when `notifications.appVersion` is true (`notify.native.ts`: `VERSION_FILE !== null`),
and `VERSION_FILE` is null unless `appUpdateBackgroundNotice(channel)`, which is true only for the sideloaded Android APK
(`appUpdate.test.ts` "only the sideloaded APK raises the background new-version notice" pins `app-store` and `none` false).
So an iPhone never shows it (T888/T1073 already did this); `Notifications.test.tsx` pins no switch without `appVersion`.
No privacy sentence names it. Left: the simulator picture of the iPhone's notification settings.

## 2026-12-07 (b012/1)
By the code: the switch shows only when `notifications.appVersion` is true (`notify.native.ts`: `VERSION_FILE !== null`),
and `VERSION_FILE` is null unless `appUpdateBackgroundNotice(channel)`, which is true only for the sideloaded Android APK
(`appUpdate.test.ts` "only the sideloaded APK raises the background new-version notice" pins `app-store` and `none` false).
So an iPhone never shows it (T888/T1073 already did this); `Notifications.test.tsx` pins no switch without `appVersion`.
No privacy sentence names it. Left: the simulator picture of the iPhone's notification settings.
