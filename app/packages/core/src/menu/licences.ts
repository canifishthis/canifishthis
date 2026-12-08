/**
 * (T235, owner 2026-10-28) SOURCES AND LICENCES: every dataset the app shows, who publishes it, the licence or
 * permission it is used under (linked), and the words that licence asks for — on the Sources and licences page (More,
 * and About's link). The map's own credit control names the same publishers (`@app/map` credits.ts); a sheet that shows
 * one source's data credits it at its foot (the salmon card, the Conditions fold, the obstacle sheet, run timing).
 *
 * Words only, no dates: each source's freshness is the More tab's (freshness.ts).
 */
import { REPO, TRUNK } from "../repo";
import { CREDIT_ORDER, CREDITS, LICENCES } from "../sources.generated";
import { IMAGERY, IMAGERY_KEPT_SOURCES, IMAGERY_PROVIDERS } from "../imagery";

/**
 * (T1333) THE LICENCES, named and linked once: generated from the one source registry (`pipeline/common/sources.py`,
 * `python -m pipeline.tools.emit.sources`), as are the rows below.
 */
export { LICENCES };
export type LicenceKey = keyof typeof LICENCES;

/**
 * (owner 2026-10-28) THE REPO IS PUBLIC, so the OpenStreetMap-derived data in it is offered under the ODbL from there:
 * each file carries its own `_licence` record and `data/LICENSE-ODbL.md` lists exactly which files and entries. These are
 * links to those files on GitHub, on the trunk (`TRUNK`, T995: `main`).
 */
export const REPO_URL = `https://github.com/${REPO}`;
export const REPO_BLOB = `${REPO_URL}/blob/${TRUNK}`;

/** A data file in the repo a row's licence applies to, linked. */
export interface LicenceFile { readonly label: string; readonly url: string }

/** A further licence a row spans (the tidal boundary under DFO's row, NuSEDS under run timing), with its words. */
export interface LicenceAlso { readonly licence: LicenceKey; readonly wording: string | null }

export interface LicenceRow {
  readonly k: string;
  /** the dataset, as the app names it */
  readonly name: string;
  /** who publishes it */
  readonly from: string;
  /** (T1380) the plain publisher name the Sources page groups the row under */
  readonly heading: string;
  /** what the app shows from it: composed from the datasets the row credits (their `shows`) */
  readonly shows: string;
  readonly licence: LicenceKey;
  /** the words the licence or the publisher asks for, verbatim; null: a credit by name is enough */
  readonly wording: string | null;
  /** the publisher's page for the dataset */
  readonly url: string | null;
  /** (ODbL) the files in this repo that hold the data, linked on GitHub; empty: none */
  readonly files: readonly LicenceFile[];
  /** each further licence the row's data comes under */
  readonly also: readonly LicenceAlso[];
}

/** A repo path as a link on GitHub, labelled with its own name unless the registry names it. */
const repoFile = (path: string, label: string | null): LicenceFile =>
  ({ label: label ?? path.split("/").pop()!, url: `${REPO_BLOB}/${path}` });

/**
 * THE LIST, in the order the page reads (`CREDIT_ORDER`): the regulations, the water and the map, the fish, the
 * conditions, the rest. (Run timing shows only while that mode is on; it is listed so a reader can find its terms.)
 * (T1411) ONE satellite row, the imagery provider in use's (`IMAGERY.credit`: Mapbox's on a Mapbox phone build, Esri's on
 * the web): a provider this build never draws is not credited.
 */
const NOT_DRAWN: ReadonlySet<string> = new Set(IMAGERY_PROVIDERS.map((p) => p.credit).filter((k) => k !== IMAGERY.credit));
export const LICENCE_ROWS: readonly LicenceRow[] = CREDIT_ORDER.filter((k) => !NOT_DRAWN.has(k)).map((k) => {
  const c = CREDITS[k];
  return { k, name: c.name, from: c.from, heading: c.heading, shows: c.shows, licence: c.licence, wording: c.wording, url: c.url,
           files: c.files.map((f) => repoFile(f.path, f.label)),
           also: c.also.map((a) => ({ licence: a.licence, wording: a.wording })) };
});

export const LICENCE_WORDS = {
  shows: "Shows",
  licence: "Licence",
  /** a licence link's spoken name: one per row, so a screen reader can tell the rows' same-named links apart */
  licenceFor: (name: string, licence: string) => `Licence for ${name}: ${licence}`,
  words: "Required wording",
  /** (ODbL) the row's files in the app's public repository */
  files: "Files (in the app's public repository)",
  /** a file link's spoken name: per row, as `licenceFor` (two rows link the same LICENSE-ODbL.md) */
  filesFor: (name: string, file: string) => `Files for ${name}: ${file}`,
  open: "Open the publisher's page",
  /** (T1380) the map tiles' build, said under the basemap's row (the exact build is read character by character) */
  tiles: (v: string) => `Map tiles version ${v}`,
  /** the About page's link here */
  fromAbout: "Sources and licences",
  /** the About page's link, with its go mark */
  fromAboutLink: "Sources and licences",
} as const;

/** A further licence as the page shows it: named, linked, and its words unless the row's own words hold them. */
export interface LicenceAlsoVM { readonly licenceLabel: string; readonly licenceUrl: string | null; readonly wording: string | null }

export interface LicenceRowVM extends Omit<LicenceRow, "also"> {
  readonly licenceLabel: string;
  readonly licenceUrl: string | null;
  readonly also: readonly LicenceAlsoVM[];
  /** (T1380) what is in use now, said under the row: the Synopsis edition, the map tiles' build, the satellite pictures kept */
  readonly details: readonly string[];
}
/** (T1380, owner 2026-12-07: "one joined list, each publisher with its sources under it") one publisher and its rows. */
export interface LicenceGroupVM { readonly publisher: string; readonly rows: readonly LicenceRowVM[] }
export interface LicencesVM {
  readonly rows: readonly LicenceRowVM[];
  /** the rows grouped by `heading`, in the order the list reads (a publisher where its first row stands) */
  readonly groups: readonly LicenceGroupVM[];
}

/** What the build uses now, which the page names under the row it belongs to (the first list's lines, joined here). */
export interface LicencesInput {
  /** the Synopsis edition's title, as the release states it; null: not known */
  readonly edition: string | null;
  /** the map tiles' build; null: not known */
  readonly tiles: string | null;
}

export function licencesVM(s: LicencesInput = { edition: null, tiles: null }): LicencesVM {
  const details: Record<string, readonly string[]> = {
    synopsis: s.edition ? [s.edition] : [],
    protomaps: s.tiles ? [LICENCE_WORDS.tiles(s.tiles)] : [],
    [IMAGERY.credit]: [IMAGERY_KEPT_SOURCES],
  };
  const rows = LICENCE_ROWS.map((r): LicenceRowVM => ({
    ...r, licenceLabel: LICENCES[r.licence].label, licenceUrl: LICENCES[r.licence].url, details: details[r.k] ?? [],
    also: r.also.map((a) => ({ licenceLabel: LICENCES[a.licence].label, licenceUrl: LICENCES[a.licence].url,
                               wording: a.wording !== null && r.wording?.includes(a.wording) ? null : a.wording })),
  }));
  const groups: { publisher: string; rows: LicenceRowVM[] }[] = [];
  for (const r of rows) {
    const g = groups.find((x) => x.publisher === r.heading);
    if (g) g.rows.push(r); else groups.push({ publisher: r.heading, rows: [r] });
  }
  return { rows, groups };
}
