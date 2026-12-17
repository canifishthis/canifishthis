# Regs audit, Region 6 (Skeena), part A: Aldrich Lake to Kitimat River

Read-only audit (owner brief, 2026-12-17). Source: `data/source/bc_copyright/fishing_synopsis.pdf`, read directly:
PDF pages 55-60 = printed pages 49-54. Regional rules: printed p.49. Part B: `region-6-b.md`.

**App side: the staging release.** Data release `r-b533cb47afd5` from
`https://data-staging.canifishthis.ca/release/manifest.json`: its `water`, every `regs-<region>` and `regs-sid` file,
put back together with `pipeline.deliver.store.release.province_store` (store digest checked). "App says" is that
store's rule words (`export.rules[].label`), where each rule is drawn (the parts and runs whose rule set holds it),
what a ✱ row gives its tributaries (`rulesets[].trib`) and the licence rows. A "not yet mapped" note means the app
tells the angler in words but does not draw the place: counted ✗ for "where". Not checked: the screen pixels.

Legend: ✱ = includes tributaries (read from the page image), CW = Classified Waters, ⛟ = stocked lake.

## Result (2026-12-17)

123 waters checked, every row of printed pages 50-54. **19 ✗**, 104 ✓. No ✗ in a date, a gear rule or a licence
class; the ✗ are where a rule is drawn, plus one missing water and one wrong limit.

- **Missing (1):** Squirrel Lake (#101): its 3 rules bind nowhere ("no scoped item is in the registry"), so the
  app shows the regional trout 5 and no bait ban or barbless rule there.
- **Wrong limit (1):** Little Rancheria River (#91): whitefish 15 instead of 5, no 1-over-35 cm grayling cap.
- **Wrong place (5):** Cranberry canyon end is an estimate (#20); "Diana" Creek drawn on all of Kloiya River (#25);
  Hays Creek ends at the culvert, not the signs below it (#37); the Nass Aug 8-Sept 15 closure ends at the Meziadin
  confluence, not the signs below it (#80); Prudhomme Lake has no cut at the Hwy 16 bridge (#90).
- **Said in words, not drawn (8):** Babine Lake Pinkut 400 m (#3), Buckinghorse (#10) and Klahowya (#54) outlet
  100 m, François Lake map 1 outlet area (#31), Helene Lake line (#38), Kitimat west half (#50), Silverthorne outlet
  50 m (#97), Takysie Lake line (#110).
- **Unsure, so ✗ (4):** Lakelse River mouth (#67), Skeena "Section 4" upper end (#100), Sustut Lakes plural (#105),
  West Road tributaries (#122).

The worst three (changed after the second review on PR #1050): (1) the François Lake outlet closure (Nov 15-May 31,
rainbow release) is not drawn, so in winter the map shows it open with "keep 5"; (2) Little Rancheria River's
whitefish limit is 15, the book says 5, and it has no 1-over-35 cm grayling cap (open ticket T1279); (3) the Nass
Aug 8-Sept 15 closure stops at the Meziadin confluence, not at the signs below it.

Already known, not new: Squirrel Lake is BOOK-ERRORS-FOR-THE-PROVINCE item 22 (no such water in its unit, built
"bound nowhere"); Little Rancheria is T1279. Weak (the second review): Lakelse mouth (#67, at most the last ~300 m)
and Skeena Section 4 (#100: the app follows the book's words, which print no upper end).

## Regional rules (printed p.49) to check on every water

- Bait ban: Skeena and Nass rivers incl. tributaries, all year. Single barbless hook: all streams, all year.
- No fishing for steelhead in all rivers and streams May 15-June 15 (mainstem Skeena, Nass, Iskut, Stikine, Taku exempt
  if not closed by the winter/spring closure).
- No fishing in any stream of the Skeena watershed upstream of Cedarvale or the Nass upstream of Kitsault Bridge,
  Jan 1-June 15 (Nass mainstem exempt; Skeena mainstem upstream of Cedarvale closed Jan 1-May 31 only).
- No fishing in streams of the Iskut watershed upstream of Forest Kerr Canyon, and the Fraser watershed in Region 6,
  Apr 1-June 30.
- Set lining in lakes only: 1 line, 1 hook, gap ≥3 cm, marked; release every game fish but burbot.
- Quotas: grayling 3, burbot 5, inconnu 1, kokanee 10 (none from streams), pike 5, whitefish 15, white sturgeon closed.
  Trout/char 5: only 1 over 50 cm; 3 Dolly Varden/bull trout/lake trout combined; 1 trout from streams July 1-Oct 31.
  Release: Dolly Varden/bull trout from streams all year; trout under 30 cm from streams; trout from streams Nov 1-June 30;
  lake trout from Fraser and Skeena watersheds Sept 15-Nov 30; wild steelhead. Possession = 2 daily quotas.

App side of the regional rules: every quota, release, size, closure and gear line above is in the app's Region 6
table (`z6:` rules), the lake trout release bound to the Fraser and Skeena basins only. ✓

## Waters (synopsis order)

| # | water (MU) | synopsis says (printed page) | app says | verdict |
|---|---|---|---|---|
| 1 | Aldrich Lake (6-9) | rainbow over 50 cm release (p.50) | rainbow trout must be 50 cm or less (release over 50), whole lake | ✓ |
| 2 | Atlin Lake (6-25, 6-27) | lake trout 3 (none over 60, or only 1 over 60); grayling 3 (1 over 35); pike 5 (1 over 70); whitefish 5; one daily quota whichever side of border (p.50) | lake trout 3, only 1 over 60; grayling 3, 1 over 35; pike 5, 1 over 70; whitefish 5; one-quota note | ✓ |
| 3 | Babine Lake (6-6) | No fishing east of Gullwing Creek-south shore line; no fishing 400 m round Pinkut Creek mouth Aug 15-Sept 15; "Rainbow Alley" is Babine River (p.50) | east of Gullwing line: no fishing on its own drawn part ✓; Pinkut Creek 400 m, Aug 15-Sept 15: a "not yet mapped" note only, the circle is not drawn | ✗ where: Pinkut 400 m not drawn |
| 4 | Babine River ✱ CW (6-8) | NR aliens unguided no Sat/Sun weir-to-Nilkitkwa R. Sept 1-Oct 31; no fishing 100 m up/80 m down of adult fence; Rainbow Alley open all year; fly only (a) Fort Babine Bridge to fence incl. Nilkitkwa Lake, open times, (b) fence to Nichyeskwa Cr June 16-Sept 30; bait ban; no boats fence to Skeena; Class I Sept 1-Oct 31, stamp weir to Skeena (p.50) | NR aliens Sat/Sun weir to Nilkitkwa R. Sept 1-Oct 31; no fishing 100 m up/80 m down of fence; Rainbow Alley open all year; fly only (a) and (b) on the right runs; bait ban; no boats fence to Skeena; Class I + stamp Sept 1-Oct 31 weir to mouth; ✱ to tributaries | ✓ |
| 5 | Basalt Lake (6-1) | no ice fishing; trout release; bait ban, single barbless (p.50) | no ice fishing; trout/char release; bait ban; single barbless | ✓ |
| 6 | Bear River ✱ (Sustut wshed, 6-18) | No fishing (p.50) | no fishing, river and 5 named tributaries (✱) | ✓ |
| 7 | Bell-Irving River (6-17) | bait ban (p.50) | bait ban | ✓ |
| 8 | Bennett Lake (6-28) | lake trout 2 (1 over 90, none 60-90); grayling 4 (1 over 44, none 36-44); pike 4 (1 over 100, none 70-100), all daily and possession; whitefish 5; BC/Yukon licence, one quota (p.50) | lake trout 2 (1 over 90, none 60-90), grayling 4 (1 over 44, none 36-44), pike 4 (1 over 100, none 70-100), daily and possession; whitefish 5; Yukon licence accepted; one-quota note | ✓ |
| 9 | Bish Creek ✱ (6-11) | trout release; bait ban (p.50) | trout/char release; bait ban; ✱ (Renegade Creek) | ✓ |
| 10 | Buckinghorse Lake (6-20) | no fishing 100 m of outlet May 15-July 31; trout/char 2 daily and possession, none over 50; bait ban, single hook (p.50) | trout/char 2 daily and possession, none over 50; bait ban; single hook ✓; 100 m of outlet May 15-July 31: "not yet mapped" note only | ✗ where: outlet 100 m not drawn |
| 11 | Buckley Creek (6-21) | no fishing Nov 1-Apr 30; rainbow 1 (none over 50); bait ban (p.50) | no fishing Nov 1-Apr 30; rainbow 1, none over 50; bait ban | ✓ |
| 12 | Buckley Lake (6-21) | no fishing Nov 1-Apr 30; rainbow 2 (none over 50); bait ban, single barbless (p.50) | no fishing Nov 1-Apr 30; rainbow 2, none over 50; bait ban; single barbless | ✓ |
| 13 | Bulkley River ✱ CW (6-9) | NR aliens unguided no Sat/Sun Sept 1-Oct 31; no fishing upstream of Morice confluence; bait ban; no boats Morice R. to CNR Bridge at Barrett Aug 15-Dec 31, and Moricetown Canyon +100 m down all year; Class II + stamp Sept 1-Oct 31 (p.50) | NR aliens Sat/Sun Sept 1-Oct 31; no fishing above Morice confluence (and its tributaries); bait ban; no boats Morice to Barrett Aug 15-Dec 31 and Moricetown Canyon +100 m; Class II + stamp Sept 1-Oct 31; ✱ | ✓ |
| 14 | Casey Lake (6-4) | bait ban, single barbless; 7.5 kW motor limit (p.50) | bait ban; single barbless; 7.5 kW | ✓ |
| 15 | Cheslatta Lake (6-4) | lake trout release Sept 15-Oct 31; lake trout 3 daily and possession (1 over 50) Nov 1-Sept 14 (p.50) | lake trout release Sept 15-Oct 31; lake trout 3 daily and possession, 1 over 50, Nov 1-Sept 14 | ✓ |
| 16 | Cheslatta River below falls (6-4) | trout release; bait ban (p.50) | trout/char release, bait ban, downstream of the falls | ✓ |
| 17 | Chilkoot Trail NHP waters (6-28) | No fishing (Parks Canada) (p.50) | no fishing on 7 waters inside the Chilkoot Trail NHS | ✓ |
| 18 | Chipmunk Lake (6-1) | trout 2; bait ban, single barbless (p.50) | trout/char 2; bait ban; single barbless | ✓ |
| 19 | Copper River (6-9) | see Zymoetz River (p.50) | no rules of its own (pointer row) | ✓ |
| 20 | Cranberry River (6-15) | no fishing between signs above and below Cranberry Canyon; Cranberry-Kiteen junction to Nass is Cranberry; bait ban (p.50) | no fishing between "falls (top of canyon)" and "canyon bottom, estimated" (0.5 km); bait ban | ✗ where: the downstream sign is an estimate, not the signs |
| 21 | Dala River ✱ (6-3) | no fishing June 15-Aug 1; bait ban June 1-14 and Aug 2-Oct 15 (p.50) | no fishing June 15-Aug 1; bait ban June 1-14 and Aug 2-Oct 15; ✱ (Dahlaks Creek) | ✓ |
| 22 | Damdochax Creek CW (6-17) | bait ban; Class II✱ + stamp✱ Sept 1-Oct 31 (✱ printed on the class text) (p.50) | bait ban; Class II + stamp Sept 1-Oct 31, with tributaries (the ✱ on the class text) | ✓ |
| 23 | Deep Creek (6-15) | No fishing (p.50) | no fishing | ✓ |
| 24 | Dennis Lake (6-9) | rainbow over 50 cm release (p.50) | rainbow must be 50 cm or less | ✓ |
| 25 | "Diana" Creek (6-14) | no fishing Aug 1-Oct 31; bait ban; unnamed stream Diana-Prudhomme lakes (p.50) | no fishing Aug 1-Oct 31; bait ban, both drawn on ALL of Kloiya River (source to mouth) | ✗ where: book names only the stream between Diana and Prudhomme lakes |
| 26 | Doris Lake (6-8) | lake trout release (p.50) | lake trout release | ✓ |
| 27 | Dunalter (Irrigation) Lake ⛟ (6-9) | electric motor only, max 7.5 kW (p.50) | electric motor only, max 7.5 kW | ✓ |
| 28 | "East Gribbell" Creek (6-3) | No fishing; unnamed stream on Gribbell Island (p.51) | no fishing | ✓ |
| 29 | Ecstall River ✱ CW (6-11) | bait ban; Class II all year, stamp only if fishing for steelhead (p.51) | bait ban, ✱ (11 tributaries); Class II all year, stamp only for steelhead | ✓ |
| 30 | Endako River (6-4) | no fishing Nov 15-June 30 (p.51) | no fishing Nov 15-June 30 | ✓ |
| 31 | François Lake (6-4) | outlet area (map 1): no fishing Nov 15-May 31; char 2 (1 over 50); rainbow release; bait ban; single barbless; no set lining (p.51) | every rule (no fishing Nov 15-May 31, char 2 / 1 over 50, rainbow release, bait ban, single barbless, no set lining) is a "not yet mapped" note: the map 1 outlet area is not drawn | ✗ where: map 1 outlet area not drawn |
| 32 | Fulton River ✱ (6-8) | open June 16-Apr 30; bait ban; angling allowed opposite the spawning channels as signed (p.51) | no fishing May 1-June 15, the winter closure lifted June 16-Apr 30 (so open June 16-Apr 30); bait ban; "opposite the spawning channels, as signed" note on the channel run; ✱ (30 named tributaries) | ✓ |
| 33 | Gatcho Lake (6-1) | trout 2; bait ban, single barbless (p.51) | trout/char 2; bait ban; single barbless | ✓ |
| 34 | Gitnadoix River ✱ CW (6-10) | bait ban; Class I all year; stamp Apr 1-May 31 (p.51) | bait ban, ✱; Class I all year, stamp Apr 1-May 31 | ✓ |
| 35 | Glacier (Redslide) Creek (6-9) | no fishing Aug 1-Sept 30; bait ban (p.51) | no fishing Aug 1-Sept 30; bait ban | ✓ |
| 36 | Gosnell Creek ✱ (6-9) | no fishing Aug 1-Sept 30; bait ban (p.51) | no fishing Aug 1-Sept 30; bait ban; ✱ (Shea Creek) | ✓ |
| 37 | Hays Creek ✱ (6-14) | no fishing upstream of signs below lower culvert near cannery; includes "Oldfield" Creek (p.51) | no fishing from the source down to "lower culvert near cannery"; ✱ takes in Oldfield Creek | ✗ where: book ends at signs DOWNSTREAM of the culvert; app ends at the culvert |
| 38 | Helene Lake (6-6) | no fishing NW of line across outlet bay Apr 1-June 30 (p.51) | no fishing Apr 1-June 30 NW of the outlet-bay line: a "not yet mapped" note only | ✗ where: line not drawn |
| 39 | Hevenor ("McQueen") Creek ✱ (6-30) | bait ban; open all year; trout 1 (no minimum size) (p.51) | bait ban; winter closure lifted (open all year); trout/char 1, the 30 cm minimum lifted; ✱ (unnamed tributaries) | ✓ |
| 40 | Hill-Tout Lake (6-9) | No fishing (p.51) | no fishing | ✓ |
| 41 | Insect Creek ✱ (6-15) | no fishing Jan 1-June 15; bait ban (p.51) | no fishing Jan 1-June 15; bait ban; ✱ (unnamed tributaries) | ✓ |
| 42 | Ishkheenickh River (6-14) | see Ksi Hlginx River (p.51) | no rules of its own (pointer row) | ✓ |
| 43 | Iskut River (6-21) | no fishing below Forest Kerr Canyon✱ Apr 1-30 (✱ printed after "Canyon"); no powered boats Natadesleen-Kinaskan lakes (p.51) | no fishing Apr 1-30 below Forest Kerr Canyon, with its tributaries (the book prints ✱ after "Canyon"); no powered boats Natadesleen-Kinaskan | ✓ |
| 44 | Johanson Lake (6-18) | No fishing (p.51) | no fishing | ✓ |
| 45 | Kathlyn Lake (6-9) | no powered boats (p.51) | no powered boats | ✓ |
| 46 | Khutzeymateen River ✱ (6-14) | No fishing (p.51) | no fishing, ✱ (Carm Creek, Kateen River, unnamed) | ✓ |
| 47 | Kildala River ✱ (6-3) | bait ban June 1-Oct 15 (p.51) | bait ban June 1-Oct 15, ✱ | ✓ |
| 48 | Kispiox River ✱ CW (6-30) | NR aliens unguided no Sat/Sun Sept 1-Oct 31; bait ban; no angling from boats, no powered boats; Class II + stamp Sept 1-Oct 31 (p.51) | NR aliens Sat/Sun Sept 1-Oct 31; bait ban; no angling from boats; no powered boats; Class II + stamp Sept 1-Oct 31; all ✱ (19 named tributaries) | ✓ |
| 49 | Kiteen River (6-15) | bait ban (p.51) | bait ban | ✓ |
| 50 | Kitimat River ✱ (6-3) | no fishing W half between signs at hatchery outfall; no fishing in tributaries and above Hwy 37 bridge Mar 16-May 31; bait ban; hatchery rainbow (<50 cm) 5, no min size, all year; hatchery steelhead (>50 cm) 2, annual 10, stop after quota; no powered boats; under review, check in-season (p.51) | west half closed between the hatchery-outfall signs: said in words, the stretch is drawn open; tributaries and above Hwy 37 closed Mar 16-May 31; bait ban; hatchery rainbow 5 (<50, no min, all year); hatchery steelhead 2 (>50), stop after quota; no powered boats; ✱ | ✗ where (words only): the west-half closure is not drawn |
