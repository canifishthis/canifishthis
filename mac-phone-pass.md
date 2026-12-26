# mac-phone-pass: looks on a real phone (cloud, updated 2026-12-26 09:40Z; section D of mac-ready.md)
ONE LOOK HOLDS A MERGE: T1977 (whitefish tips read aloud), job 12 in part B of mac-ready.md. The rest blocks no merge, and nothing here is needed before the data build. Do them on the first build or staging deploy that holds the change. "Lines" = tickets/T1600-files/cloud-mac-checks.md.
A failed line becomes a new ticket.

1. BEFORE THE CUTOFF, the structure fixes (#1319, #1351, #1354, #1356, #1359): lines 34 and 35 of the Lines. Then the Lines, section 3: #1145 fresh install on iPhone and Android, and an update over 1.0.0; #1148 and #1150
   /water/chilliwack-river in a phone's browser; #1153 the date set to April 5, 2027; #1137 Update button; #1111 Esri words, slow bar.
2. Once merged; the steps are in each PR's "Test on the Mac". #1163, #1164, #1177 and #1185 wait for Dawson's answers first.
   - #1132 (not looked at on a phone yet): Salmon view of Kuthai and Atlin Lakes: the banner with the notice's number and dates, and the map stripe.
   - Rules and facts: #1147 Vedder link; #1163 the in-season box; #1164 Bugaboo Creek's headline; #1177 a search for "Revelstoke Dam";
     #1185 Kootenay Lake Main Body, Facts; #1197 words for the picked day; #1199 facts of the last water do not stay.
     #1204 on a day DFO closes a river to all fish, a fish opened from Facts shows its look and no "Keep"; #1206 a creek with no name that
     runs into a river under an "including tributaries" notice shows the notice (skip it if none is in effect).
   - Spots: #1162 "Read the day again" (move a visit's day, save, edit another visit at once: both stay); #1169 photo and Save, pin and
     Cancel; #1173 a visit moved to another day with no signal.
   - T1731, Android: start a new spot, type notes, tap a gauge alert: the page asks before it leaves. The folder list with many
     folders scrolls. T1735: search "Parksville" and tap it: the town is in the middle of the map above the list, not under it.
   - Links and alerts: #1183 alerts; #1186 two gauge taps; #1192 a link over an open spot; #1194 links and restarts, and:
     an alert on a gauge not on the river's first part opens that part on Conditions with the gauge chosen; one made under More,
     Notifications opens the gauge's own page; a bell notice for one part opens that part's Rules with the notice; Android on a slow
     line: the closed "Slow connection" bar stays closed at the next load. Test bed `big-update` now expects More to say "New data
     needs the latest app." or "New data needs a newer app."
   - Downloads and signal: #1171 Refresh after airplane mode; #1180 (T1681) Satellite on a slow line: a first open until rivers have colours
     (over about 3 s: a ticket), and "Zoom buttons" before the pictures are in; #1188 satellite Try again and Storage used;
     #1191 an update cut short; #1200 "Slow connection" goes away. #1363 (merged), on a very bad network: T1960 open the app once on a good line, go to the bad one, restart, open a water closed by a notice: the notice is there at once.
     T1961 send a problem report, close the app while it says Sending, go back to a good line, open the app: the report arrives, once.
   - Layout (#1226, T1687; #1219, T1684, the gauge chart): a sheet with a long title at the largest text on the smallest phone; the Stamp River
     mark card; a phone browser held sideways; a saved spot opened from the Spots tab, then Back. #1429 (T2026, line 52 of the Lines), once merged: Map tab of the Fraser River on a small phone, open the list of parts: the map stays in view above it (about a third of the screen) and Show regulations is not cut off. On an iPad: scroll Facts down, turn it and turn it back: the page stays at the same place. #1432 (T2040, merged), iPhone and Android, the phone's largest text and one notice waiting: the number on the bell can be read and sits inside its dot, clear of the search bar's edge; the "!" on the refresh button after a failed update is drawn the same way. #1434 (T2027, merged), largest text: Vedder River, Conditions, open "4 gauges used for this estimate": each row starts with the gauge's whole name; Chilliwack River, Facts, Key: "salmon and steelhead" is whole, and the map goes back to its height when Key is pressed again. #1442 (T2029), once merged, iPhone: answer "Allow Once" for location, turn on My location, go to the home screen, come back after ten minutes, tap My location: the phone asks again, and no blue dot stands on the old place.
   - T1740 a lake with no name (18 ha at 49.0565, -124.1323): it shows its map, Share gives a link, and a saved satellite area still says
     saved when the lake is tapped at its other end.
   - #1221 (T1749), iPhone and Android: save Cultus Lake (its Map tab, "Save satellite for offline"), turn on airplane mode, choose
     Corridors in Layers: the satellite fills the whole lake inside one outline, with no plain patch or line in the middle. The same on
     Harrison Lake. A lake saved in an older build must be removed and saved again first.
   - #1223 (T1742), also in airplane mode: Chehalis River, Conditions then Facts: the line has no gap up to the lake; Brydges Creek from
     search and from a link: its line shows at once and the map does not zoom by itself; one small lake.
   - Website, after a staging deploy with them: #1222 a water page on a slow network says it checks for updates, then the box goes; #1216
     date set to January 2, 2027: a lake that closes January 1 says "Today, Jan 2" and Closed from the start.
   - After the data build, #1181 (T1722): Widgeon Creek shows the list "Rules in Widgeon Valley National Wildlife Area"; Vaseux Lake says it
     is partly in the area. #1233 (T1723): Osoyoos Lake lists "at swimming beaches, May 1 to October 1" under "Where you can't fish", also in winter.
   - #1262 (T1762, T1763), once merged: on a phone with little free space, start an update: the line under More says how much space is needed. Close the app while a map update is
     coming and open it again: the "Regulations data" download does not come a second time.
   - T1764 and T1761 (a second PR, after #1194): new install on Android 13 or later: More, Notifications says "The phone will ask you to allow notifications when you turn one on."
     before anything is turned on. The test bed's push-absent (Android) and push (iPhone) scenarios press the new question.
   - #1270 (T1765, merged). iPhone on another phone's hotspot, "Wi-Fi only" on: save a small satellite area, it says "Waiting for Wi-Fi". Android, installed from Google Play, with an
     update on offer: Update, then "No thanks": the Update button in the bell comes back. Update again and accept, type a visit until the download ends: the app does not restart
     until the visit is saved or closed, then it restarts by itself a few seconds later.
   - #1283 (T1756, T1757; merged, needs a new app build; "Mac check" in both tickets). Android with Persian or Arabic as its FIRST language: Chilliwack River, Rules: the months run
     J F M A M J from the left; the Android build passes its manifest merge. Android and iPhone: a DFO link on page 12 of the rule book opens in the browser.
   - After the data build, #1224 (T1800 to T1803; tickets/T1800-files/mac-checks.md in that PR): the amber striped Rubble Creek area with its name; amber warnings on Daisy Lake,
     Cheakamus River, Bleeker Lake and Pinchi Lake; the red part of Seton, Morice and Prudhomme lakes on closed days.
   - #1301 (T1838), once merged: two spots saved at the same place inside a folder; tap the "2" mark on the map: a page titled "2 spots at this place" opens with just those two,
     and Back goes to the Spots list.
   - #1295 (T1837), once merged: tap the link https://canifishthis.ca/?lat=49.1&lon=-121.96&z=13 on a phone: the app opens the map at that place.
   - After the data build, #1322 (T1921), iPhone and Android: Chilko Lake shows the park name "Ts’ilʔos Park", and Boya Lake "Tā Ch’ilā Park (Boya Lake Park)". The "ʔ" and
     the "ā" must show as letters, not as an empty box. #1427 (T1923): Wahleach Lake, Facts: the name on the map also says "Also called ...".
   - #1330 (T1910), after job 11 and with an app that holds it: Lillooet Lake, Facts: the small scroll icon opens "Depth charts" and a chart lies on the lake. The rest, with T1911 (charts saved by region): the T1910 line of the Lines.
   - #1338, once merged, on Conditions: the T1937 and T1938 lines of the Lines (Skagit River, Level, a coming day says "No level forecast"; Flow, Level and Change are tabs; seven days in one row).
   - Notices and alerts (merged): T1767 a side creek of a river with an "including tributaries" notice: a line such as "Salmon River and its tributaries" stands above the Province's words. T1768 press a Fraser River steelhead notice in the bell: the Rules page that opens has its full words. T1769 More, Notifications, Add an alert, type "bella coola river": only the gauge that still reports is listed. #1372 and #1384 (merged): "Test on the Mac" in the tickets T1963, T1964 and T1968. T1968, the shorter alert form: also with the largest text, and the Done bar over the number keys on iPhone; then the test bed scenarios saved-spots (changed, never run yet), notify-fire and keyboard. T1995: TalkBack, then VoiceOver, notifications blocked for the app: add an alert and hear the red line said aloud. #1440 (T2041, merged), Android: turn off only "Gauge alerts" in the phone's settings for the app; More, Notifications: the Gauge alerts part says "Gauge alerts are turned off in the phone’s settings, so none can be shown." with a button to the settings; turn it on again and the line goes. #1446 (T2046), once merged, Android, needs two builds one after the other on the internal track, the older one must hold #1446: a river's Rules page on another day, press Update in the popup: "Downloading the update. The app restarts when it is ready." shows, the app restarts, the same page and day open. #1402 (merged; T1996, T1997), TalkBack and VoiceOver: save a stretch of a river's satellite, turn the connection off, hear "The download stopped. The connection stopped. Check it, then try again."; run saved-spots and notify-fire only on a build that holds it (new words). T1998 (merged), both phones, largest text: the alert form's number (Kootenay Lake, 531.86) shows all its digits; with the screen reader, − and + say the new number. Settings: #1196 Colour-blind stays after a restart.
3. Dawson's phone pass: tickets/T1600-phone-pass-checklist-0-12-0.md.
4. 21 suspected bugs to try on a real phone, tab Bugs of Dawson's findings page: https://claude.ai/artifact/2cVBQabdgwAMJ2utwAP55N
   Many are being fixed now: look for a merged fix first.
