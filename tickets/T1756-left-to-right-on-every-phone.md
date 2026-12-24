# T1756 — On Android phones in Persian, Arabic, Hebrew or Urdu the months run backwards

Status: IN PROGRESS — built; waits for merge, then a phone check on the next build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1756 | The app runs left to right on every Android phone | IN PROGRESS | — | merge, phone check |

Release: this release
Affects: mobile app

Source: bug hunt round 20, ref `r20-native-1`. The app's words stay English, but Android turned its layout round. The letters of the months ran
from December to January over a bar that did not turn, so a closed month read as open. "Low" and "High" changed places on the conditions
key, and the date slider moved away from the finger.

## Cause
Expo's Android template says `android:supportsRtl="true"`. React Native then turns every left and right when the phone's first language runs
right to left. Charts (SVG) and touch positions are not turned. Nothing in the app is written for right to left.

## Fix
`apps/mobile/plugins/with-left-to-right.js` writes `android:supportsRtl="false"`, and `tools:replace` so a library that says "true" cannot stop
the build. React Native's `I18nUtil.isRTL` asks this flag first. The iPhone is safe: it turns only an app that lists such a language.
Checked in the cloud: the resolved manifest (`expo config --type introspect`) says "false". Not checked: a built app on a phone.

## Mac check
At the release pass, with the phone's FIRST language set to Persian or Arabic (a full close and open after): Chilliwack River, Rules shows J F M
A M J from the left, and today's line stands on the right month; in Facts, Runs a press near the left end of the date slider gives an early date
(phone test 37 of the bug hunt). The Android build passes the manifest merge.

## Owner
- [x] 2026-12-23 — Is this a bug (`isbug-r20-native-1`)? → yes (findings page, 2026-12-23)
