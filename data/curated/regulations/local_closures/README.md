# `local_closures/`: waters a local authority closes to fishing (T981)

| file | kind | written by | read by |
|---|---|---|---|
| `region-<n>.json` | authored, ACCEPTED rows only (the owner accepts each row) | `pipeline.regs.local_closures.write_region` (through `curated_write`) | the reach run and the bundle, as a second entry source beside `synopsis/` (`parsing.io.entry_sources`); checked by `python -m pipeline.regs.local_closures --check` |

These are waters a city, park board or other local authority closes to fishing. The synopsis does not list them. Each
entry is the whole closure of one water, or (T1720) of every water inside one area:
- id `r<n>:<slug>_local@<mu>`;
- one water: `matched`, one item. An area: no `matched` and no entry `extents`; its rule is `within` one `area_id` the
  atlas draws, and `outside_items` leaves out a water the area's edge only clips;
- one rule, "No Fishing", from a superior authority, so nothing in the book reopens it;
- `authority`: who closed it and where it says so (body, instrument, section, url, quote) and the
  kind of `place` (`city_park`, `water_supply`, `wildlife_area`, `nature_sanctuary`, `shore_place`, `federal_law`), in place of a book row's pages.

(T1722) An area where the authority allows fishing with conditions holds its own rules in place of the closure: where an angler
may stand, the hours, a sentence as printed. Each quotes its words. They add to the book's rules and open nothing it closes.

(T1723) A wharf, a dock or the swimming beaches of a water that stays open: `shore_place`, every rule `standing`, its place in our
short words (`extent_text`, "from Hall Street Pier"), its dates in `when`. It closes no water, so it may stand beside a book row, and is
one line under "Where you can't fish".

(T1947) One duty of the federal law the book leaves out for Region 1: `z1:steelhead_stop_law`, place `federal_law`. After the day's
steelhead, stop fishing that river. It closes no water and holds on every stream of the region.

The app says who closed the water and links that page.

A one-water closure is refused on a water that already has a synopsis row (`local_closures.check_against_book`). Those
waters are owner calls. An area's closure is not: it closes only the length inside the area, above the book's row, as a
park's closure does. Rows not yet accepted stay in the ticket (T981) and in
`data/generated/review/t981_local_closures_proposals.json`.
