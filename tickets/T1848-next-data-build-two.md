# T1848 — Three things the next data build draws right: creeks under a reservoir, a lake's own box, a far side channel

Status: IN PROGRESS — built in the cloud on made-up data; the Mac's data build shows whether the real data agrees

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1848 | Three things the next data build draws right | IN PROGRESS | — | the data build on the Mac, on top of T1686 |

Release: this release
Affects: data

Source: the bug hunt (r14-paint-3, r11-land-1, r12-picks-1), confirmed by the owner on the findings page. The branch stands on T1686's.

## What was wrong, and what changes
1. **Closed creeks drawn red across Lake Revelstoke** (23 creeks, 41 km) and Big Horn Reservoir. A line belongs to a lake by the number the Province
   writes on it. In Lake Revelstoke 121 crossings carry the number of a 0.7 ha piece of the old Columbia, and all of them lie in the lake (at least 99.9 %
   of each; read from the Province's public map on 2026-12-23). In Big Horn Reservoir 9 lines carry none. Now such a line that lies in a lake is the
   lake's (`atlas/graph/lake_lines.py`), so the creek ends at the shore.
2. **Kidney, Oyama and other lakes open zoomed in on one end.** The stored box came from the stream's line through the lake: on 1,448 of 7,601 lakes it
   holds under half of the lake. Now it comes from the lake's outline (`topology.keep_named`).
3. **"Lanternman Falls" on a sign 17 km from the falls** (Ash River). A side channel at km 32.8 was filed with the river's first 5.6 km, which has the same
   rules. Now a channel over 5 km from every stretch of its rules, with another part between, is a part of its own (`topology.stretches`).

## What the Mac must look at
- The build prints "(T1848) N line(s) drawn through M lake(s) carried another key". Expect Revelstoke Lake with 121 or a few more, Big Horn Reservoir with 9,
  and only a few other lakes. Many other lakes, or a big river's name: stop and tell the cloud.
- The binding diff: only the mouths of creeks that enter those lakes move, and they take the lake's rules inside it. No water gains or loses a rule row.
- `water_exit` and `part_mark` before and after: lakes now meet their rivers at the shore. A lake whose way out changed is read by a person.
- New parts: only the Ash, the Salmon River (Vancouver Island) and the Fraser. The Ash's channel has no falls sign.
- On the phone or the web: Kidney Lake and Oyama Lake, Facts: the whole lake is in the picture. Lake Revelstoke on May 20: no red line in the lake.

- BEFORE the build, on the bundle there is now: `SELECT a.ord, a.down_ord FROM water_exit a JOIN water_exit b ON b.ord = a.down_ord AND b.down_ord = a.ord`.
  The build now stops, late, on any two waters that flow into each other. Expect none but Meadow Creek and its Diversion, which T1686 mends.
  Another pair: tell the cloud before the build.
- Creeks that end at the shore of Lake Revelstoke start above the old 1 m, so Facts leave out their drainage, as for every creek that ends in a lake.
- A new side channel part can stop the answers step for want of a reviewed name (`answers/display/builders.py`): try the Ash, the Salmon and the Fraser first.

## Second review (2026-12-23, an independent agent)
No change that surely gives wrong rules. Mended after it: three stocked lakes kept their marks ("RICHARD;LAKE #898"); a river's own wide water is
measured along its line again; an outline that crosses itself no longer stops the build, and the check asks lake by lake (it was slow line by line);
a lake's way out is the stretch that begins there; a creek that joins a river and its named slough keeps both (`prune._two_names`); the two split tools
draw as the build does. Not provable here: the counts above, the build's time.

## Not here
- The Kitsumkalum River's 235 m in Redsand Lake: both are open on every day tried.
- r11-land-3 (a river's public dock) waits until the fishing spots that are tagged as docks are taken out.

## Owner
- [x] 2026-12-23 — Are closed creeks drawn red across an open lake a bug? (r14-paint-3) yes
- [x] 2026-12-23 — Is it a bug that some lakes open zoomed in on one end? (r11-land-1) yes
- [x] 2026-12-23 — Is the wrong sign on the Ash River a bug? (r12-picks-1) yes
