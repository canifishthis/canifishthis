# T1343 audit list, page 3 of 3 (2026-12-04, read-only audit of feat/ui-sweep; rewrites are proposals)

## Runs (runTiming.ts and ui-native/src/info/RunsTable.tsx)

core/src/runTiming.ts:426,442,481 | {n} species / Show every species / {n} runs of other species here | {n} kinds of fish / Show every fish / {n} runs of other fish here | "species" (QUESTION: "species" may be known by anglers; the owner can keep it) | no
core/src/runTiming.ts:443 | {name}, shown. Long-press to show only {name} | {name}, shown. Press and hold to show only {name} | "Long-press" | no
core/src/runTiming.ts:445 | In the water: spawning or surveyed here / A run here, not in the water then | In the water: fish spawn or are counted here / A run is here, but the fish are not in the water at this time | "surveyed", "then", label | no
core/src/runTiming.ts:455 | Spawners counted (DFO; total, else adults) — tap a stream | Spawning fish counted by DFO (total, or adults if no total). Tap a stream. | dash, "else" | no
core/src/runTiming.ts:456 | No counts: shown as such, never guessed | No count. We show it as no count. We never guess. | "shown as such" | no
core/src/runTiming.ts:462 | PSF dates are when fish enter fresh water. | Pacific Salmon Foundation dates are when fish enter fresh water. | abbreviation (also 473) | no
core/src/runTiming.ts:472 | Counts are DFO's spawner estimates for the surveyed stream: total spawners and adult spawners are separate estimates, shown apart. PSF runs carry no counts here. | DFO estimates how many fish spawn in the streams it surveys. Total spawners and adult spawners are two different estimates. We show them apart. Pacific Salmon Foundation runs have no counts. | colon, long, "carry" | no
core/src/runTiming.ts:474 | Offline: the run timing saved on this device (built {date}). | No signal. Showing run times saved on this phone (made {date}). | "built" | no
core/src/runTiming.ts:475 | Run timing is out of date for this map, so it isn't drawn. | The run times do not match this map, so we do not show them. | "isn't drawn" | no
core/src/runTiming.ts:476 | Run timing could not be loaded, so it isn't drawn. | We could not load the run times, so we do not show them. | passive | no
core/src/runTiming.ts:480 | No species is chosen, so no runs are listed here. Choose a species on the Facts map. | You have not chosen a fish, so no runs are listed. Choose a fish on the Facts map. | passive | no
core/src/runTiming.ts:483 | Run timing: {sources} | Sources for run times: {sources} | "Kind: text" | no
core/src/runTiming.ts:449 | Each watershed group by its runs. Zoom in for the streams. | Each watershed is coloured by its runs. Zoom in to see the streams. | compressed | no
core/src/infoWords.ts:100-123 | Up to {km} km / Only the lower part / Cannot swim up | keep; plain | fine | skipped (already plain)

## Map key / Layers (mapKey.ts, layers.ts, footPickers.ts, mapRail.ts, waterNav.ts) -- see Facts and Conditions for layers.ts rows

core/src/mapKey.ts:57 | Key to the colours: in the water now, passing through, a run here but not now, none recorded | Colour key: in the water now, passing through, a run here but not now, none recorded | "Key to" | no
core/src/mapKey.ts:105 | A very shallow lake is on this map. Its deepest depth line is {x} or less. | keep; plain | fine | skipped
core/src/footPickers.ts:15,51,53-55 | Show on the map / Facts on the map / Runs: when fish are in the water / Depth: lakes with a depth survey | keep; "Kind: text" pattern but short and clear | borderline | no
core/src/waterNav.ts:566,564 | Flows into the tidal {name} | Flows into {name}, near the sea | "tidal" (QUESTION: is "tidal" known to ESL anglers?) | no
core/src/waterNav.ts:571 | The parts of this water are not available | We cannot show the parts of this water now | passive | no
core/src/mapRail.ts:41 | You're outside British Columbia. This app only covers B.C. waters, so your location won't help here — the map and regulations still work. | You are outside British Columbia. This app covers only B.C. waters, so your location is not useful here. The map and regulations still work. | dash, contraction | no
core/src/mapRail.ts:63 | Save the places you fish: the water, the day, how the river and the weather were, and your notes and photos. | Save the places you fish. Save the water, the day, the river and weather, and your notes and photos. | colon, "how the river … were" | no
core/src/mapRail.ts:76 | Next you name the spot, then add your visit. | keep | plain | skipped

## Search (search.ts, recentSearches.ts, waterViews.ts)

core/src/search.ts:256 | Type two letters — a river, a lake or a town. Aliases count: "Vedder" finds the Chilliwack. | Type 2 letters of a river, lake or town name. Other names work too: "Vedder" finds the Chilliwack. | dash, "Aliases" | no
core/src/search.ts:257 | Nothing by that name in this bundle. | No water has that name. | "bundle" is jargon (also waterViews.ts:79, search.ts:258) | no
core/src/search.ts:258 | Search could not read the bundle. | Search could not load its data. | "bundle" | no
core/src/search.ts:273-280 | Cast for a lake or river / Reel in a river or town / Hook a lake by its name / Net a lake near a town / Find a creek to fish / Where to fish today? / Find your next fish spot / Name a lake to fish | Search for a lake or river (rotating examples can stay if plain: "Find a creek to fish", "Where to fish today?"). | fishing idioms | no
core/src/search.ts:311 | {name} — the map cannot place it yet | {name}: the map cannot show it yet | dash, "place" | no
core/src/recentSearches.ts:19 | You can also type a management unit (2-8), a region (region 2) or a town (near Hope). Small slips in spelling are forgiven. | You can also type a management unit (2-8), a region (region 2) or a town (near Hope). Small spelling mistakes are OK. | "slips", "forgiven" | no
core/src/recentSearches.ts:28 | {n} waters in MUs {prefix}… | {n} waters in management units {prefix}… | abbreviation "MUs" | no
core/src/recentSearches.ts:30 | {n} named waters, some by close spelling | {n} named waters, some with similar spelling | "close spelling" | no

## Spots (spotWords.ts, addSpotWords.ts, addSpot.ts, spotPageWords.ts, spotVisits.ts)

core/src/spotWords.ts:40 | The flow, the weather and the week before, as recorded for this moment. | Flow and weather at this time, and for the week before. | "as recorded", "moment" | no
core/src/spotWords.ts:96 | Only the folder goes. Its {n} spots stay and move to {None}. No spot is deleted. | Only the folder is deleted. Its {n} spots move to {None}. No spot is deleted. | "goes" | no
core/src/spotWords.ts:128 | The weather and the flow are recorded for this moment, so it is worth getting right. | We save the weather and flow for this time, so pick the right time. | "worth getting right" | no
core/src/spotWords.ts:140 | The gauge reading and the weather recorded with it are kept nowhere else. This cannot be undone. | The gauge reading and weather for this spot are saved only here. You cannot undo this. | double negative, passive | no
core/src/spotWords.ts:179 | Spots don't show up on the website yet. Accounts are coming, so your spots will be on your phone and here. | Spots are not on the website yet. Accounts are coming. Then your spots will be on your phone and on the website. | "show up", "here" | no
core/src/spotWords.ts:208 | I couldn't copy it from here. Select the address and copy it yourself: | I could not copy it. Select the address and copy it yourself. | "from here" | no
core/src/addSpotWords.ts:49 | Pick the water to go on: the gauge and the readings come from it. | Pick the water for this spot. The gauge and readings come from it. | colon, "to go on" | no
core/src/addSpotWords.ts:68 | How to get in, where fish hold, what to bring. Stays with the spot, not with a day. | How to get in, where fish stay, what to bring. This note belongs to the spot, not to one day. | "fish hold" | no
core/src/addSpotWords.ts:92 | Skip: spot only | Skip the visit. Save only the spot. | "Kind: text" | no
core/src/addSpotWords.ts:88 | What you caught, what worked, what the water was doing | What you caught, what worked, what the water looked like | "was doing" | no
core/src/addSpotWords.ts:27 | Decimal degrees, or degrees and minutes | keep (the format is the point) | precise term | skipped
core/src/addSpot.ts:12 | That is not coordinates I can read. | I cannot read those coordinates. | awkward | no
core/src/addSpot.ts:14,17 | Minutes run from 0 up to, but not including, 60. | Minutes must be from 0 to 59.99. (also seconds) | "run from… up to but not including" | no
core/src/addSpot.ts:21 | A comma between digits could be a decimal comma or the space between the two numbers. Write decimals with a point | A comma between digits is not clear. Use a point for decimals (49.0975, -121.9671). | 2 ideas | no
core/src/addSpot.ts:22,23 | Latitude runs from -90 to 90. | Latitude must be from -90 to 90. | "runs from" | no
core/src/addSpot.ts:25 | The minus sign and the letter disagree. Use one or the other. | Use a minus sign or a letter, not both. | "disagree" | no
core/src/spotPageWords.ts:30 | This water has no page to share. A spot itself, its place, notes and photos, is never shared. | This water has no page to share. Your spots are never shared: not the place, the notes or the photos. | "A spot itself" | no
core/src/spotPageWords.ts:31 | colours: how like your best visits | colours show how similar each day is to your best visits | "Kind: text", "how like" | no
core/src/spotPageWords.ts:54 | Sends the spot's id, never its place | Sends only the spot's ID number, never its place | "id" | no
core/src/spotPageWords.ts:107 | The readings below are for {day}, not this visit's day. They could not be read again, so the hours and the summary are not shown. | The readings below are for {day}, not for this visit's day. We could not load them again, so we do not show the hours or the summary. | passive | no
core/src/spotVisits.ts:54 | Records the water and the weather for another day you fished here, so the coming days can be read against it. | Saves the water and weather for another day you fished here. Then you can compare the coming days with it. | "read against it" | no
core/src/spotVisits.ts:70 | Its water, weather, notes, photos and rating are recorded nowhere else. The spot stays, and so do any other visits. This cannot be undone. | The water, weather, notes, photos and rating for this visit are saved only here. The spot and your other visits stay. You cannot undo this. | "recorded nowhere else" | no
core/src/spotVisits.ts:77 | How good each of the next five days may be, going by how you rated your visits here and how alike each day looks to them. … It is how your rated visits compare, not a promise of fish. | Shows how good each of the next 5 days may be. It uses your ratings of past visits and how similar each day is to them. [Then the weights, as in likeVisit.ts:138.] It is not a promise of fish. | "going by", "alike", long | no
core/src/likeVisit.ts:137 | Like your visit? | Is it like your visit? (QUESTION: label) | unclear | no

## More / Settings / Help / About (menu/*, more.ts, help.ts, updates.ts, appUpdate.ts, alerts.ts, offline.ts)

core/src/menu/words.ts:78 | The colour-blind palette changes the hues and nothing else. It has a light ground only. | The colour-blind colours change only the colours. They work on a light background only. | "palette", "hues", "ground" | no
core/src/menu/words.ts:96 | {App} reads British Columbia's freshwater fishing regulations onto a map: tap a stream or a lake and it says what the regulations allow there on the day you choose, alongside what the water is doing. | {App} shows B.C. freshwater fishing rules on a map. Tap a stream or lake. You see what the rules allow on the day you choose. You also see what the water is doing. | "reads … onto a map", colon, long | REGS? (keeps "rules" for "regulations"; a legal wording)
core/src/menu/words.ts:168 | Tell me what is wrong. Nothing leaves this device until you send it yourself, and only what you can see below. | Tell me what is wrong. Nothing leaves this phone until you send it. Only what you see below is sent. | 2 ideas | no
core/src/menu/words.ts:208 | I use your report only to fix the app's data. It holds what you wrote and the details you left switched on; your email, if you give one, is used only to reply — and only if you tick 'You may contact me'. | I use your report only to fix the app's data. It has what you wrote and the details you left on. If you give an email, I use it only to reply, and only if you tick "You may contact me". | semicolon, dash | no
core/src/menu/words.ts:269 | When the app hits an error it sends the error, the app version, the kind of screen, the id of the water you had open and a random id made on this device to my own server. Never your location, spots or photos. Nothing else. | When the app has an error, it sends: the error, the app version, the screen type, the ID of the open water, and a random ID made on this phone. It goes to my own server. It never sends your location, spots or photos. Nothing else is sent. | 1 very long sentence, "hits" | no
core/src/menu/words.ts:143-147 | Historical hydrometric data… / Real-time hydrometric data… / the CLEVER, COFFEE and ELF river forecasts | Past river flow and level data… / Live river flow and level data… (keep the product names) | "hydrometric" (licence text itself stays) | no (attribution names and licence labels stay as published)
core/src/menu/words.ts:11 | This app is not affiliated with, endorsed by, or sponsored by the Province of British Columbia or Fisheries and Oceans Canada (DFO). | keep | legal wording | skipped (legal)
core/src/menu/legal.ts:14 | Not legal advice — the B.C. synopsis and DFO notices are the authority. | This is not legal advice. The B.C. Synopsis and DFO notices are the official rules. | dash, "the authority" | REGS?
core/src/menu/legal.ts:22 | This app reads the B.C. Freshwater Fishing Regulations Synopsis, the Province's in-season changes and DFO's salmon notices onto a map. It is not legal advice. | This app puts the B.C. Freshwater Fishing Regulations Synopsis, the Province's in-season changes and DFO's salmon notices on a map. It is not legal advice. | "reads onto" | REGS?
core/src/menu/legal.ts:39 | salmon from the release | salmon data from the last app update | "release" jargon | no
core/src/menu/legal.ts:35 | Regulations as of {day} | Regulations from {day} | "as of" | no
core/src/menu/freshness.ts:42 | Newer release out | Newer data is available | "release out" | no
core/src/menu/freshness.ts:47 | Gauge ranks use another HYDAT | Gauge comparisons use older data (HYDAT) | "ranks", acronym | no
core/src/more.ts:40 | A newer data release is available. Reopen the app to use it. | New data is ready. Close and open the app to use it. | "release" | no
core/src/more.ts:58 | Out of step with the data | Does not match the data | idiom | no
core/src/more.ts:231 | Checks the river flows, the salmon and in-season feeds and the data release again | Checks again for river flows, salmon notices, in-season changes and new data | "feeds", "release" | no
core/src/more.ts:238 | nothing newer to fetch; river flows last published {ago} | no new data. River flows were last updated {ago} | "fetch", "published" | no
core/src/more.ts:243 | an update is downloaded and will be used at the next pause | an update is downloaded. It will be used the next time you leave and come back to the app | "next pause" (also updates.ts:43, 88) | no
core/src/updates.ts:49 | A new data release could not be used on this device; the app keeps the data it has | The new data could not be used on this phone. The app keeps using the old data. | passive, semicolon | no
core/src/updates.ts:57 | A download did not match its checksum | A downloaded file was damaged | "checksum" | no
core/src/updates.ts:60 | Not reached from this device yet | Not checked yet | passive | no
core/src/updates.ts:64 | The release is not open yet | The new data is not ready yet | "release is not open" | no
core/src/updates.ts:63 | {name}: {problem}. {last}. | {name} -- {problem}. {last}. (put the name on its own line) | "Kind: name" | no
core/src/updates.ts:88 | New regulations downloaded — they'll apply next time you come back to the app. | New regulations are downloaded. They will be used the next time you open the app. | dash, "apply", "come back to" | no
core/src/appUpdate.ts:42 | New data needs a newer app. This phone has no Google Play to ask, so the app cannot check for one. | New data needs a newer app. This phone has no Google Play, so the app cannot look for a new version. | "to ask" | no
core/src/appUpdate.ts:77 | If you wait, I keep it under the bell. | If you wait, the notice stays in the bell. | idiom | no
core/src/appUpdate.ts:37 | …asks the store again each time it opens. | …checks the app store again each time you open it. | "asks the store" | no
core/src/offline.ts:59 | Choosing map regions one at a time comes when the map is split by region. The regulations stay whole either way. | Soon you can pick map regions one at a time. The regulations will always stay complete. | "comes when" | no
core/src/alerts.ts:333 | Notifications are made on this phone. Nothing is sent to a server: the app checks the gauges and the data itself, about every 15 minutes at best. Android may check less often while the phone is idle. | The phone makes the notifications. Nothing is sent to a server. The app checks the gauges and data by itself, about every 15 minutes at best. Android may check less often when the phone is idle. | colon, passive (also 340-342: 4 long sentences about iOS; 348-351: 4 more) | no
core/src/alerts.ts:357-366 | Server wake-ups: not registered yet. / Server wake-ups: registering this phone… / … off (no notification is on); our server keeps no push token for this phone. | Server signals: this phone is not set up yet. / Setting up this phone… / Off. No notification is on, and our server keeps nothing for this phone. | "Kind: text" label ×10, "wake-ups", "push token", "registered" | no
core/src/alerts.ts:381 | … Each alert tells you once when the gauge crosses its line, and is ready again once the reading is back across. | Each alert tells you one time when the gauge crosses its line. It is ready again after the reading goes back across. | 2 ideas | no
core/src/alerts.ts:411 | A level for the day, against other years | A level for the day, compared with other years | "against" | no
core/src/alerts.ts:416 | Custom level, {lo}-{hi} (50 is the median) | Your own level, {lo}-{hi} (50 is the middle) | "median" | no
core/src/alerts.ts:427 | This gauge has no historical record of its {q}, so it has no usual levels to alert on. | This gauge has no past data on its {q}, so we cannot set an alert on usual levels. | "historical record" | no
core/src/alerts.ts:441 | This version alerts when a gauge crosses a line. These saved alerts could not become one; set them again if you still want them. | This version sends an alert when a gauge crosses a line. These old alerts could not be changed to that type. Set them again if you still want them. | "become one" | no
core/src/alerts.ts:447 | the alerts file could not be read; a copy was kept aside on this phone | We could not read the saved alerts. We kept a copy on this phone. | "file", "kept aside" | no
core/src/alerts.ts:473 | woken by our server | started by our server | "woken" | no
core/src/alerts.ts:538 | The line is worked out for each day from the gauge's record, so it moves with the date | We work out the line for each day from the gauge's past data, so it changes with the date | passive | no
core/src/alerts.ts:542 | It is {above} that now ({x}), so the first notification comes after it crosses back and then {above} again. | It is {above} the line now ({x}). You get the first alert after it goes back and then crosses {above} again. | compressed | no
core/src/alerts.ts:314 | {station} · {q} rises {n} % or more within 24 h | {station} · {q} rises {n}% or more within 24 hours | "h" abbreviation | no
core/src/help.ts:118 | This quick look only points things out. Type a water's name here, like "ved", and tap it to open its page. | This is a short tour. Type a water name here, like "ved", and tap it to open its page. | "points things out" | no
core/src/help.ts:123 | Tap the day to choose another; the map's colours and every page follow it. | Tap the day to choose another one. The map colours and all pages change to that day. | "follow it" | no
core/src/help.ts:128,133 | {Conditions}, on a water's page, shows how high the river runs. | {Conditions}, on a water's page, shows how much water is in the river. | "how high the river runs" | no
core/src/help.ts:232 | Data badges (More tab) | Data labels (More tab) | "badges" | no
core/src/help.ts:253 | Refresh before relying on it. | Refresh before you trust it. | "relying on" | no
core/src/changelog.ts:42-163 (sampled) | Info: a water's Info tab shows… / Gear: a water says when… / Regulations: a river's rule now reaches the lakes at its head… / boundary labels no longer pile on each other / a pinch zoom keeps gliding after you lift your fingers, as a quick flick should | Plain sentences with no "Kind:" prefix; drop "reaches the lakes at its head", "pile on", "gliding", "slough" | every entry starts with a "Kind: text" label; idioms | no (QUESTION: owner to say if release notes are in scope)

## Notices and errors (install.ts, net.ts, screenFault.ts, replaced.ts, inseason*.ts, dayPicker.ts, Shell.tsx)

core/src/screenFault.ts:10-26 | {Screen} hit a problem and could not be drawn. (14 lines) | Something went wrong. {Screen} could not be shown. | "hit a problem", "drawn" | no
core/src/install.ts:19 | The download has not moved for a minute. It carries on by itself; if it stays stuck the app starts that file again. | The download has stopped for a minute. It will continue by itself. If it stays stopped, the app will start that file again. | "has not moved", "carries on", "stuck" | no
core/src/install.ts:96 | The new regulations could not be put in place. The app is still using the data it had. | The new regulations could not be installed. The app is still using the old data. | "put in place" | no
core/src/install.ts:188 | The newest map data would not open, so the app is using the data it had before. | The new map data could not be opened. The app is using the older data. | "would not open" | no
core/src/install.ts:235-238 | … swiping the app away in the app switcher stops it until you open the app again. | … closing the app from the list of open apps stops it until you open the app again. | "app switcher" | no
core/src/net.ts:17 | On a slow connection: the regulations you ask for first, nothing downloaded ahead, large files only when you say | Slow connection. We load only the regulations you open. We download nothing ahead of time. Large files come only when you ask. | colon list | no
core/src/net.ts:35 + Shell.tsx:729 | Slow connection — showing what I have (net.ts) / showing what we have (Shell.tsx) | Slow connection. Showing saved data. (one string, one voice: "I" and "we" are mixed today) | dash, inconsistent voice | no
core/src/net.ts:36 | Offline — showing what's saved on this device | No signal. Showing data saved on this phone. | dash | no
core/src/net.ts:48-50 | {what}: still loading (slow connection) / not available offline / couldn't load | {what} is still loading (slow connection) | "Kind: text" label | no
core/src/replaced.ts:27 | This page's data was replaced by a newer release. | This page has old data. New data is ready. | "replaced by a newer release" | no
core/src/inseason.ts:366 | Shown as posted; the answers on this page do not include it yet. | Shown as posted. The answers on this page do not include this change yet. | semicolon, "it" | REGS
core/src/inseasonInbox.ts:351 | The latest in-season notices could not be read by this version of the app. Shown: the last ones it read. | This version of the app could not read the latest in-season notices. We show the last ones it could read. | passive, "Shown:" | no
core/src/inseasonInbox.ts:357 | 1 in-season notice could not be read by this version of the app. It is not shown; the others are. | This version of the app could not read 1 in-season notice. We do not show it. We show the others. | passive | no
core/src/dayPicker.ts:49 | Only days in {year} can be chosen: the regulations here are one calendar year. | You can choose only days in {year}. The regulations here are for one calendar year. | colon, passive | REGS (keep the year rule)
core/src/dayPicker.ts:54 | Days after {day} can't be chosen: these regulations end then. | You cannot choose days after {day}. These regulations end then. | passive | REGS

## Skipped (read but already plain, or out of scope)
- DeveloperCard, DeveloperModal, update-log dev controls (updateLog.ts:81-118), "Read data from (development builds only)".
- All parse/format errors in waterFacts, lakeFacts, method, paint, access, accessTags, salmon, runTiming, statusIndex, trout.ts (throw/dev messages), `*.golden.ts`, `*.generated.ts`, fixtures.
- Verbatim law: DFO "To be determined", the rule-book row text (words.ts:92,93 quote lines), glossary text, licence/attribution names in menu/words.ts:130-147 and menu/licences.ts, the legal non-affiliation line (menu/words.ts:11).
- Already plain and not listed: standing.ts:39-44, mapKey depth legend, spot folder labels, most of install progress lines, most of help.ts:212-221.
- ui-native `.tsx` and ui `.ts` hold very few literal words of their own: nearly all angler text is imported from core. Only Shell.tsx:729 ("Slow connection — showing what we have"), SalmonCard.tsx, GroupCard.tsx:69 and GetAppBlock.tsx:37 were seen with literals; they are listed or already plain.
