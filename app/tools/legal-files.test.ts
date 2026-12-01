/**
 * (T235, owner 2026-10-28; moved out of packages/core/src/menu/legal.test.ts by T667) The credits page links the ODbL
 * files on GitHub: the list names exactly these repo files, and each of them is committed (`repoData` checks it is there —
 * `packages/core` reads no repo file, so this half lives where files can be read).
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { repoData } from "../conformance/src/repoData";
import { LICENCE_ROWS, REPO_BLOB } from "../packages/core/src/menu/licences";

const REPO = fileURLToPath(new URL("../..", import.meta.url));

describe("the ODbL files the credits page links (T235)", () => {
  it("are the committed ODbL licence and the OpenStreetMap-derived data files, each in the repo", () => {
    // (T1333) the rows' files are the source registry's (`pipeline/common/sources.py` `compose_files`)
    const paths = LICENCE_ROWS.find((r) => r.k === "osm")!.files.map((f) => f.url.slice(REPO_BLOB.length + 1));
    for (const p of ["data/LICENSE-ODbL.md", repoData("source/bc_places.json"), repoData("curated/waters/found_names.json"),
      repoData("curated/waters/added_lakes.geojson"), repoData("curated/waters/added_streams.json"),
      repoData("source/municipal/osm_streams.geojson"), repoData("curated/waters/cuts.json")]) expect(paths).toContain(p);
  });
  it("(T1333) every file any row links is in the repo", () => {
    const all = LICENCE_ROWS.flatMap((r) => r.files.map((f) => f.url.slice(REPO_BLOB.length + 1)));
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) expect(existsSync(resolve(REPO, p)), p).toBe(true);
  });
});
