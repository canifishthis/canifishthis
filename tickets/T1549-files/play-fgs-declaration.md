# T1549 — Play Console foreground-service declaration: NO LONGER NEEDED (retired 2026-12-14)

Play refused versionCode 55 ("You must let us know whether your app uses any Foreground Service permissions"). The owner
chose to drop the foreground service instead of declaring it (2026-12-14: "lets switch it please. older phones can just
have the download resume when phone opens"). The satellite download is now a user-initiated data transfer job
(Android 14+, `CorridorDownloadJob`, permission `RUN_USER_INITIATED_JOBS`, a normal permission with no Play form), and the
release's merged manifest has no `FOREGROUND_SERVICE*` permission and no service with a `foregroundServiceType`
(`apps/mobile/plugins/with-no-foreground-services.js` removes the ones a library brings). In Play Console answer
"No" to "Does your app use foreground service permissions?". The words below describe the OLD build and are kept only as history.

---

# T1549 — Play Console foreground-service (dataSync) declaration

The words below are for Play Console, App content, Foreground service permissions, type "Data sync". Paste them as they
are. They match what the app does (`app/apps/mobile/modules/bg-download/android/.../CorridorDownloadService.kt`,
manifest `foregroundServiceType="dataSync"`, `stopWithTask="false"`). If the build changes, change these words too.

## Which permissions

`FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_DATA_SYNC`. No other foreground-service type.

## What the feature does (paste)

The app lets a fishing reader save a band of satellite map along a river, to use with no phone signal. The reader picks a
river, taps Download, and the app downloads the satellite map pictures for that area (from a few MB to a few hundred MB).
The download is started by the reader's tap. While it runs, the app shows a progress notification. When it ends, the
reader gets one notice: saved, or not finished (on Android 15, after the 6-hour limit: stopped, and it goes on when the
app is opened).

## Why it must be a foreground service (paste)

A satellite area can take several minutes on a weak connection, and the reader usually puts the phone away or switches to
another app while it downloads (many readers start it at home or in a car, then leave). The download runs in the app's
own process. If the app is only in the background or is swiped away from the recent apps, Android can end the process and
the download stops half done, so the reader reaches the river with no map. A foreground service keeps the process alive
until the download ends, and the notification shows the reader that it is working. A normal background job (WorkManager)
cannot be used: the map library downloads inside the running app, and a deferred job may start much later or never.

## What the user sees (paste)

- An ongoing notification with a progress bar and a line such as "Downloading Fraser River" and "42% · 18 of 43 MB".
  A tap opens the app.
- When the download ends, the bar goes and one notice stays: "Fraser River is saved", or "The download did not finish".
- The reader can cancel at any time in the app (the Cancel button in the save window, or Stop in More, Offline maps). Cancel stops the
  service at once and removes the part.
- Notifications are asked once, at the first download, on Android 13 and newer. If the reader says no, the download still
  goes on and the service still runs; only the notice is hidden.

## How it ends (paste)

The service is started only by the reader's tap on Download, when the reader opens the app and an unfinished download
resumes, or when a download held for Wi-Fi goes on because Wi-Fi is back. If Android does not allow the start at that
moment (the app is in the background), the app does not try again: the download goes on while the app is open, or the next
time it is opened. It stops by itself when every download has finished, failed or been cancelled, or is held to wait for
Wi-Fi (the reader's "Wi-Fi only" setting on a mobile connection). It never runs on its own
without a download. On Android 15 the 6-hour limit for data sync services is handled: when the system calls `onTimeout`,
the service stops at once, posts "The download stopped. Open the app and it will go on.", and the download resumes the
next time the reader opens the app. It does not restart itself (`START_NOT_STICKY`).

## What it does not do (paste, if the form asks)

It does not collect, upload or share any data, location or personal details. It only downloads public map files to the
device's own storage. It does not run at boot and does not run when no download is going on.

## Short demo video (Play asks for one)

Record the screen of a phone with Android 14 or newer and the release build (60 to 90 seconds; narration not needed):

1. Open the app, open a river, open the satellite save window, pick the area and its detail, and tap Download.
2. Pull down the notification shade: show the "Downloading ..." notice with the progress bar growing.
3. Press Home. Open recent apps and swipe the app away. Pull the shade down again: the notice is still there and the
   percent keeps growing.
4. Wait until it ends: "... is saved" shows in the shade. Tap it: the app opens.
5. In the app, open More, Offline maps: the saved area is in the list.
6. (Optional, 15 s) Start another download and tap Cancel (or Stop in Offline maps): the notice goes at once.
7. (Optional) Android Settings, Apps, the app, Notifications off, then a download: the download still ends, with no
   notice (shown in More, Offline maps).

Upload it to YouTube as unlisted and paste the link into the form, or attach it as Play asks.
