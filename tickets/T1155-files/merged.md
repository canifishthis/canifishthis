# T1155 — merged tickets (2026-12-04, T1412)

Owner's words (2026-12-04): List 1 "Apply all 47 (Recommended)", under T1412.

## T1108 — Idea: the Mapbox mobile SDK (no navigation) for free offline corridor maps (from T1108-mapbox-sdk-for-offline-corridor-maps.md)
Status was OPEN, reopened by the owner 2026-11-25 evening: first the engine seam (T1154), then the trial (T1155, this
ticket); he decides after the trial. No commits. This ticket stays the record of the idea and the research.
Source: owner 2026-11-25 ~00:40 (planning chat), verbatim: "i got an idea for free offline maps for corridors we could
integrate mapbox mobile sdk with no navigation and it will be free until 25k users which should be more then good. we
could implement that in 0.10 ?" Belongs with T79 (imagery corridor + pools), roadmap chat 4c.

The research handoff (owner pasted "offline satellite imagery + a reversible Mapbox engine") is kept whole at
`docs/app-integration/T1108-files/handoff-2026-11-25-offline-satellite-and-reversible-engine.md`. Its direction: the web
stays on MapLibre + PMTiles; the phone app may move to the Mapbox SDK for basemap and imagery only; our PMTiles layers
stay; switching back to MapLibre stays easy; provincial orthophotos later if GeoBC grants a licence.
His words, verbatim: "i feel like this is an important thing to nail down and the first step could be figuring out
how we can restructure things under the hood to make it so a engine switch like this would be easy. then we could
have. the next ticket after that be a testing it out for the apps. basically we can get a free token figure out
how to properly have it in the map being public repo and then test it with corridor downloading and mobile
satellite online using it since it is mau based. then we can gauge how similar it is to what we had (space
requirements and performance) and also we can make sure our pmtile thing we get working well and the painting etc
still happens well and is performant."
That replaced his earlier picks ("Stay on MapLibre (Recommended)", offline imagery "Nothing now") with T1154 (the seam),
then T1155 (the trial), then his go / no-go. Where the handoff and the four research passes differ, the trial settles
it: the handoff reads Mapbox's help page as "offline is included in monthly-user billing" (to confirm with Mapbox in
writing, the letter below); the passes found the SDK reads no PMTiles (the handoff agrees: a local tile server),
telemetry on by default (opt-out), and a full move sized at 8-12 lane-weeks before any seam existed.

Owner's addition 2026-11-25 00:38 (planning chat), verbatim: "also in 0.10 when we add offline corridors we will switch
mobile to use mapbox online satellite too and remove esri from mobile." So on a go the scope is both: Mapbox for offline
corridor imagery and for the online Satellite map on Android and iPhone, Esri World Imagery removed from the phone
apps. The web is not named, so it keeps Esri until he says otherwise (planning chat's reading). To list: the map
credits and Sources and licences (T235), the privacy page and the stores' data answers (T1098, T1099), the App Store
"content rights" answer that names Esri (T1071), the `self-host-everything` exception list (Mapbox in, Esri out on
mobile), whether Mapbox's terms allow its satellite tiles inside MapLibre, and what the monthly-user count is counted
on. Added 2026-11-25 13:23 (iOS chat): during the App Store walk-through the owner said of the content-rights answer "we
will be changing it to mapbox soon". The 0.10.0 submission answers for Esri, as the app ships; when this ships, two more
places name the new provider: the App Privacy coarse-location row and the App Review notes.

Research questions it asked (the trial answers them): free allowance and what counts as a user; offline terms (tile
packs per device, expiry, call-home); two engines (a second engine for one screen, or the whole map moved); rules
crossed (`self-host-everything`, telemetry vs the privacy page and both stores, an access token inside the app, the web
app's own allowance); the alternatives (our own corridor imagery tiles from an open source served from R2, Esri's
offline terms; costs in storage and egress).

Scoped 2026-11-25 (four read-only passes, Opus; vendor pages read 2026-11-25):
- The app had no Mapbox. Web and phone share one Esri World Imagery definition (`app/packages/map/style/layers.source.json:10-20`,
  `endpoints.ts:56-68`, mobile `config.ts:97-104`); an optional ArcGIS key is supported.
- Mapbox Product Terms (2026-10-20) s2.9.1: "Customer shall use the Mobile SDKs as Customer's exclusive means of
  accessing the Service Offerings in mobile applications." So Mapbox tiles in a phone app through MapLibre are not
  allowed without a signed Order. s1.9 and s2.8.1 forbid downloading or storing outside SDK limits; s2.9.2 gives
  monthly-user billing (25,000 free) only with a "Qualified SDK", otherwise per request (Raster Tiles API: 750,000 a
  month free, then $0.25 per 1,000).
- The Mapbox SDK reads no PMTiles (an in-app tile server for our 225 MB basemap and atlas), sends location and usage
  telemetry (opt-out only), is closed source (our pinned feature-state fix, upstream PR #4919, could not be patched), counts
  every map view as a monthly user, caps offline at 750 tile packs. A full move: 8-12 lane-weeks, 7 lanes, high risk. A
  hybrid (one Mapbox screen): large, telemetry there, a second native engine (clash unproven).
- Esri (E300 of 2026-11-10, E204 of 2026-08-14): the KEYLESS `services/server.arcgisonline.com` address the app ships has
  no licence grant (E204 s3.2(a)); unlicensed, Esri can block it at will. With an ArcGIS Location Platform key MapLibre is
  allowed (E300 fn 64, fn 109): 2,000,000 basemap tiles a month free, then $0.15 per 1,000. Offline only in Esri's own
  SDKs (E204 s3.2(c)).
- Others (5 satellite sessions a user-month at 100 tiles): Stadia Alidade Satellite $80 a month, caching "not to exceed
  100MB ... per device" (s8.4), bulk download forbidden (s30.1); MapTiler $30 then $0.15 per 1,000, no export; Google 2D
  tiles no cache or offline, about $240 a month at 1,000 users; provincial orthophotos "Access Only" (redistribution
  needs the Province's written permission); open 10 m imagery (Sentinel-2) is redistributable, owner called 10 m
  "useless". No provider allows offline corridor imagery freely through MapLibre.
Owner's answers (2026-11-25, planning chat dialogs), verbatim: Web: "Web keeps Esri (Recommended)". Spend: "$0 overage +
kill switch (Recommended)" (asked for Mapbox; stands for any keyed provider). "For the map libre option could we look
into how offline works? And what not? Also there is no way to make ask work here?" and "We should scope out the mapbox
sdk more maybe could mapbox sdk display the protomaps tiles?" and "Could we look into what a rewrite would do negative
for us etc. also look for other cheap satellite options"; "Opt out is okay if we decide to do this unless it is full
mapbox. But we need more market research". After that: Esri key = "Stay keyless for now"; engine = "Stay on MapLibre
(Recommended)"; offline imagery = "Nothing now"; tile cache = "Keep cache, reword the page" and "Only the cache
rewording" (T1148).
Nothing was built for 0.11. The keyless Esri risk is the owner's informed choice; the fix when wanted is small (an ArcGIS
Location Platform account and key; a usage alert and a kill switch to the drawn map with a shown reason). Offline imagery
reopens when a provider's terms allow it through MapLibre (candidates to ask in writing: Stadia s8.4, the Province for
corridor rights, Esri on the device cache). Earlier research: `docs/research/satellite/README.md`.
Left, beyond T1155's own Work: our own corridor imagery (Sentinel-2 + a LidarBC hillshade as PMTiles), the letter to
GeoBC for orthophoto redistribution on river corridors, the keyless Esri question; each becomes a ticket when he asks.
Acceptance (original): the owner has the comparison and has picked; a build ticket follows his pick. Owner: yes (the pick).

Owner lines of T1108 (answered, verbatim):
- [x] 2026-11-25 — Pick after the research page compares the Mapbox mobile SDK (free offline corridors, free until 25k users) with the alternatives; mobile would also switch to Mapbox online satellite and drop Esri (the web keeps Esri unless you say otherwise) → "Stay on MapLibre (Recommended)"; offline imagery "Nothing now" (2026-11-25 afternoon); replaced that evening by the two-step plan: T1154 then T1155, his go / no-go is T1155's line (2026-11-25). The scoping above (planning chat dialogs, same day) already records: web "Web keeps Esri (Recommended)"; engine "Stay on MapLibre (Recommended)"; Esri key "Stay keyless for now"; offline imagery "Nothing now"; this line stays open until you confirm the Mapbox switch is off for now.
- [x] 2026-11-25 — Spend if a keyed provider is used → "$0 overage + kill switch (Recommended)"; tile cache → "Keep cache, reword the page" and "Only the cache rewording" (T1148) (2026-11-25).
The open line (a)-(c) moved to T1155's `## Owner` block (from T1108).

## Moved from this page: the letter to Mapbox
### Letter to Mapbox (Work 4; the owner sends it to support)
> Hello. I build Can I Fish This?, a free, open-source fishing regulations app for British Columbia (Android and
> iOS). I am testing the Maps SDK (v11, through @rnmapbox/maps) on test builds and would like to confirm three things
> before deciding:
> 1. Offline tile regions downloaded with TileStore in Maps SDK v11 are billed only through monthly active users, with
>    no per-tile or per-download charge, including Mapbox Satellite.
> 2. The app's source code is public. The token is passed in at build time and is not in the repository. Is anything
>    else needed for an open-source app to meet the "no redistribution" terms, given that users only see tiles inside
>    the SDK and the offline cache stays inside the app?
> 3. Is a free public-interest app like this eligible for the Mapbox Community (nonprofit) program, and when is the
>    next review?
> Thank you.

## T79's imagery corridor half (2026-12-04, T1412)

T79 ("Coming-soon layers: imagery corridor P0 and pools validation", parked by the owner 2026-10-28) was re-checked on
2026-12-04: its imagery-corridor half is what this trial tests (owner 2026-12-04: "Split: due piece in (Recommended)").
The pools study stays in T79.
