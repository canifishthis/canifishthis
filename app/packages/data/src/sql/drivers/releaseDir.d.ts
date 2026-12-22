import type { Db } from "../db";
import { type Manifest } from "../../manifest";
import { type DbName, type FileName, type Opener, type ReleaseLoader } from "../../release/loader";
/**
 * Where the committed regs fixture release lives (the folder holds exactly one `r-*` release). `__dirname`, not
 * `import.meta.url`: under the render project's jsdom the latter is an http URL.
 */
export declare const REGS_FIXTURE_ROOT: string;
/** The committed fixture release's folder (`<root>/<release id>`); throws when it is missing or not alone. */
export declare function regsFixtureDir(root?: string): string;
/**
 * (T667 slice 8) THE MINI RELEASE: a whole release (every file the app reads but tiles and basemap) built by the real
 * pipeline from an invented world (`pipeline/tests/fixtures/mini/`), committed under `packages/data/dev/mini-release/`
 * by `python -m pipeline.tools.mini_release --write` and held to a rebuild by `--check`. Invented waters only: a test
 * on it pins mechanisms (a braid, a tidal mouth, a weekday rule, …), never the real book.
 */
export declare const MINI_RELEASE_ROOT: string;
/** The mini release's folder (`<root>/<release id>`, the one `LATEST` names); throws when it is missing or not alone. */
export declare function miniReleaseDir(root?: string): string;
/** The mini release as the app reads a release (`openReleaseDir`). */
export declare const openMiniRelease: (tamper?: ReleaseTamper) => ReleaseLoader;
/**
 * node:sqlite over a verified file: the bytes written to a temp file and opened read-only. (T764) The folder is removed
 * when the process ends (a release is 15 MB and more, and three days of test runs once left 151 GB of these); a killed
 * process leaves its folder, which under vitest lies in the run's own temp folder (`tools/test-tmp.ts`) and goes with it.
 */
export declare function nodeOpener(): Opener;
/**
 * A test's change to a release AS THE LOADER SEES IT (the files on disk are never touched): `manifest` edits the parsed
 * manifest (drop a file, name other tiles), `db` wraps an opened file (another build's meta).
 */
export interface ReleaseTamper {
    manifest?(m: Manifest): Manifest;
    db?(name: DbName, d: Db): Db;
    /** (T369) a file the folder lacks, served in place of its bytes (the manifest must name it: `manifest`) */
    files?: Partial<Record<DbName, Db>>;
    /** (T823) a file's bytes as the loader receives them, after they were held to the manifest (a corrupt binary file) */
    bytes?(name: FileName, b: Uint8Array): Uint8Array;
}
/**
 * A `ReleaseLoader` over a release folder, the way the app reads one: each file's bytes held to the manifest
 * (`verify`: the decoded length and sha256) and opened in node:sqlite from a temp copy. `tamper`: tests only.
 */
export declare function openReleaseDir(dir: string, tamper?: ReleaseTamper): ReleaseLoader;
/** The regs fixture release, opened as the app opens a release. */
export declare const openRegsFixture: (tamper?: ReleaseTamper) => ReleaseLoader;
/**
 * (T810) THE TROUT FIXTURE (`app/fixtures/trout/`, written by the pipeline's `scripts/trout-refresh.sh`, never by hand):
 * a regs fixture cut from a side release built with `--trout-table`, so it holds the optional `trout` section; beside it
 * `trout-vectors.generated.json` (per case the cell the reader must decode) and `section-lines.json`. Until the cutover
 * it is apart from the normal regs fixture above, which holds no trout section.
 */
export declare const TROUT_FIXTURE_ROOT: string;
/** The trout fixture release, opened as the app opens a release. */
export declare const openTroutFixture: (tamper?: ReleaseTamper) => ReleaseLoader;
/**
 * (T1332) THE WATER FACTS SHARED FIXTURE (`app/fixtures/water-facts/`, written by `python -m pipeline.tools.emit.water_facts`
 * from its `input.json`, never by hand): the release file the pipeline's encoder writes, and `expected.json`, what
 * the app's decoder must make of them (the pipeline's `test_water_facts.py` holds the encoder to the same bytes).
 */
export declare function waterFactsFixture(): {
    bytes(file: string): Uint8Array;
    expected: unknown;
};
/**
 * (T1358, T1357) THE ACCESS TAGS SHARED FIXTURE (`app/fixtures/access/`, written by `python -m pipeline.tools.emit.access_vectors`,
 * never by hand): the `access-tags/1` bytes the pipeline's encoder writes, `input.json` (each case's pieces) and
 * `expected.json` (each case's whole frame). Case i of a part is item ord i with its pieces; a section case's sid is 1000 + i.
 */
export declare function accessTagsFixture(): {
    bin: Uint8Array;
    input: {
        cases: {
            name: string;
            subject: string;
            pieces?: number[];
        }[];
    };
    expected: {
        cases: {
            name: string;
            subject: string;
            frame: unknown;
        }[];
    };
};
/**
 * (T1446) THE TILE KEYS SHARED FIXTURE (`app/fixtures/tile-keys/`, written by the pipeline's encoder and held to it by
 * `pipeline/tests/test_tile_keys.py`, never by hand): the `tile-keys/1` bytes and `expected.json` (handle by key).
 */
export declare function tileKeysFixture(): {
    bin: Uint8Array;
    expected: {
        section_handles: string;
        keys16: string;
        handle_by_key: number[];
    };
};
/**
 * (T1447) THE TILE PATCH SHARED FIXTURE (`app/fixtures/tile-patch/`, written by the pipeline's `patch.build` and held to it
 * by `pipeline/tests/test_tile_patch.py`): two small archives and the patch that rebuilds the second from the first.
 */
export declare function tilePatchFixture(): {
    old: Uint8Array;
    new: Uint8Array;
    patch: Uint8Array;
};
/** (T369) One stream section's line as the fixture lists it: [handle, stream key, from m, to m). */
export type LineRow = readonly [number, number, number, number];
/**
 * (T369) The regs fixture's stream lines (`dev/section-lines.json`: its waters' sections and one unnamed reach) — the
 * fixture release was cut before the `lines` file, so tests add it (`openRegsFixtureWithLines`).
 */
export declare function regsFixtureLines(): {
    unnamed: number;
    lines: LineRow[];
};
/**
 * (T768) The golden UNNAMED taps the regs fixture is cut around (`app/fixtures/golden/taps.json` `unnamed`, written by
 * the pipeline with the fixture): each sampled section's handle and the name the PIPELINE gives it. A test that picks
 * an unnamed reach compares the app's name for it with this one, an answer the app did not compute.
 */
export declare function regsFixtureUnnamedTaps(): {
    handle: number;
    name: string;
}[];
/** (T369) The regs fixture release with stream lines (`rows`: the fixture's own unless given). */
export declare function openRegsFixtureWithLines(rows?: readonly LineRow[], tamper?: ReleaseTamper): ReleaseLoader;
/**
 * (T441) A release's section ids BY WHAT THEY ARE, so no test types a raw id (a re-cut renumbers them; the test must not
 * notice). A stream section is named by its stream key and where it STARTS (`stream`: the release's own `lines` file);
 * a lake's section, which has no line, by its water and part (`lake`: the part's one section that is no stream line).
 * Each throws naming what it was asked for when the release has no such section — a re-cut that MOVES a section's start
 * or part is a real change and fails there, loudly; only the renumbering is absorbed. (T667) A part is named the same
 * way: by its two ends (`part`) or by a place on it (`partAt`), so `lake(item, await names.part(item, lo, hi))` types
 * no number at all. `sectionNames.test.ts` pins both halves by mutation; `tools/check-test-anchors.mjs` finds the tests
 * that still type a number.
 */
export interface SectionNames {
    /** the stream section of stream key `blk` that starts at metre `from` */
    stream(blk: number, from: number): Promise<number>;
    /** `stream` for each [stream key, start metre], in order */
    streams(at: readonly (readonly [number, number])[]): Promise<number[]>;
    /** the one non-stream section of water `item`'s part `part` (a lake's) */
    lake(item: string, part: number): Promise<number>;
    /**
     * (T667) A PART BY ITS ENDS, never by its number (`part_ix` is river order: one more cut below renumbers every part
     * above it): the part of water `item` that runs from end `lo` up to end `hi` — the part's own end tokens (`part.lo_s` /
     * `hi_s`: "mouth", "source", "lake_outlet", a boundary's token, `area:…`, `continues:…`).
     */
    part(item: string, lo: string, hi: string): Promise<number>;
    /**
     * (T667) A part BY A PLACE ON IT, for a part with no end tokens (a side channel, a tidal reach): the part of water
     * `item` whose lines (`part_line`) hold stream key `blk` at metre `m`.
     */
    partAt(item: string, blk: number, m: number): Promise<number>;
    /**
     * THE RELEASE'S UNNAMED STREAM SECTIONS, ascending: every handle with a rule key (`regs-sid` `section_akey`) that no
     * water's part holds and that has a stream line of its own (a line that spans something: a slot no row names is a
     * filler spanning nothing, `sectionLineDb`). A committed fixture keeps only a SAMPLE of them (taps.json's evenly
     * spaced `unnamed`), and the sample MOVES with every re-cut, so a test chooses one by the PROPERTY it needs (bound by
     * a tributary rule, the region's base alone, …), never by a stream key the sample happened to hold: 354088147:0 left
     * the sample on r-46e4355a7277 and three tests that named it stopped a release. For a fixture (it reads every block).
     */
    unnamedStreams(): Promise<number[]>;
}
/** `loader`'s section names; it must carry a `lines` file for `stream` (`openRegsFixtureWithLines`, a live release). */
export declare function sectionNames(loader: ReleaseLoader): SectionNames;
