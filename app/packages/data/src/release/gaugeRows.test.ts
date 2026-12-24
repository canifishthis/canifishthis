/** (T1828) A gauge's list holds only waters that read it: a match (`section_gauge`) with no panel, or with a panel of other gauges, is no use of it. */
import { describe, expect, it } from "vitest";
import type { Db, Row } from "../sql/db";
import { readGaugeRows } from "./gaugeRows";
import type { ReleaseLoader } from "./loader";

const FRASER = "08XX001", OTHER = "08XX002";
const matches: Row[] = [1, 2, 3, 4].map((sid) => ({ sid, station: FRASER, trust: sid === 1 ? "good" : "fair" }));
/** section -> its panel; section 3 has none */
const PANEL: Record<number, number> = { 1: 10, 2: 20, 4: 10 };

function loader(): ReleaseLoader {
  const db = async (): Promise<Db> => {
    const all = async (sql: string): Promise<Row[]> =>
      sql.includes("FROM section_gauge") ? matches
        : sql.includes("FROM lake_gauge") ? [{ item_id: "lake", station: OTHER }]
          : sql.includes("FROM item_section") ? [{ sid: 1, item: "reads-it" }, { sid: 2, item: "reads-another" }, { sid: 3, item: "reads-none" },
                                                 { sid: 3, item: "one-part-reads-it" }, { sid: 4, item: "one-part-reads-it" }]
            : [{ station: FRASER, name: "Fraser", item_id: "own", lat: 49, lon: -123 }, { station: OTHER, name: "Other", item_id: "", lat: 49, lon: -123 }];
    return { all, get: async (sql: string) => (await all(sql))[0], close: () => {} };
  };
  const paint = async () => ({ members: [{ panel: 10, station: FRASER }, { panel: 10, station: OTHER }, { panel: 20, station: OTHER }], panelOf: (sid: number) => PANEL[sid] ?? null });
  return { manifest: { files: { conditions: {} } }, db, paint } as unknown as ReleaseLoader;
}

describe("readGaugeRows", () => {
  it("lists the gauge's own water, a lake it gauges, and each water with a part that reads it; never a match alone", async () => {
    expect((await readGaugeRows(loader()))!.serves).toEqual([
      { station: FRASER, item: "own", trust: "own" },
      { station: OTHER, item: "lake", trust: "lake" },
      { station: FRASER, item: "reads-it", trust: "good" },
      { station: FRASER, item: "one-part-reads-it", trust: "fair" },
    ]);
  });
});
