# T1326 — The pinned MapLibre on iPhone too, behind a swappable map backend
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1326 | The pinned MapLibre on iPhone too, behind a swappable map backend | OPEN | — | FIRST in the next build, before any Mapbox swap: measure iOS, pin it, one backend seam |

Owner 2026-11-29: "But the map libre build needs to be on iOS too.... It is all mobile apps it is on", then: "this Is something very important to do next build. Even if mapbox swaps in we want to do this fix first so that it is a swappable backend in case we need to pivot from mapbox."
Found at the 0.10.0 production build: only Android carries the pinned MapLibre (`app/tools/maplibre-android/pin.env`, T978: upstream main 13.7.1-main.3a6b955 for the feature-state fix, upstream PR 4919). The iPhone build links the binding's own MapLibre iOS 6.31.0 by Swift Package (`@maplibre/maplibre-react-native` 11.5.0), unpinned by us and never measured for the same defect ("iOS never carried the patch", T893). 0.9.0 and 0.10.0 (47) shipped to TestFlight that way.
Work: 1. measure the iPhone map: the feature-state cost the Android pin fixes (T512's test), pan frames (T1322), on a real iPhone. 2. pin iOS: one named MapLibre iOS version or commit in ONE pin file beside Android's, built or fetched the same way every time, and the build refuses any other (a build-id or version check on the archive, as build-apk.sh does for the AAB). 3. the swappable backend: the map engine sits behind the T1154 seam on BOTH platforms, so MapLibre stays a working backend if Mapbox comes in and a pivot back is a switch, not a rewrite; a test builds and smoke-runs each backend. 4. `deploy/staging/build-ios-testflight.sh` sets what its config check needs itself: today its Info.plist check (`expo config --type introspect`) trips the Android guard unless `MLN_LOCAL_MAVEN` is set by hand (done by hand for build 47), and the script stops after the upload without running the distribute step it documents.
Acceptance: an iPhone build names its pinned engine and refuses another; the measurement is kept with the ticket; both backends build from one switch; the iPhone script runs clean from a fresh checkout through distribution.
Depends: T1154 (the seam), the Mapbox decision (this goes first). Size: L. Owner: no. Default: n/a.
