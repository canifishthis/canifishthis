# Back, everywhere (the one back)

Cited from code and tests as "app/BACK.md". Android's back works everywhere a user expects it to. One rule:
**the innermost thing closes first** — sheet/menu/dialog > overlay or in-screen step > the water's view before, once (T2168) > water
> tab > the app. Every input is the same back: the ‹ links, Android's system back (button and edge gesture),
the browser's back button and a phone browser's swipe-back, and the iOS edge swipe.

**One view is remembered** (T2168, owner 2026-12-31: "I would expect the android back button to have one memory position on a card for
example open a rules for a waterbody then click map then hit back it should go back to rules. Only need one memory so we aren't far from the
map"): on a water, back first returns to the view (Rules, Conditions, Facts, Map) in front just before, on the part now picked, and spends that
memory; the next back leaves the water. Only the water in front holds one (`WaterFrame.last`): opening another water on top drops it, so back is
never more than one press further from the map than it was. The phone's back, the browser's and the edge swipe do this; the ‹, the × and Escape
leave the water at once.

**The water header's ‹ is one tap** (T2101, owner 2026-12-28): it says "Back" and leaves the water also while the list of parts is
open on its map (`useBack` `leave` goes past the layer that says so). Anything else open there (a stretch being chosen to save, a mark, a menu) it closes
first. The phone's own back, the browser's and the edge swipe close the list first too.

**One mechanism.** `@app/ui` `useBack` (gestures.ts) is the one back: it closes the top **back layer**, else pops
the route (`route.ts` `reduce(r, {type: "back"})`), else returns `false`. The platform glue is attached once, by the
app shell (`apps/mobile/src/App.tsx` → `<Shell systemBack>`): `systemBack.native.ts` is Android's `BackHandler`
(`hardwareBackPress` → back; `false` hands the press to Android, which leaves the app), `systemBack.web.ts` keeps
one browser history entry per back step (`historySync`), so the browser's back pops exactly one step and the ‹
leaves no stranded entry. iOS has no system back: `<EdgeBack>` (`useEdgeBack`) is the left-edge swipe.
A `<Sheet>`'s Modal `onRequestClose` (Android delivers back there while a Modal is up) is that same back.
`tools/back-layers.test.ts` holds this: `BackHandler`, the History API and `onRequestClose` are named nowhere else.

| Surface | One back does | Where | Pinned by |
|---|---|---|---|
| Map tab, nothing open | **not handled** — Android leaves the app; the browser leaves the page | route depth 0 | back.test "Map tab's root" |
| Conditions / Spots / More tab root | goes to the **Map tab** (the start tab — Android's fixed start destination, as Google's own apps do); the next back leaves. **iOS:** the edge swipe does not take this step (tabs are not history on iOS; `edgeBackDepth`) | route.ts, gestures.ts | route.test, back.test, gestures.test "edgeBackDepth" |
| Search open over a map (T48) | closes search (keyboard down, camera restored); the next back is the tab rule | route `search` | back.test "search", Search.shell |
| Search: a town's "Water near …" list | back to all results (its "← All results") | SearchSheet `useBackLayer` | back.test "search" |
| A water opened from a search result | the map it was searched over, search closed and its text gone, the camera framed on the water (× the same) | route `fromSearch`: `from` drops `search`; Shell `arrive` fit | route.test, Search.shell, back.test |
| A water opened by a map tap beside the search sheet | back to search, query and selection kept (‹ says "Search") | route `from` keeps `search` | route.test, Search.shell |
| A More page (Glossary, Data sources, …) | closes the page to the More tab; a glossary term first; (T2120) a page opened off About or Help goes back to that page, where it was scrolled (the desktop card's ✕ closes both) | MenuPage `useBackLayer`, menu.ts `under` | back.test "More page", Menu.test |
| Water screen, as opened (no other view seen) | leaves the water for the map it was tapped on | route | back.test "water screen" |
| Water screen, after a change of view (a tab, a swipe, "Show rules for this part") (T2168) | the view before, once; then leaves the water (‹, × and Escape: at once) | route `last` | route.test, back.test "(T2168)" |
| A water flowed into (stack > 1); a gauge page (T1194, `?gauge=`) | back to the water it came from, at its part; from a gauge page, to the Conditions map whole (a water opened off the page: back to the page) | route | back.test "flowed into"; back-layers.test "(T1194)" |
| Moves inside one water (a part step, ▲ / ▼, a split lake's other area) | none of them is a back step: they REPLACE the frame (a change of view holds the one before, the row above); a water already held (A → B → A) is gone back to, not stacked | route (`enter`) | back-layers "back steps out one layer", back.test "N moves", "the same walks" |
| ▲ / ▼ across a name change into the water this one continues as / from (`water_continue`: Vedder ↔ Chilliwack) | ONE system: the cross REPLACES the water on screen, so back (after the view held, if any) leaves the system for where it was opened from; "Flows into" from a tributary stays a layer | route `cross` (`crossAction`) | back-layers "cross", "system"; back.test "one system" (Android + browser); WaterMode "across waters" |
| The water header's × (every water view) | leaves EVERY water at once, for where the first was opened from | route `close` | back.test "tributary chain", "the same walks" |
| Water map: the list of parts open (T2168, owner 2026-12-31) | opened by the reader (its toggle, "Other parts have different rules"): closes it. Open since the water was opened (a search result, a plain link), a pick from it later too: **not a layer**, back goes on as above; Escape the same | WaterMapView `PartsList`, `MoreAbout`; `WaterMapState.given` | back.test "a list of parts" |
| Water map: a boundary mark open | closes the mark (the map stays) | WaterMapView `MarkPop` `useBackLayer` | WaterMapView.test |
| Water map: the fork chooser | closes it, no way taken | WaterMapView `Chooser` `useBackLayer` | WaterMapView.test |
| Pick on the map (pick mode's banner) | leaves pick mode, nothing made (= its Cancel; Escape on the web); the next back is the tab rule | SpotPickBanner `useBackLayer` | MapRail.shell "pick mode is a back layer" |
| Layers sheet (and every `<Sheet>`); a map's open key (T1211, every map) or the Facts map's fish list (T2197) | closes the sheet; closes the key (so does a tap on the map: a class shown alone stays, named on the chip) | Sheet / MapKey `useBackLayer` | back.test "Layers", gestures.render, T1211.map-key |
| A lake's Facts map: the Depth charts menu open (T1910) | shuts the menu, a chart that is on stays on the map; the next back leaves the water | DepthChartMenu `useBackLayer` | DepthChartMenu.test |
| A water's Facts: a subject's page open (runs, stocked fish, insect hatches; T2197) | shuts it, back on the facts where they were; the next back leaves the water | FactsPage `TopicPage` `useBackLayer` | T1297.info-tab "(T2172)", InfoCard.test |
| A water's Facts: the small map made big (T2197) | makes it small again; the next back leaves the water | BigMap `useBackLayer` | StreamPinnedMap.test |
| Regulations page: "Which day?" (the date pill's DaySheet) | closes the sheet, the day kept; the next back leaves the water | DaySheet → `<Sheet>` | back.test "day sheet" |
| A spot (viewed) | back to the tab it was opened over (the Spots tab, or a map) | route | back.test "a spot", MapRail.shell |
| A water opened by a spot's Rules button (T2098) | back to the spot's page, from over a water too; the ‹ names the spot | route `fromSpot` | route.test "(T2098)" |
| "Add a visit" on a spot opened over a water (T2098) | back to the spot's page; the water is left | route `addSpot` | route.test "(T2098)" |
| A spot being edited, nothing changed | ends the edit, stays on the spot (= Cancel) | SpotScreen `useBackLayer` | back.test |
| A spot being edited, with changes | **asks** ("You have unsaved changes"); back again answers "Keep editing" — never drops an edit unasked. A tab, or (T1709) an alert or link tapped then, asks the same first | SpotScreen | back.test |
| "Delete this spot?" | answers "Keep it" — nothing deleted | SpotScreen | back.test |
| Adding a spot: details → hour → point → water | one step back each (= that step's ‹ Back) | SpotCapture `useBackLayer` | back.test "adding a spot" |
| Adding a spot, first step, nothing put in | leaves the capture | route `adding` | back.test |
| Adding a spot, first step, a name/notes/photos put in | **asks** ("Discard this spot?", `DRAFT_WORDS`); back again = "Keep adding"; Discard leaves at once (T2097); a visit is asked "Discard this visit?" | `useAddSpot` | back.test "notes typed", "(T2097)" |
| A zoomed or panned map; a zoomed chart | **nothing is reset** — back is navigation, not undo (Android: Maps and Photos do not un-zoom on back); the map's ⤢ and the chart's own reset do that | — | (decision) |
| Folds, expanders, the regs page's section tabs / pin bar | not back layers (they are the page's state, not something opened over it); back goes on as above | — | (decision) |
| Keyboard up | the OS closes it first (Android's own) | — | — |

**How a new surface registers back** (the map-rail and menu lanes, and anyone after):

1. A bottom sheet: draw it in `<Sheet open onClose title palette>` (`@app/ui-native` Sheet.tsx). Done — the
   sheet registers itself, Android's Modal back and the browser's back both close it, and it holds one history entry.
2. Anything else that opens over the screen or steps inside it (a menu, a card, a confirm, a viewer, a step):
   call `useBackLayer(open, closeOneStep)` from `@app/ui` in the component that draws it. `closeOneStep` is what one
   back does — usually close; for a guarded surface, *ask* (set a confirm) and leave it open: a layer still open after
   its back is registered again on top, so the next back reaches it again (gestures.render "takes one step").
3. Draw it inside the Shell (everything the Shell returns is under `BackLayerContext`). A surface outside it has
   no one back and falls back to its own close.
4. Do not add a `BackHandler`, `popstate` or `onRequestClose` of your own: the scan fails, and two listeners are a
   double back.
5. Add a row to this table and a case to `apps/mobile/src/back.test.tsx` (mount the Shell, open it, `hardwareBack()`).

`tools/back-layers.test.ts` checks each component (not each file) that draws a Modal or a `role="dialog"`, takes a
close or back prop, has a surface-like name (`...Sheet`, `...Menu`, `...Page`, ...) or keeps inline open state: it must
call `useBackLayer(` or draw a `<Sheet>`, and open state must reach one. A component whose back another layer already
takes goes in the test's `COVERED` map (`path#Component: why`; a stale entry fails). The test also lists every surface
it finds by name: a new one is added there, on purpose.
