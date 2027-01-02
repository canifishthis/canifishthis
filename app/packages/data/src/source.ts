/**
 * THE ONE INTERFACE every platform's source implements (the release reader, the fixture). Every method exists because
 * a screen asks for it, and every one is in the conformance suite, which runs against every implementation.
 * Named for what it reads — waters, gauges, places — and not regulations, which the release loader reads (T62 3.7).
 */
import type { NearbyHit, OtherName, Bbox, ChartSpan, IndexWater, LakeRules, SearchIndexData, WaterFix } from "@app/core";
import type {
  Aged, BasinMember, BundleCounts, BundleInfo, GaugeLink, GaugeWaters, ItemId, LakeInfo, NameHit, NearHit, Panel, Parameter, PanelRoute, PlaceHit, PlaceId, PointerHit, Reading, Release, SectionId, Series, StationId, Water,
} from "./types";
import type { Basin } from "./basinGrid";

/** (T200) a water on the map: what `WaterSource.waterPlaces` answers. `sid`: the section the point is on. */
export interface WaterPlace {
  readonly sections: readonly SectionId[];
  readonly at: { readonly lat: number; readonly lon: number; readonly sid: SectionId } | null;
  /** (T2125) its name, for the mark on the map; absent: it has none */
  readonly name?: string;
}

/** What `WaterSource.sameNames` answers: the waters of one name, their points, and the towns a line may name. */
export interface SameNames {
  readonly waters: readonly IndexWater[]; readonly points: ReadonlyMap<string, readonly [number, number]>; readonly places: readonly PlaceHit[];
}

export interface WaterSource {
  /**
   * (T287) The section numbering every answer is in (the release's `section_handles`), when the source knows it. Two
   * sources with the same numbering answer about the same sections: an applied update re-asks its map facts as a REFRESH
   * (the colours on screen stay until the new ones are in), never as a blank map for a frame.
   */
  readonly handles?: string;
  info(): Promise<BundleInfo>;
  /** How much this bundle holds. Read, never asserted by a screen. */
  counts(): Promise<BundleCounts>;

  // ---- identity -------------------------------------------------------
  itemForSection(id: SectionId): Promise<ItemId | null>;
  /**
   * What water a reach is part of — its id, its name, and what kind of water it is.
   *
   * `itemForSection` above gives the id and leaves the caller to fetch the name. A screen
   * that wants a TITLE for a reach asks this — one indexed read — rather than `water()`,
   * which also lists every section of the item.
   */
  waterFor(id: SectionId): Promise<{ item: ItemId; name: string; kind: string } | null>;

  /** One water by its durable id, with its sections. Null when the bundle has no such item. */
  water(id: ItemId): Promise<Water | null>;

  /** Every section of these waters, as numbers: what `water` says of each, in a read or two for them all. */
  sectionsOfAll(ids: readonly ItemId[]): Promise<ReadonlySet<number>>;
  // ---- search ---------------------------------------------------------
  searchNames(q: string, limit: number): Promise<readonly NameHit[]>;
  searchPlaces(q: string, limit: number): Promise<readonly PlaceHit[]>;
  /**
   * (T247) EVERYTHING SEARCHABLE, ONCE: every water that owns a section (name, kind, size, regions, management units, the
   * town it is "near"), every alias with where it came from, and every town. `@app/core`'s `buildSearchIndex` holds it in
   * memory and answers each keystroke from it (typos, "2-8", "region 2", "near Hope"); the SQL searches above stay for a
   * reader that cannot afford the read, and for the pointer rows. Regions and units are empty where the release states
   * none (a core cut before `item_area`).
   */
  searchIndex(): Promise<SearchIndexData<IndexWater, PlaceHit>>;
  /** What tells one water from the others of its name: `searchIndex` and `itemPoints` for those alone. Null: no other has its name. */
  sameNames(id: ItemId): Promise<SameNames | null>;
  /**
   * (T1425) The point of every search water whose display name another shares (core `item_place`, pipeline
   * `answers/place/facts.py`): item id -> [lon, lat], the app's `pointOfGeoRows` to 6 decimals, for `tellPlacesApart`.
   * Empty: no such water, or a core cut before the table (ADDITIVE in core/1) — never a made-up point.
   */
  itemPoints(): Promise<ReadonlyMap<string, readonly [number, number]>>;
  /**
   * (T2200) The stretches of these lakes and the rules they stand under (regs-sid's answer key, the book's note on a stretch, DFO's salmon in `regions`), for putting
   * lakes of one name in one search result. A lake is absent where the release does not say: it then keeps its own row.
   */
  lakeRules(items: readonly string[], regions: readonly string[]): Promise<ReadonlyMap<string, LakeRules>>;
  /**
   * (T1923) A water's other names as its page says them ("Also called Jones Lake"), the best known first (core `other_name`,
   * pipeline `bundle.other_names`: a reviewed list, never the raw aliases). Empty: it has none, or a core cut before the table.
   */
  otherNames(item: ItemId): Promise<readonly OtherName[]>;
  /**
   * (T200) WHERE THESE WATERS ARE, for the marks of the Facts map: each one's sections (its parts' too, as `waterPoint` reads a
   * split lake), and a point on it (null: this release holds no geometry for it). A water the release lacks is not in the answer.
   */
  waterPlaces(items: readonly string[]): Promise<ReadonlyMap<string, WaterPlace>>;
  /**
   * (T1152) THE WATERS NEAR ONE PART OF A WATER, with the water's regions ("2", "7a"), for the foot of its Rules page: every named water
   * of those regions with a part whose middle is within `NEARBY.km`, in no order (core `nearbyWaters` picks). Null: no such water, or a release with no
   * geometry. Absent on a source that has none.
   */
  nearbyWaters?(item: ItemId, part: number): Promise<{ readonly name: string; readonly whole: string; readonly hits: readonly NearbyHit[]; readonly regions: readonly string[] } | null>;
  /** The group names that only point (`PointerHit`) whose name is, or starts with, `q` — ordered by `rankPointers`. */
  searchPointers(q: string, limit: number): Promise<readonly PointerHit[]>;
  /**
   * Precomputed: named water within 25 km, NEAREST FIRST, each with its size signals. The
   * list a reader sees is re-ordered by `rankNear` (@app/core); the source stays nearest-
   * first so every implementation returns one checkable order.
   */
  watersNear(place: PlaceId): Promise<readonly NearHit[]>;
  /**
   * Where a water is, as far as the bundle can say: points ON it (a gauge on one of its
   * reaches, a stocking site) and the towns within 25 km with their distance to it.
   *
   * The bundle holds no geometry, so this is evidence rather than an outline —
   * `fixOf` in @app/core turns it into a camera box and the map refines that against the
   * tiles. Both lists empty is a real answer: remote water with no station and no town.
   */
  locate(item: ItemId): Promise<WaterFix>;
  /**
   * WHERE A WATER IS, FROM ITS OWN GEOMETRY: the union of its parts' boxes (`part_geo`), in degrees [w, s, e, n] —
   * `boxOfParts` in @app/core. A water split into closure areas (Kootenay, Williston and Shannon lakes own no section
   * of their own) is placed by its areas' parts (`item.part_of`). Null when the source holds no geometry for it (a
   * release that ships no water file); then `locate`'s evidence is all there is (`extentOf`).
   */
  waterBox(item: ItemId): Promise<Bbox | null>;
  /**
   * (T293) A POINT ON THE WATER ITSELF, from the same geometry: of its parts' midpoints (each on the part's own line),
   * the one nearest the middle of its box — where the walkthrough drops a spot's pin. Null without geometry; absent on a
   * source that has none. (T466) `sid`: the section that point is on, where the release says (`part_geo.mid_sid`).
   */
  waterPoint?(item: ItemId): Promise<{ lat: number; lon: number; sid?: SectionId } | null>;
  /**
   * (T555) THE ID A SAVED ITEM ID NAMES IN THIS RELEASE: itself when the release holds it, else the water that absorbed
   * it (`core.item_alias`), else null (gone, with no alias). Every by-id read here follows it already (`water`, `locate`,
   * `waterBox`, `waterPoint`, the regulations); this is for what KEEPS an id (a spot, a gauge alert), so the kept id is
   * rewritten once (`savedIds.ts`). Absent on a source with no aliases (a fixture).
   */
  currentItem?(item: ItemId): Promise<ItemId | null>;

  // ---- conditions -----------------------------------------------------
  gaugeForSection(id: SectionId): Promise<GaugeLink | null>;
  /**
   * The donor panel for each of these sections.
   *
   * A section with no panel is ABSENT from the map rather than present with an empty
   * array: the two mean different things — "nothing qualified here" versus "this section
   * was outside the query" — and a caller that cannot tell them apart will render silence
   * as a loading state or the reverse.
   */
  panelsFor(sections: readonly SectionId[]): Promise<ReadonlyMap<SectionId, Panel>>;
  /**
   * Lakes among these sections that have a station IN them.
   *
   * SEPARATE FROM `panelsFor` BECAUSE A LAKE IS NOT A PANEL. A panel carries a reading from
   * one catchment to another; a lake's stage is set by its outlet and its own storage, so
   * nothing transfers to it and `build_panels` refuses lake nodes outright. A gauged lake
   * is coloured by its own reading and an ungauged one stays grey — there is no middle.
   */
  lakeStationsFor(
    sections: readonly SectionId[],
  ): Promise<ReadonlyMap<SectionId, StationId>>;
  /**
   * WHICH WATER EACH OF THESE STATIONS STANDS ON, and which waters this section is (T168): the facts core's
   * `gaugeSide` splits a panel into the gauges ON THIS WATER and the donors estimating from other waters.
   *
   * `waters` is the section's own water(s) (`item_section`) and every water joined to one across `water_continue`,
   * both ways and transitively — ONE SYSTEM, as `build_panels.own_distances` reads a water's own gauges (the Vedder and
   * the Chilliwack). `gauges` is each station's `gauge.item_id` and `gauge.sid` (null where the release has none:
   * 296 stations stand on no named water). A station the release does not hold is absent.
   */
  gaugeWaters(section: SectionId, stations: readonly StationId[]): Promise<GaugeWaters>;
  /**
   * (T1851) EVERY GAUGE STANDING ON THIS SECTION'S OWN WATER, whether or not it may speak for the section: a stretch past a
   * lake or a dam has no estimate, and its river still has a gauge. By station; empty where the section is on no named water.
   */
  gaugesOnWater(section: SectionId): Promise<readonly { station: StationId; name: string }[]>;
  /**
   * Which station speaks for each catchment, and how far the reading travelled.
   *
   * The whole table, because it is 9,642 rows and the zoomed-out map needs most of them at
   * once — a viewport at z5 is half the province. Precomputed at build time: it needs
   * geometry the client does not ship, and it changes with the gauge network rather than
   * with the weather.
   *
   * `levelsUp` is 0 where a gauge stands in the catchment itself. Only 10% of them do, so
   * the number is not a footnote — it is what stops the field claiming more than it knows.
   */
  basinMembers(): Promise<ReadonlyMap<string, readonly BasinMember[]>>;
  /**
   * (T376) THE WATERSHED GROUP A POINT IS IN — its id (the `basinMembers` / `basinStandings` key, the tiles' `basin_id`)
   * and its name as sourced — from the release's grid (`basinGrid.ts`); null where no group holds the point (the sea,
   * outside B.C.). A water's own place is asked through this (the Conditions map asks `basinIn`, T417). THROWS where the
   * release carries no groups (cut before T376), so a missing answer is said, never read as "in no group". Absent on a
   * source that has none (the fixture): the caller says so too.
   */
  basinAt?(at: { readonly lon: number; readonly lat: number }): Promise<Basin | null>;
  /**
   * (T417) THE WATERSHED GROUP WITH THE LARGEST SHARE OF A BOX — the Conditions map's visible bounds (west, south, east,
   * north) — from the same grid (`BasinGrid.mostIn`); null only when no group holds any of it. Throws as `basinAt` does.
   */
  basinIn?(box: readonly [number, number, number, number]): Promise<Basin | null>;
  /**
   * THE CONDITIONS MAP'S STATIC HALF, for the whole release: every section's standing CLASS (a donor panel at one
   * target area, or a lake's own station) and the basins' stations — what the map reads a section's value through as
   * its tile arrives, so a feed refresh or a horizon change asks one value per class, never one panel read per section
   * (`standing.ts`).
   * Read once per source; the same panels, lakes and basins `panelsFor`, `lakeStationsFor` and `basinMembers` answer.
   */
  standingClasses(): Promise<import("./standing").StandingClasses>;
  /**
   * (T2151) WHICH GAUGES STAND ON EACH SECTION'S OWN WATER, nearest first, for the whole release: what the Conditions map colours a river's
   * temperature through (`temperature.ts`), as `standingClasses` is for its flow. Read once per source, the first time Temp is shown.
   */
  temperatureClasses(): Promise<import("./temperature").TemperatureClasses>;
  /** (T2118) The release's sentence for a water much smaller than its gauge's river (`smallWaterText`), for a spot from a share link. */
  smallWaterSentence?(): Promise<string>;
  /**
   * THE LAKE MODES' VALUES, for the whole release (`lakes`, @app/core `decodeLakeFacts`): per lake section, whether it
   * was surveyed and when it was last stocked — what the map's Depth and Stocked modes colour by, through the colouring
   * engine. Null where the release ships none (an older release, a bundle, the fixture): the lakes then stay plain.
   */
  lakeFacts(): Promise<import("@app/core").LakeFacts | null>;
  /**
   * (T1332) THE WATER FACTS, for the whole release (`water-facts`, @app/core `decodeWaterFacts`): per
   * water (core `item.ord`), the fish seen, the salmon / steelhead reach, falls, dams, the stream's size, a lake's depths,
   * public access, fishways. Null where the release ships no such file (an older release, the fixture): no
   * fact is shown, never "none". A file there that does not decode REJECTS (the failure path says it), never null.
   */
  waterFacts(): Promise<import("@app/core").WaterFacts | null>;
  /**
   * (T211) THE DFO SALMON, for the whole release (`salmon`, @app/core `decodeSalmon`): each section's chain of DFO
   * locations and each chain's answers per day — what the Salmon card and the Salmon colouring read. Null where the
   * release ships none (an older release, the fixture): the Salmon toggle is then not offered.
   */
  salmonFacts(): Promise<import("@app/core").SalmonFacts | null>;
  /**
   * (T1029 Q6) THE SALMON HEAD ALONE (`salmon`, no `salmon-<r>` slice): what is keyed by section in the head itself — the
   * rule book's one-half closures (`bs`, @app/core `bookHalves`) — for the Standard map, which never reads the slices on
   * the web (they wait for the first Salmon press). Its sections' chains are not in it (every section reads chain 0).
   * Optional, as `methodFacts`; null where the release ships no salmon.
   */
  salmonHead?(): Promise<import("@app/core").SalmonFacts | null>;
  /**
   * (T1949) The same two answers with no word from the network: the release's files under the DFO closures last saved on this
   * device. What the map paints while DFO's live file is on its way. Absent where no live feed is laid over the release.
   */
  readonly salmonSaved?: {
    facts(): Promise<import("@app/core").SalmonFacts | null>;
    head(): Promise<import("@app/core").SalmonFacts | null>;
  };
  /**
   * (T213) BAIT BAN AND FLY FISHING ONLY per section and day (`method`, @app/core `decodeMethod`) — what the map's
   * "Bait & fly" colouring reads. Optional, and null where the release ships none (an older release, the fixture): the
   * choice is then not offered.
   */
  methodFacts?(): Promise<import("@app/core").MethodFacts | null>;
  /** Every station's position, for drawing the gauges themselves. A few hundred rows. */
  gaugePoints(): Promise<readonly { station: StationId; name: string;
                                    lon: number; lat: number;
                                    /** FWA stream magnitude at the station's own node,
                                     *  null when the node never got one. Drives the zoom
                                     *  the dot appears at. */
                                    mag: number | null }[]>;
  /** (T1769) The stations that report now: the feed's own list, never the release's (it still holds gauges that closed long ago).
   *  Null: it could not be read, which is not "none". */
  liveGauges(): Promise<ReadonlySet<string> | null>;
  /** (T1769) The stations that may report, a quiet one included: a gauge not among them closed. Null: not known. */
  realtimeGauges(): Promise<ReadonlySet<string> | null>;
  gaugeNow(station: StationId): Promise<Aged<Reading> | null>;
  /** (T1951) The same source over the feed's `toKeep`: for a caller that keeps what it reads. Absent: it has no feed that hands out a saved copy early. */
  toKeep?(): WaterSource;
  /**
   * `parameter` omitted means "whatever this station actually measures" — which the client
   * cannot know and must not guess. Passing one explicitly is the toggle in the sheet.
   */
  /** `model` names one BC River Forecast Centre run; omitted, the freshest is chosen. */
  gaugeSeries(station: StationId, span: ChartSpan,
              parameter?: Parameter, model?: string): Promise<Aged<Series> | null>;
  /** Which quantities this station has an envelope for, so a toggle can offer only those. */
  gaugeParameters(station: StationId): Promise<readonly Parameter[]>;
  /** Downstream from here to the station that measures it, via the build's pointers. */
  traceToGauge(from: SectionId): Promise<readonly SectionId[]>;
  /**
   * Every donor in this section's panel, placed on the map with the water between.
   *
   * `traceToGauge` above answers for the ONE matched station and only downstream. This
   * answers for the whole panel in both directions, which is what the estimate is actually
   * built from — a reader shown four contributing gauges and a map of one has been shown
   * the wrong model.
   *
   * Ordered as the panel stores it; the caller sorts by the weight it computes, so the map
   * and the table beneath it stay in the same order.
   */
  panelRoutes(section: SectionId): Promise<readonly PanelRoute[]>;

  // ---- lakes ----------------------------------------------------------
  // PREPARED, NOT FED (owner 2026-10-22, audit wave 1): no screen calls these yet and no release ships the data
  // (the release reader answers null / []). They are kept on purpose for the stocking and bathymetry feeds — do not
  // delete them as dead code (decisions.md, "Map, colour and chrome"; T70).
  lakeInfo(id: ItemId): Promise<LakeInfo | null>;
  stockingHistory(id: ItemId): Promise<readonly Release[]>;

  // ---- regulations ----------------------------------------------------
  /**
   * The answer keys of a water's parts — the regulations read a water's page starts from (P11; T01/T03 decode the
   * frames). On the release this opens the files that hold them and nothing else: core, water, and the region file of
   * each key (`loader.regionDb`), so a water in another region fetches that region's file. Empty when the source holds
   * no regulations (the fixture does not; a release with no water file does not).
   */
  regulationKeys(id: ItemId): Promise<readonly number[]>;
}
