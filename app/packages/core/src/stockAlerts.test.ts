import { describe, expect, it } from "vitest";
import { checkStockAlerts, newStockAlert, parseStockingFeed, readStockAlert, stockAlertLine, stockNotice, STOCK_ALERT_WORDS, STOCKING_FEED_FORMAT,
         type StockAlert, type StockingFeed } from "./index";

type Row = [string, string, string, number, number, string];
const at = (day: string, time = "08:00") => Date.parse(`${day}T${time}:00-07:00`);
const feed = (lakes: Record<string, Row[] | { called: string; rows: Row[] }>): StockingFeed => parseStockingFeed({
  format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-06-20T14:00:00Z", newest: "2026-06-20",
  lakes: Object.fromEntries(Object.entries(lakes).map(([k, v]) => [k, Array.isArray(v) ? { rows: v } : v])) })!;
const STAKE = { item: "wbk:1", name: "Stake Lake", closed: [] };
const OLD: Row = ["2026-05-20", "RB", "Yearling", 900, 20, "2026-05-21"];
const KOKANEE: Row = ["2026-06-12", "KO", "Fry", 2500, 0.4, "2026-06-13"];
const set = (f: StockingFeed | null = feed({ "wbk:1": [OLD] }), day = "2026-06-01") => newStockAlert(STAKE, f, at(day));
const check = (a: StockAlert, rows: Row[], day = "2026-06-13") => checkStockAlerts([a], feed({ "wbk:1": rows }), at(day));
const told = (r: ReturnType<typeof check>) => r.news.flatMap((n) => n.rows.map((x) => [n.name, x[0], x[1], x[3]]));

describe("(T200) an alert when a lake is stocked", () => {
  it("tells a new stocking once, and nothing the page already showed", () => {
    const first = check(set(), [OLD, KOKANEE]);
    expect(told(first)).toEqual([["Stake Lake", "2026-06-12", "KO", 2500]]);
    expect(first.alerts[0]).toMatchObject({ last: "2026-06-12", missing: false });
    expect(told(check(first.alerts[0]!, [OLD, KOKANEE], "2026-06-14"))).toEqual([]);
  });

  it("one the server had before the alert was set is not told, though no page showed it; one it first had that same day is", () => {
    const blind = set(null, "2026-06-13");
    expect(told(check(blind, [["2026-06-10", "RB", "Fry", 10, 1, "2026-06-12"], KOKANEE]))).toEqual([["Stake Lake", "2026-06-12", "KO", 2500]]);
  });

  it("the day an alert is set is B.C.'s, late in the evening too", () => {
    expect(newStockAlert(STAKE, null, at("2026-06-13", "23:30")).since).toBe("2026-06-13");
  });

  it("the same visit is told once: a corrected number, another truck, gone and back", () => {
    let a = check(set(), [KOKANEE]).alerts[0]!;
    for (const rows of [[["2026-06-12", "KO", "Fry", 2700, 0.4, "2026-06-15"]], [KOKANEE, ["2026-06-12", "KO", "Fry", 100, 0.4, "2026-06-15"]], [OLD], [OLD, KOKANEE], [], [KOKANEE]] as Row[][]) {
      const r = check(a, rows, "2026-06-15");
      expect(told(r)).toEqual([]);
      a = r.alerts[0]!;
    }
  });

  it("a day moved by 3 days or less with the same number is the same visit; 4 days, another number, or a second truck beside it is a new one", () => {
    const a = check(set(), [KOKANEE]).alerts[0]!;
    const on = (day: string, qty = 2500): Row => [day, "KO", "Fry", qty, 0.4, "2026-06-17"];
    expect(told(check(a, [on("2026-06-15")], "2026-06-17"))).toEqual([]);
    expect(told(check(a, [on("2026-06-16")], "2026-06-17"))).toEqual([["Stake Lake", "2026-06-16", "KO", 2500]]);
    expect(told(check(a, [on("2026-06-15", 2400)], "2026-06-17"))).toEqual([["Stake Lake", "2026-06-15", "KO", 2400]]);
    expect(told(check(a, [KOKANEE, on("2026-06-15")], "2026-06-17"))).toEqual([["Stake Lake", "2026-06-15", "KO", 2500]]);
    // one that is gone stands for one moved visit only
    expect(told(check(a, [on("2026-06-13"), on("2026-06-15")], "2026-06-17"))).toHaveLength(1);
  });

  it("a visit whose size word was put right is the same visit, with its day moved too", () => {
    const a = check(set(), [KOKANEE]).alerts[0]!;
    for (const day of ["2026-06-12", "2026-06-14"]) expect(told(check(a, [[day, "KO", "Yearling", 2500, 20, "2026-06-17"]], "2026-06-17"))).toEqual([]);
  });

  it("30 days old is still told, 31 is not; a day to come waits for its day", () => {
    const late = (day: string): Row => [day, "RB", "Yearling", 10, 20, "2026-07-12"];
    expect(told(check(set(), [late("2026-06-12")], "2026-07-12"))).toHaveLength(1);
    expect(told(check(set(), [late("2026-06-11")], "2026-07-12"))).toEqual([]);
    const soon = check(set(), [KOKANEE], "2026-06-11");
    expect(told(soon)).toEqual([]);
    expect(told(check(soon.alerts[0]!, [KOKANEE], "2026-06-12"))).toHaveLength(1);
  });

  it("an alert that is off is left as it is; on again, it tells what comes from then on and keeps what it knew", () => {
    const off = { ...set(), on: false };
    expect(check(off, [KOKANEE])).toEqual({ alerts: [off], news: [] });
    const knew = check(set(), [KOKANEE]).alerts[0]!;
    const again = newStockAlert(STAKE, null, at("2026-06-13"), { ...knew, on: false });
    expect([again.on, again.last, again.since]).toEqual([true, "2026-06-12", "2026-06-13"]);
    expect(told(check(again, [KOKANEE]))).toEqual([]);
  });

  it("a lake gone from the feed is said in its row, and is well again when it is back", () => {
    const gone = checkStockAlerts([set()], feed({}), at("2026-06-13"));
    expect([gone.news, stockAlertLine(gone.alerts[0]!)]).toEqual([[], "The app has no stocking records for this lake now, so this alert cannot be checked."]);
    expect(stockAlertLine(check(gone.alerts[0]!, [OLD]).alerts[0]!)).toBe("No alert yet");
    expect(stockAlertLine(check(set(), [KOKANEE]).alerts[0]!)).toBe("Last alert: stocked on Jun 12, 2026");
  });

  it("a kept alert reads back as it was; what is not one is refused", () => {
    const a = check(set(), [KOKANEE]).alerts[0]!;
    expect(readStockAlert(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect([null, {}, { item: "x", name: "y" }].map(readStockAlert)).toEqual([null, null, null]);
  });
});

describe("(T200) the notice", () => {
  const news = (lakes: Parameters<typeof feed>[0]) => checkStockAlerts(Object.keys(lakes).map((item, i) => newStockAlert({ item, name: ["Stake Lake", "Roche Lake"][i]!, closed: [] }, null, at("2026-06-01"))),
                                                                       feed(lakes), at("2026-06-14")).news;
  it("one lake: its day and its fish, a line for each day", () => {
    expect(stockNotice(news({ "wbk:1": [KOKANEE] }))).toEqual({ title: "Stake Lake was stocked", body: "Jun 12: 2,500 kokanee, very small." });
    expect(stockNotice(news({ "wbk:1": [["2026-06-13", "RB", "Catchable 1yo", 300, 250, "2026-06-14"], KOKANEE, ["2026-06-12", "RB", "Yearling", 40, 20, "2026-06-13"]] })).body)
      .toBe("Jun 13: 300 rainbow trout, catchable size. Jun 12: 2,500 kokanee, very small; 40 rainbow trout, small.");
  });
  it("a lake that is only likely says so", () => {
    expect(stockNotice(news({ "wbk:1": { called: "Stake", rows: [KOKANEE] } }))).toEqual({ title: "Stake Lake was most likely stocked",
      body: "Jun 12: 2,500 kokanee, very small. This is most likely the lake GoFishBC calls Stake. It is not confirmed." });
  });
  it("several lakes: one notice that names them", () => {
    expect(stockNotice(news({ "wbk:1": [KOKANEE], "wbk:2": { called: "Roche", rows: [["2026-06-11", "RB", "Yearling", 5, 20, "2026-06-13"]] } })))
      .toEqual({ title: "2 of your lakes were stocked", body: "Stake Lake, Jun 12. Roche Lake (not confirmed), Jun 11." });
  });
  it("a lake that is closed on the day it is told says so first; one whose rules are not known sends the reader to them", () => {
    const told = (closed: StockAlert["closed"], day = "2026-06-14") => stockNotice(checkStockAlerts([{ ...set(), closed }], feed({ "wbk:1": [KOKANEE] }), at(day)).news).body;
    const summer = [["most", 92, 274]] as const;   // Apr 1 to Sep 30
    expect([told(summer), told([["all", 1, 366]]), told([["all", 306, 121]]), told(null)]).toEqual([
      "Closed to most anglers 16 and over until Oct 1. Jun 12: 2,500 kokanee, very small.", "Closed all year. Jun 12: 2,500 kokanee, very small.",
      "Jun 12: 2,500 kokanee, very small.", "Jun 12: 2,500 kokanee, very small. Check the rules before you go."]);
    const two = checkStockAlerts([{ ...set(), closed: summer }, newStockAlert({ item: "wbk:2", name: "Roche Lake" }, null, at("2026-06-01"))],
                                 feed({ "wbk:1": [KOKANEE], "wbk:2": [["2026-06-11", "RB", "Yearling", 5, 20, "2026-06-13"]] }), at("2026-06-14")).news;
    expect(stockNotice(two).body).toBe("Stake Lake, Jun 12. Closed to most anglers 16 and over until Oct 1. Roche Lake, Jun 11. Check the rules of each lake before you go.");
  });
  it("the closed days stay with an alert turned on again, and a kept alert of before has none", () => {
    const a = newStockAlert({ ...STAKE, closed: [["most", 92, 274]] }, null, at("2026-06-01"));
    expect(newStockAlert({ item: a.item, name: a.name }, null, at("2026-06-05"), a).closed).toEqual([["most", 92, 274]]);
    expect(newStockAlert({ item: a.item, name: a.name, closed: null }, null, at("2026-06-05"), a).closed).toBeNull();   // the release now cannot say it
    const { closed: _, ...old } = a;
    expect([readStockAlert(JSON.parse(JSON.stringify(a)))!.closed, readStockAlert(old)!.closed]).toEqual([[["most", 92, 274]], null]);
  });
  it("the switch and the list", () => {
    const W = STOCK_ALERT_WORDS;
    expect([W.label, W.hint, W.section, W.how, W.switchAloud("Stake Lake"), W.removeAloud("Stake Lake"), W.channel]).toEqual([
      "Alert me when this lake is stocked", "The soonest is the next morning. Some records are posted days later.", "Stocked lake alerts",
      "GoFishBC posts a stocking after it happens. The soonest alert is the next morning. Some records are posted days later.",
      "Alert when Stake Lake is stocked", "Delete the stocked lake alert: Stake Lake",
      { name: "Stocked lakes", description: "When a lake that you follow is stocked" }]);
  });
});
