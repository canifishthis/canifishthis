# Q6 (Q2 answer, round 2): "i dont like purple text"

Pictures: /private/tmp/claude-502/s/357184303916/scratchpad/proposals/p2/no-purple-q.png (Today, A, B, C on a water's Map tab, a water's Rules page and More; web, light, 390 wide) and /private/tmp/claude-502/s/357184303916/scratchpad/proposals/p2/no-purple-dark-q.png (Today and A in dark).

Purple FILLS stay in all options (the "Show regulations" button, the selected chip, the tab line, icons). Only words that are purple today change.

Options (colours come from the palette tokens; nothing new):

- **A: Ink, underlined (Recommended)** - The words that are purple become the normal text colour (`color.ui.ink`, near black in light, near white in dark) with an underline. The underline says "you can tap this", as links do everywhere. Strongest contrast, no new colour, same on both themes.
- **B: Teal, underlined** - The words become the app's teal (`color.ui.live`) with an underline. Easy to see as a link, but teal is also the colour of live gauge data, so it would carry two meanings.
- **C: Bold ink, no underline** - The words become bold ink with no underline. Quietest. A link no longer looks different from a heading, so only the chevron (">") and the place tell you it can be tapped; "Report a problem with this water" has no chevron.

Why A: it is the usual way to show a link, it reads best for poor eyes (owner rule, 2026-11-30), and it adds no colour.

Every place the change reaches: every `Text` whose colour is `palette.accent` (the one app `Text`, `app/packages/ui-native/src/Text.tsx`, swaps it, on the web and the phone). Counted by grep for `color: palette.accent`: 102 uses in 47 files, in `app/packages/ui-native/src/`:
- water page: `water/WaterMapView.tsx` (4: "Flows into ...", the parts toggle, the part tick, More), `ConditionsPanel.tsx`, `GaugeScreen.tsx` (2), `regs/RegsHeader.tsx`
- rules page: `regs/LineText.tsx` (3), `regs/GroupCard.tsx` (3), `regs/RuleBookLink.tsx` (2), `regs/TroutCard.tsx`, `regs/RegionRules.tsx`, `regs/PlainRow.tsx`, `regs/KeepBlocks.tsx`, `regs/SynopsisLoading.tsx`, `regs/PdfViewer.native.tsx`, `regs/DaySheet.web.tsx`, `regs/sheet/WeekBox.tsx`, `regs/sheet/SourcesView.tsx`, `regs/sheet/Fold.tsx`
- More and menus: `menu/InfoPages.tsx` (7), `menu/MoreScreen.tsx` (3), `menu/Licences.tsx` (3), `menu/ReportLink.tsx` (2), `menu/ReportPage.tsx`, `menu/OfflinePage.tsx`, `menu/NotificationsPage.tsx`, `menu/Notices.tsx`, `menu/MenuPage.tsx`, `menu/GlossaryPage.tsx`
- spots and search: `spot/SpotPage.tsx` (2), `spot/ParkingPick.tsx`, `SpotsScreen.tsx` (2), `SpotRow.tsx`, `SpotDropSheet.tsx`, `add/WhereStep.tsx` (2), `add/PickView.tsx`, `add/CoordsView.tsx`, `add/AddSpot.tsx`, `search/SheetRow.tsx` (2)
- shell and map furniture: `Sheet.tsx` (2), `shell/MapKey.tsx` ("Show all" on a key button), `corridors/useCorridorSave.native.tsx`, `DayCalendar.tsx`
- banners and rows: `ReplacedBanner.tsx`, `NetBanner.tsx`, `InSeasonInbox.tsx`, `SourceRow.tsx`, `Faces.tsx`, `Walkthrough.tsx`
Not changed (still purple): icons and chevrons drawn with `palette.accent`, button and chip fills, the active tab's line, the map's own marks and text, and the credits card's links (drawn in the map package).
The dark pictures show the recommended option only. The More page in the dark picture is still light (the web start link does not set the theme there); its dark look is not shown. The word "release" on a Kokanee row is not the accent colour and is not changed.

Built behind `?p2link=a|b|c`.
