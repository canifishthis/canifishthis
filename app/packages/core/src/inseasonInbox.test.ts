/**
 * (T700, T694) The in-season inbox: what enters, unread and read, "Updated" only when the feed links it, how long a
 * notice is kept, the device's saved history round trip, and the words — each pinned whole (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { EARLIER_DAYS, EARLIER_ROWS, INBOX_WORDS, INBOX_KEEP_DAYS_AFTER_END, INBOX_MAX_ITEMS, inboxDetail, inboxMark, inboxMerge, inboxObserve, inboxEventKind, inboxUnreadIds, inboxPrompted, inboxRead, inboxReadAll,
         inboxTarget, inboxText, inboxUnread, inboxVM, inboxWantsOpen, parseInbox, type InboxState } from "./inseasonInbox";
import { setFailureSink } from "./failure";
import { joinInSeason, type InSeasonFeed, type InSeasonLinks, type InSeasonRow } from "./inseason";

const SRC = "https://www2.gov.bc.ca/in-season";
const row = (o: Partial<InSeasonRow> & { id: string }): InSeasonRow =>
  ({ region: "4", water: "Kaslo River", effective: "Nov 1, 2026", from: null, to: null, change: "No fishing", status: "unchanged",
     firstSeen: "2026-11-01T10:00:00Z", changedAt: "2026-11-01T10:00:00Z", ...o });
const feed = (rows: InSeasonRow[], removed: { id: string; removedAt: string }[] = []): InSeasonFeed =>
  ({ format: "inseason-feed/1", fetchedAt: "2026-11-13T12:00:00Z", source: SRC, rows, removed });
const links = (m: Record<string, string[]>): InSeasonLinks => ({ format: "inseason-links/4", notices: Object.fromEntries(
  Object.entries(m).map(([id, ws]) => [id, { waters: Object.fromEntries(ws.map((w) => [w, { all: true as const }])) }])) }) as InSeasonLinks;
/** one feed read at noon of `day`, folded into `s` */
const read = (s: InboxState | null, f: InSeasonFeed, l: InSeasonLinks, day: string, seen?: ReadonlySet<string>) =>
  inboxMerge(s, { ...f, fetchedAt: `${day}T20:00:00Z` }, joinInSeason(f, l, day), day, seen);

describe("in-season inbox (T700)", () => {
  const A = row({ id: "is-a", water: "Kaslo River" });
  const B = row({ id: "is-b", region: "8", water: "Okanagan River", change: "Closed to all fishing" });
  const L = links({ "is-a": ["gnis:1"] });

  it("(T867) a first read keeps a matched notice OUT of the history (it is on its water's page); one not on the map yet is unread (unless T230's notice showed it)", () => {
    const s = read(null, feed([A, B]), L, "2026-11-13");
    expect(s.items.map((i) => [i.id, i.read, i.waters])).toEqual([["is-b", false, null]]);
    expect([inboxUnread(s), inboxWantsOpen(s)]).toEqual([1, true]);
    const seen = read(null, feed([A, B]), L, "2026-11-13", new Set(["is-b"]));
    expect([seen.items.map((i) => [i.id, i.read]), inboxUnread(seen), inboxWantsOpen(seen)]).toEqual([[["is-b", true]], 0, false]);
    // met begun again later (known), it stays out: a notice in effect before install never turns up as a row
    expect(read(s, feed([A, B]), L, "2026-11-14").items.map((i) => i.id)).toEqual(["is-b"]);
  });

  it("(T1872) a notice the book now holds leaves the history: it did not end; unmarked again, it is not news", () => {
    const s1 = read(read(null, feed([]), L, "2026-11-12"), feed([A, B]), L, "2026-11-13");
    expect(s1.items.map((i) => i.id)).toEqual(["is-a", "is-b"]);
    const held = { ...L, notices: { "is-a": { ...L.notices["is-a"]!, book: true as const } } };
    const s2 = read(s1, feed([A, B]), held, "2026-11-14");
    expect(s2.items.map((i) => [i.id, i.ended])).toEqual([["is-b", null]]);
    expect(read(s2, feed([A, B]), L, "2026-11-15").items.map((i) => i.id)).toEqual(["is-b"]);
  });

  it("unread count: a notice met after the first read is unread, matched or not; it opens by itself only for one not on the map", () => {
    const s0 = read(null, feed([A]), L, "2026-11-13");
    const C = row({ id: "is-c", water: "Duncan River", firstSeen: "2026-11-14T08:00:00Z" });
    const s1 = read(s0, feed([A, C]), links({ "is-a": ["gnis:1"], "is-c": ["gnis:3"] }), "2026-11-14");
    expect([inboxUnread(s1), inboxWantsOpen(s1), inboxMark(s1, "is-c")]).toEqual([1, false, "new"]);
    const s2 = read(s1, feed([A, C, B]), links({ "is-a": ["gnis:1"], "is-c": ["gnis:3"] }), "2026-11-14");
    expect([inboxUnread(s2), inboxWantsOpen(s2)]).toEqual([2, true]);
    // it opened by itself once: not again, still unread
    const s3 = inboxPrompted(s2);
    expect([inboxUnread(s3), inboxWantsOpen(s3)]).toEqual([2, false]);
  });

  it("read on open; Mark all as read; a read notice carries no mark on its page", () => {
    const s0 = read(null, feed([]), L, "2026-11-12");
    const s1 = read(s0, feed([A, B]), L, "2026-11-13");
    expect(inboxUnread(s1)).toBe(2);
    const opened = inboxRead(s1, ["is-a"]);
    expect([inboxUnread(opened), inboxMark(opened, "is-a"), inboxMark(opened, "is-b")]).toEqual([1, null, "new"]);
    expect(inboxUnread(inboxReadAll(s1))).toBe(0);
    // a later read of the same feed keeps it read
    expect(inboxUnread(read(opened, feed([A, B]), L, "2026-11-13"))).toBe(1);
  });

  it("(T694) UPDATED only when the feed links it: status changed + previous; the amended one leaves; an unlinked new id is NEW and the old one ENDS", () => {
    const s0 = inboxReadAll(read(read(null, feed([]), L, "2026-11-09"), feed([A]), L, "2026-11-10"));
    const A2 = row({ id: "is-a2", water: "Kaslo River", change: "No fishing until Dec 31", status: "changed",
                     previous: { change: "No fishing", effective: "Nov 1, 2026" }, changedAt: "2026-11-12T09:00:00Z" });
    const linked = read(s0, feed([A2], [{ id: "is-a", removedAt: "2026-11-12T09:00:00Z" }]), links({ "is-a2": ["gnis:1"] }), "2026-11-12");
    expect(linked.items.map((i) => [i.id, i.arrived, i.read, i.at, i.ended])).toEqual([["is-a2", "updated", false, "2026-11-12", null]]);
    expect(inboxMark(linked, "is-a2")).toBe("updated");
    // the same new text with NO link from the feed: new, and the old notice ended the day it left the page
    const A3 = row({ id: "is-a2", water: "Kaslo River", change: "No fishing until Dec 31", status: "new", changedAt: "2026-11-12T09:00:00Z",
                     firstSeen: "2026-11-12T09:00:00Z" });
    const unlinked = read(s0, feed([A3], [{ id: "is-a", removedAt: "2026-11-12T09:00:00Z" }]), links({ "is-a2": ["gnis:1"] }), "2026-11-12");
    expect(unlinked.items.map((i) => [i.id, i.arrived, i.read, i.ended])).toEqual([["is-a2", "new", false, null], ["is-a", "new", true, "2026-11-12"]]);
    expect(inboxMark(unlinked, "is-a")).toBeNull();
    // a date amended in place (the id kept) and linked: updated, unread again
    const Ad = row({ id: "is-a", effective: "Nov 5, 2026", status: "changed", previous: { change: "No fishing", effective: "Nov 1, 2026" },
                     changedAt: "2026-11-12T09:00:00Z" });
    const inPlace = read(s0, feed([Ad]), L, "2026-11-12");
    expect(inPlace.items.map((i) => [i.id, i.arrived, i.read, i.effective])).toEqual([["is-a", "updated", false, "Nov 5, 2026"]]);
    // read once, the next reading of the same feed does not flag it again
    expect(inboxUnread(read(inboxRead(inPlace, ["is-a"]), feed([Ad]), L, "2026-11-13"))).toBe(0);
  });

  it(`retention: an ended notice stays ${INBOX_KEEP_DAYS_AFTER_END} days after it ended, then drops; at most ${INBOX_MAX_ITEMS}`, () => {
    const T = row({ id: "is-t", from: "2026-11-01", to: "2026-11-20" });
    const s0 = read(read(null, feed([]), L, "2026-11-12"), feed([T, B]), links({ "is-t": ["gnis:1"] }), "2026-11-13");
    // its `to` passed: ended that day
    const s1 = read(s0, feed([T, B]), links({ "is-t": ["gnis:1"] }), "2026-11-21");
    expect(s1.items.find((i) => i.id === "is-t")?.ended).toBe("2026-11-20");
    // B left the page on Nov 25
    const s2 = read(s1, feed([T], [{ id: "is-b", removedAt: "2026-11-25T18:00:00Z" }]), links({ "is-t": ["gnis:1"] }), "2026-11-26");
    expect(s2.items.find((i) => i.id === "is-b")?.ended).toBe("2026-11-25");
    expect(read(s2, feed([T]), links({}), "2026-12-20").items.map((i) => i.id)).toEqual(["is-b", "is-t"]);
    expect(read(s2, feed([T]), links({}), "2026-12-21").items.map((i) => i.id)).toEqual(["is-b"]);
    expect(read(s2, feed([T]), links({}), "2026-12-26").items.map((i) => i.id)).toEqual([]);
    // the cap: the newest are kept
    const many = Array.from({ length: INBOX_MAX_ITEMS + 5 }, (_, n) =>
      row({ id: `is-${String(n).padStart(3, "0")}`, firstSeen: `2026-${n < 100 ? "10" : "11"}-${String((n % 28) + 1).padStart(2, "0")}T12:00:00Z` }));
    const capped = read(null, feed(many), links({}), "2026-11-30");
    expect(capped.items).toHaveLength(INBOX_MAX_ITEMS);
    expect(capped.items.every((i) => i.at >= "2026-10-01")).toBe(true);
    expect(capped.items.some((i) => i.id === "is-000")).toBe(false);
  });

  it("survives a restart: the saved text reads back the same; a history it cannot read throws, naming it", () => {
    const s = inboxRead(read(read(null, feed([]), L, "2026-11-12"), feed([A, B]), L, "2026-11-13"), ["is-b"]);
    expect(parseInbox(inboxText(s))).toEqual(s);
    expect(parseInbox(null)).toBeNull();
    expect(() => parseInbox(JSON.stringify({ format: "inseason-inbox/9", items: [] })))
      .toThrow("in-season inbox: inseason-inbox/9, but this app reads inseason-inbox/1");
    expect(() => parseInbox(JSON.stringify({ format: "inseason-inbox/1", items: [{ id: 1 }] }))).toThrow("in-season inbox: item 0 cannot be read");
    expect(() => parseInbox(JSON.stringify({ format: "inseason-inbox/1", items: [], known: [3] }))).toThrow("in-season inbox: its known notices cannot be read");
  });

  it("where a row goes: its one water's page; several waters, none, or ended: its text", () => {
    const M = row({ id: "is-m", water: "Region 8 lakes" });
    const s = read(read(null, feed([]), L, "2026-11-12"), feed([A, B, M]), links({ "is-a": ["gnis:1"], "is-m": ["gnis:5", "gnis:6"] }), "2026-11-13");
    expect([inboxTarget(s, "is-a"), inboxTarget(s, "is-b"), inboxTarget(s, "is-m")]).toEqual([{ item: "gnis:1" }, null, null]);
    expect(inboxDetail(s, "is-m", "2026-11-13")?.note).toBe("Shown on the Regulations page of each of the 2 waters it applies to.");
    expect(inboxDetail(s, "is-b", "2026-11-13")).toEqual({ id: "is-b", tag: "New", head: "Okanagan River · Region 8", dates: null,
      text: "Closed to all fishing", url: SRC, note: "I have not put this change on the map yet. Read the notice before you fish." });
  });

  it("the list: New (unread) ahead of Earlier (read), newest first, each row's words whole", () => {
    const old = row({ id: "is-old", water: "Slocan River", firstSeen: "2026-10-20T12:00:00Z" });
    const s0 = inboxReadAll(read(read(null, feed([]), L, "2026-10-19"), feed([old]), links({ "is-old": ["gnis:9"] }), "2026-10-20"));
    // (T983, owner 2026-11-21) the date is the notice's own (Kaslo: effective Nov 1, first seen Nov 12); one that prints
    // none says when it was first seen, as that
    const s = read(s0, feed([old,
                             { ...A, from: "2026-11-01", firstSeen: "2026-11-12T12:00:00Z" },
                             { ...B, firstSeen: "2026-11-13T12:00:00Z" }]), links({ "is-old": ["gnis:9"], "is-a": ["gnis:1"] }), "2026-11-13");
    const vm = inboxVM(s, "2026-11-13");
    expect(vm.groups.map((g) => [g.title, g.rows.map((r) => r.id)])).toEqual([["New", ["is-b", "is-a"]], ["Earlier", ["is-old"]]]);
    expect(vm.groups[0]!.rows.map((r) => r.label)).toEqual([
      "Unread. New: Okanagan River, Region 8, first seen Nov 13. Not on the map yet. Closed to all fishing",
      "Unread. New: Kaslo River, Region 4, Nov 1. No fishing"]);
    expect(vm.groups[0]!.rows.map((r) => r.date)).toEqual(["first seen Nov 13", "Nov 1"]);
    expect(vm.groups[1]!.rows[0]!.label).toBe("Posted: Slocan River, Region 4, first seen Oct 20. No fishing");
    expect([vm.unread, vm.empty]).toEqual([2, false]);
    expect(inboxVM(null, "2026-11-13")).toEqual({ groups: [], unread: 0, empty: true });
  });
});

describe("(T1965) a notice that left the page and is put back is a new notice", () => {
  const A = (o: Partial<InSeasonRow> = {}) => row({ id: "is-a", water: "Cowichan River", effective: "July 10, 2026", from: "2026-07-10", firstSeen: "2026-07-10T16:00:00Z", status: "new", ...o });
  const L = links({ "is-a": ["gnis:1"] });
  const s0 = read(null, feed([]), L, "2026-07-09");
  const met = inboxReadAll(read(s0, feed([A()]), L, "2026-07-10"));
  const back = A({ effective: "July 30, 2026", from: "2026-07-30", firstSeen: "2026-07-30T16:00:00Z", changedAt: "2026-07-30T16:00:00Z" });
  const told = (s: InboxState) => [s.items.map((i) => [i.id, i.arrived, i.at, i.read, i.ended]), inboxUnread(s)];

  it("this phone read the page without it: unread again, with its new day, once", () => {
    const gone = read(met, feed([], [{ id: "is-a", removedAt: "2026-07-20T16:00:00Z" }]), L, "2026-07-20");
    expect(told(gone)).toEqual([[["is-a", "new", "2026-07-10", true, "2026-07-20"]], 0]);
    const s = read(gone, feed([back]), L, "2026-07-30");
    expect(told(s)).toEqual([[["is-a", "new", "2026-07-30", false, null]], 1]);
    // later the page moved on: still put back, and once read it stays read
    expect(told(read(gone, feed([{ ...back, status: "unchanged" }]), L, "2026-08-02"))).toEqual([[["is-a", "new", "2026-07-30", false, null]], 1]);
    expect(told(read(inboxReadAll(s), feed([back]), L, "2026-07-31"))).toEqual([[["is-a", "new", "2026-07-30", true, null]], 0]);
  });

  it("this phone did not look while it was away: the same; and for a notice met before this device began counting", () => {
    expect(told(read(met, feed([back]), L, "2026-07-30"))).toEqual([[["is-a", "new", "2026-07-30", false, null]], 1]);
    const quiet = read(null, feed([A({ status: "unchanged" })]), L, "2026-07-11");
    expect(told(quiet)).toEqual([[], 0]);
    expect(told(read(quiet, feed([back]), L, "2026-07-30"))).toEqual([[["is-a", "new", "2026-07-30", false, null]], 1]);
  });

  it("away and back between two reads, and the page changed again since (the feed says 'unchanged'): still told", () => {
    const other = row({ id: "is-o", water: "Slocan River", firstSeen: "2026-06-01T16:00:00Z" });
    const s = read(met, feed([other, { ...back, status: "unchanged" }]), L, "2026-08-02");
    expect(s.items.map((i) => [i.id, i.arrived, i.at, i.read])).toContainEqual(["is-a", "new", "2026-07-30", false]);
  });

  it("a feed written anew (every row first seen now, none new) is no news", () => {
    expect(told(read(met, feed([A({ status: "unchanged", firstSeen: "2026-07-30T16:00:00Z" })]), L, "2026-07-30"))[1]).toBe(0);
  });
});

describe("(T983) a notice this device met begun is never news again", () => {
  // the production feed's row (2026-11-21): 0.8.3 ended it on Sept 15 from its printed window; 0.8.4 (T548) stopped
  // inferring that end, so it came back into force and showed as "New · Nov 19" (the feeds worker's firstSeen)
  const OK = row({ id: "is-2fa458fef3c3", region: "8", water: "Okanagan River", effective: "July 30, 2026", from: "2026-07-30",
                   change: "No fishing July 30 to September 15.", firstSeen: "2026-11-19T05:14:57.566Z", changedAt: "2026-11-19T05:14:57.566Z" });
  const A = row({ id: "is-a", water: "Kaslo River" });
  const L = links({ "is-a": ["gnis:1"], "is-2fa458fef3c3": ["gnis:2"] });
  /** the links with a curated end on the Okanagan row: the in-force rule ends it on Sept 15, as 0.8.3's did */
  const ended: InSeasonLinks = { ...L, notices: { ...L.notices, "is-2fa458fef3c3": { ...L.notices["is-2fa458fef3c3"]!, to: "2026-09-15" } } };

  it("ended by the in-force rule, then in force again when the rule moved: it enters read, no bell, no mark", () => {
    expect(joinInSeason(feed([A, OK]), ended, "2026-11-20").ended).toEqual(["is-2fa458fef3c3"]);
    const s0 = read(null, feed([A, OK]), ended, "2026-09-20");
    const s1 = read(s0, feed([A, OK]), ended, "2026-11-20");
    // (T867) in effect when this device began counting, on their waters' pages: neither is a history row
    expect([s1.items.map((i) => i.id), s1.known]).toEqual([[], ["is-2fa458fef3c3", "is-a"]]);
    // the history survives the update (the saved text) and the next release reads the rule without the end
    const s2 = read(parseInbox(inboxText(s1)), feed([A, OK]), L, "2026-11-21");
    expect([s2.items, inboxUnread(s2), inboxMark(s2, "is-2fa458fef3c3"), inboxWantsOpen(s2)]).toEqual([[], 0, null, false]);
    expect(inboxVM(s2, "2026-11-21")).toEqual({ groups: [], unread: 0, empty: true });
  });

  it("dropped from the history after its 30 days, then in force again: still not news", () => {
    const s0 = read(null, feed([A, OK]), L, "2026-08-01");
    const s1 = read(read(s0, feed([A, OK]), ended, "2026-09-16"), feed([A, OK]), ended, "2026-10-20");
    expect(s1.items.map((i) => i.id)).toEqual([]);
    const s2 = read(s1, feed([A, OK]), L, "2026-11-21");
    expect(inboxUnread(s2)).toBe(0);
  });

  it("a notice met BEFORE it began is news the day it begins (known is begun only)", () => {
    const H = row({ id: "is-h", water: "Heber Creek", effective: "November 25, 2026", from: "2026-11-25", firstSeen: "2026-11-19T12:00:00Z" });
    const LH = links({ "is-a": ["gnis:1"], "is-h": ["gnis:3"] });
    const s0 = read(null, feed([A, H]), LH, "2026-11-21");
    expect([s0.items.map((i) => i.id), s0.known]).toEqual([[], ["is-a"]]);
    const s1 = read(s0, feed([A, H]), LH, "2026-11-25");
    expect([inboxUnread(s1), inboxMark(s1, "is-h")]).toEqual([1, "new"]);
  });

  it("a history an older app wrote (no known: 0.8.4 and before) reads the feed's word once: unchanged rows are not news", () => {
    // what 0.8.3 left on a phone: Kaslo read; the Okanagan row ended before it ever entered
    const old = JSON.stringify({ format: "inseason-inbox/1", items: [{ id: "is-a", region: "4", water: "Kaslo River",
      text: "No fishing", effective: "Nov 1, 2026", from: null, to: null, url: SRC, arrived: "new", at: "2026-11-01",
      waters: ["gnis:1"], read: true, prompted: true, ended: null }] });
    const N = row({ id: "is-n", water: "Duncan River", status: "new", firstSeen: "2026-11-21T08:00:00Z" });
    const s = read(parseInbox(old), feed([A, OK, N]), links({ "is-a": ["gnis:1"], "is-2fa458fef3c3": ["gnis:2"], "is-n": ["gnis:4"] }), "2026-11-21");
    expect(s.items.map((i) => [i.id, i.read])).toEqual([["is-n", false], ["is-a", true]]);
    expect([inboxUnread(s), s.known]).toEqual([1, ["is-2fa458fef3c3", "is-a", "is-n"]]);
  });

  it("(review) a legacy history does not take a notice posted since its last read as met, though the page changed since", () => {
    const old = JSON.stringify({ format: "inseason-inbox/1", items: [{ id: "is-a", region: "4", water: "Kaslo River",
      text: "No fishing", effective: "Nov 1, 2026", from: null, to: null, url: SRC, arrived: "new", at: "2026-11-01",
      waters: ["gnis:1"], read: true, prompted: true, ended: null }] });
    // posted Nov 10, after this phone's last read; a later page change turned its status to "unchanged"
    const X = row({ id: "is-x", water: "Duncan River", effective: "Nov 10, 2026", from: "2026-11-10", firstSeen: "2026-11-10T08:00:00Z" });
    const s = read(parseInbox(old), feed([A, X]), links({ "is-a": ["gnis:1"], "is-x": ["gnis:4"] }), "2026-11-21");
    expect([s.items.find((i) => i.id === "is-x")!.read, inboxUnread(s), inboxMark(s, "is-x")]).toEqual([false, 1, "new"]);
  });

  it("an amendment the feed links is news even for a known id; a row gone from the page is forgotten", () => {
    const s0 = read(null, feed([A, OK]), L, "2026-11-01");
    const Ad = row({ id: "is-a", effective: "Nov 5, 2026", status: "changed", previous: { change: "No fishing", effective: "Nov 1, 2026" },
                     changedAt: "2026-11-12T09:00:00Z" });
    expect(inboxMark(read(s0, feed([Ad, OK]), L, "2026-11-12"), "is-a")).toBe("updated");
    expect(read(s0, feed([OK], [{ id: "is-a", removedAt: "2026-11-12T09:00:00Z" }]), L, "2026-11-12").known).toEqual(["is-2fa458fef3c3"]);
  });
});

describe("(T867) since install, read on open, short, with the app's own updates", () => {
  const A = row({ id: "is-a", water: "Kaslo River", from: "2026-11-01" });
  const B = row({ id: "is-b", region: "8", water: "Okanagan River", change: "Closed to all fishing", from: "2026-11-02" });
  const L = links({ "is-a": ["gnis:1"], "is-b": ["gnis:2"] });
  const C = row({ id: "is-c", water: "Duncan River", change: "No fishing", from: "2026-11-14", firstSeen: "2026-11-14T08:00:00Z" });
  const LC = links({ ...Object.fromEntries(Object.keys(L.notices).map((k) => [k, ["gnis:1"]])), "is-c": ["gnis:3"] });
  /** the inbox opened: what was unread is "New" now, read in the history */
  const open = (s: InboxState) => ({ fresh: new Set(inboxUnreadIds(s)), s: inboxReadAll(s) });

  it("opening reads what it shows: New is what was unread at the open, the badge clears, the next open lists it under Earlier", () => {
    const s0 = read(read(null, feed([A]), LC, "2026-11-13"), feed([A, C]), LC, "2026-11-14");
    expect([inboxUnread(s0), s0.items.map((i) => i.id)]).toEqual([1, ["is-c"]]);
    const o = open(s0);
    expect(inboxUnread(o.s)).toBe(0);
    const during = inboxVM(o.s, "2026-11-14", o.fresh);
    expect(during.groups.map((g) => [g.title, g.rows.map((r) => r.label)])).toEqual([["New",
      ["Unread. New: Duncan River, Region 4, Nov 14. No fishing"]]]);
    const next = inboxVM(o.s, "2026-11-15");
    expect(next.groups.map((g) => [g.title, g.rows.map((r) => r.label)])).toEqual([["Earlier",
      ["Posted: Duncan River, Region 4, Nov 14. No fishing"]]]);
    expect(next.unread).toBe(0);
  });

  it("Earlier is the last 30 days and at most 20 rows; New is never cut", () => {
    const many = Array.from({ length: 25 }, (_, n) => row({ id: `is-${String(n).padStart(2, "0")}`, water: `Creek ${n}`, from: `2026-11-${String(n + 1).padStart(2, "0")}`,
      firstSeen: `2026-11-${String(n + 1).padStart(2, "0")}T12:00:00Z` }));
    const LM = links(Object.fromEntries(many.map((r, n) => [r.id, [`gnis:${n + 1}`]]))), LO = links({ "is-o": ["gnis:1"] });
    const s = inboxReadAll(read(read(null, feed([]), LM, "2026-10-31"), feed(many), LM, "2026-11-26"));
    const vm = inboxVM(s, "2026-11-26");
    expect(vm.groups.map((g) => [g.title, g.rows.length])).toEqual([["Earlier", EARLIER_ROWS]]);
    expect(vm.groups[0]!.rows[0]!.id).toBe("is-24");
    // an old one (listed on Oct 2, 31 days ago) is not listed
    const old = inboxReadAll(read(read(null, feed([]), LO, "2026-09-30"), feed([row({ id: "is-o", firstSeen: "2026-10-01T12:00:00Z" })]), LO, "2026-10-02"));
    expect(EARLIER_DAYS).toBe(30);
    expect(inboxVM(old, "2026-11-01").groups.map((g) => g.rows.length)).toEqual([1]);
    expect(inboxVM(old, "2026-11-02").groups).toEqual([]);
    // unread rows are listed whatever their age
    const unread = read(read(null, feed([]), links({}), "2026-09-30"), feed([row({ id: "is-o", firstSeen: "2026-10-01T12:00:00Z" })]), links({}), "2026-10-02");
    expect(inboxVM(unread, "2026-12-30").groups.map((g) => g.title)).toEqual(["New"]);
  });

  it("an update an older app left is migrated once: matched rows read, one not on the map keeps its state, no backlog turns New", () => {
    const item = (o: object) => ({ region: "4", water: "Kaslo River", text: "No fishing", effective: "Nov 1, 2026", from: null, to: null, url: SRC,
      arrived: "new", at: "2026-11-10", waters: ["gnis:1"], read: false, prompted: true, ended: null, ...o });
    const old = JSON.stringify({ format: "inseason-inbox/1", items: [item({ id: "is-1" }), item({ id: "is-2" }),
      item({ id: "is-3", waters: null, prompted: false })] });
    const s = parseInbox(old)!;
    expect(s.items.map((i) => [i.id, i.read])).toEqual([["is-1", true], ["is-2", true], ["is-3", false]]);
    expect([inboxUnread(s), inboxWantsOpen(s), s.rev]).toEqual([1, true, 2]);
    // saved and read again: the same
    expect(parseInbox(inboxText(s))).toEqual(s);
    // a rev 2 history is not migrated again: an unread matched notice stays unread
    const fresh = read(read(null, feed([]), LC, "2026-11-13"), feed([C]), LC, "2026-11-14");
    expect(inboxUnread(parseInbox(inboxText(fresh)))).toBe(1);
  });

  it("data and app updates are rows: none the first time (since install), one when the release or the version changes, said whole", () => {
    const s0 = inboxObserve(null, { release: { id: "r-1", day: "2026-11-10" }, app: "0.8.5" }, "2026-11-22");
    expect([s0.events, s0.base]).toEqual([undefined, { release: "r-1", app: "0.8.5" }]);
    // nothing moved: the same history back
    expect(inboxObserve(s0, { release: { id: "r-1", day: "2026-11-10" }, app: "0.8.5" }, "2026-11-23")).toBe(s0);
    const s1 = inboxObserve(s0, { release: { id: "r-2", day: "2026-11-20", changed: 12, changedFrom: "r-1" }, app: "0.9.0" }, "2026-11-22");
    expect(inboxUnread(s1)).toBe(2);
    const vm = inboxVM(s1, "2026-11-22");
    expect(vm.groups.map((g) => [g.title, g.rows.map((r) => [r.kind, r.tag, r.water, r.date, r.text, r.label])])).toEqual([["New", [
      ["app", "App update", "Updated to 0.9.0", "Nov 22", "", "Unread. App update: Updated to 0.9.0"],
      ["data", "Data update", "Regulations data updated Nov 20", "", "12 waters changed",
       "Unread. Data update: Regulations data updated Nov 20. 12 waters changed"]]]]);
    expect([inboxEventKind(s1, "app:0.9.0"), inboxEventKind(s1, "data:r-2"), inboxEventKind(s1, "is-a")]).toEqual(["app", "data", null]);
    // a release that does not say how many changed says nothing of it; one water is "1 water changed"
    const s2 = inboxObserve(s1, { release: { id: "r-3", day: null }, app: "0.9.0" }, "2026-11-25");
    expect(inboxVM(s2, "2026-11-25").groups[0]!.rows.find((r) => r.id === "data:r-3")!.label).toBe("Unread. Data update: Regulations data updated Nov 25");
    const s3 = inboxObserve(s2, { release: { id: "r-4", day: "2026-11-26", changed: 1, changedFrom: "r-3" }, app: "0.9.0" }, "2026-11-26");
    expect(inboxVM(s3, "2026-11-26").groups[0]!.rows.find((r) => r.id === "data:r-4")!.text).toBe("1 water changed");
    // opened: read, then Earlier; the saved text reads back
    expect(inboxUnread(inboxReadAll(s3))).toBe(0);
    // a tap reads an update row too (not only a notice)
    expect(inboxUnread(inboxRead(s1, ["app:0.9.0"]))).toBe(1);
    expect(parseInbox(inboxText(s3))).toEqual(s3);
  });
  it("(T1030, owner 2026-11-24 \"Rules only, hide 0\") the row's whole words for a count absent, 0, 1 and many", () => {
    const s0 = inboxObserve(null, { release: { id: "r-1", day: "2026-11-10" }, app: "0.9.1" }, "2026-11-22");
    const row = (changed: number | undefined) => {
      const s = inboxObserve(s0, { release: { id: "r-2", day: "2026-11-20", changed, changedFrom: "r-1" }, app: "0.9.1" }, "2026-11-22");
      const r = inboxVM(s, "2026-11-22").groups.flatMap((g) => g.rows).find((x) => x.id === "data:r-2")!;
      return [s.events!.find((e) => e.id === "data:r-2")!.changed, r.text, r.label];
    };
    expect([row(undefined), row(0), row(1), row(37)]).toEqual([
      [null, "", "Unread. Data update: Regulations data updated Nov 20"],
      // the history keeps the 0 the release stated (a true answer); only the words leave it out
      [0, "", "Unread. Data update: Regulations data updated Nov 20"],
      [1, "1 water changed", "Unread. Data update: Regulations data updated Nov 20. 1 water changed"],
      [37, "37 waters changed", "Unread. Data update: Regulations data updated Nov 20. 37 waters changed"]]);
    expect([INBOX_WORDS.changed(null), INBOX_WORDS.changed(0), INBOX_WORDS.changed(1), INBOX_WORDS.changed(2)])
      .toEqual(["", "", "1 water changed", "2 waters changed"]);
  });
  it("(T1030) the count is said only when it was taken against the release this device held before", () => {
    const s0 = inboxObserve(null, { release: { id: "r-1", day: "2026-11-10" }, app: "0.9.1" }, "2026-11-22");
    const text = (s: ReturnType<typeof inboxObserve>, id: string) =>
      inboxVM(s, "2026-11-30").groups.flatMap((g) => g.rows).find((r) => r.id === id)!.label;
    // counted against r-1, the release held: said whole
    expect(text(inboxObserve(s0, { release: { id: "r-2", day: "2026-11-20", changed: 4, changedFrom: "r-1" }, app: "0.9.1" }, "2026-11-22"), "data:r-2"))
      .toBe("Unread. Data update: Regulations data updated Nov 20. 4 waters changed");
    // counted against a release this device never held (it skipped it, or it never went out): nothing of it
    expect(text(inboxObserve(s0, { release: { id: "r-3", day: "2026-11-20", changed: 4, changedFrom: "r-2" }, app: "0.9.1" }, "2026-11-22"), "data:r-3"))
      .toBe("Unread. Data update: Regulations data updated Nov 20");
    // a count that names no release it was taken against: nothing of it
    expect(text(inboxObserve(s0, { release: { id: "r-4", day: "2026-11-20", changed: 4 }, app: "0.9.1" }, "2026-11-22"), "data:r-4"))
      .toBe("Unread. Data update: Regulations data updated Nov 20");
  });

  it("an upgraded install that had no update record records one now: no row for the update it just took", () => {
    const old = parseInbox(JSON.stringify({ format: "inseason-inbox/1", items: [] }))!;
    const s = inboxObserve(old, { release: { id: "r-9", day: "2026-11-20" }, app: "0.9.0" }, "2026-11-22");
    expect([s.events, s.base]).toEqual([undefined, { release: "r-9", app: "0.9.0" }]);
  });

  it("an update row made before any notice was met does not stop the first read starting quiet", () => {
    const e = inboxObserve(null, { release: { id: "r-1", day: null }, app: "0.9.0" }, "2026-11-22");
    expect(read(e, feed([A, B]), L, "2026-11-22").items).toEqual([]);
  });

  it("(review) a notice met in effect stays quiet when its water's match is lost later: never a New row, never the auto-open", () => {
    const s0 = read(null, feed([A]), links({ "is-a": ["gnis:1"] }), "2026-11-13");
    // the release no longer holds the water / the id was remapped / the link dropped for a poll
    const s1 = read(s0, feed([A]), links({}), "2026-11-14");
    expect([s1.items, inboxUnread(s1), inboxWantsOpen(s1)]).toEqual([[], 0, false]);
    // and when the match comes back: still nothing
    expect(read(s1, feed([A]), links({ "is-a": ["gnis:1"] }), "2026-11-15").items).toEqual([]);
  });

  it("(review) a published day that is not a day is reported and not stored: the saved history stays readable", () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    try {
      const s0 = inboxObserve(null, { release: { id: "r-1", day: "2026-11-10" }, app: "0.8.5" }, "2026-11-22");
      const s1 = inboxObserve(s0, { release: { id: "r-2", day: "yesterday" }, app: "0.8.5" }, "2026-11-23");
      expect(s1.events!.map((e) => [e.id, e.at])).toEqual([["data:r-2", "2026-11-23"]]);
      expect(parseInbox(inboxText(s1))).toEqual(s1);
      expect(seen.map(String)).toEqual(['Error: in-season inbox: the data release states a published day that is not a date ("yesterday"); today is used']);
    } finally { undo(); }
  });
});

describe("(T1167) an upcoming notice in the inbox: listed as upcoming with its dates, never opening the bell by itself", () => {
  // the production Okanagan row (effective July 30, 2026; its text's range Jul 30–Sep 15), not on the map yet, met on a
  // device that already has a history
  const OK = row({ id: "is-2fa458fef3c3", region: "8", water: "Okanagan River", effective: "July 30, 2026", from: "2026-07-30",
                   change: "No fishing July 30 to September 15.", status: "new", firstSeen: "2026-07-20T10:00:00Z",
                   parsed: { kinds: ["closure"], window: { from_month: 7, from_day: 30, to_month: 9, to_day: 15 } } });
  const A = row({ id: "is-a" });
  const LA = links({ "is-a": ["gnis:1"] });
  const s0 = read(null, feed([A]), LA, "2026-07-01");
  it("the 14 days before: unread, 'Upcoming' with its range, no bell opening; its first day: in force, and then it opens", () => {
    const s1 = read(s0, feed([A, OK]), LA, "2026-07-20");
    expect([inboxUnread(s1), inboxWantsOpen(s1)]).toEqual([1, false]);
    const row1 = inboxVM(s1, "2026-07-20").groups[0]!.rows.find((r) => r.id === OK.id)!;
    expect([row1.tag, row1.date, row1.note, row1.label]).toEqual(["Upcoming", "Jul 30–Sep 15", "Not on the map yet",
      "Unread. Upcoming: Okanagan River, Region 8, Jul 30–Sep 15. Not on the map yet. No fishing July 30 to September 15."]);
    expect(inboxDetail(s1, OK.id, "2026-07-20")).toEqual({ id: OK.id, tag: "Upcoming", head: "Okanagan River · Region 8", dates: "Jul 30–Sep 15",
      text: "No fishing July 30 to September 15.", url: SRC,
      note: "This change starts Jul 30. I have not put this change on the map yet. Read the notice before you fish." });
    // the saved history reads back (the mark is part of it)
    expect(parseInbox(inboxText(s1))).toEqual(s1);
    const s2 = read(s1, feed([A, OK]), LA, "2026-07-30");
    expect([s2.items.find((i) => i.id === OK.id)!.upcoming, inboxWantsOpen(s2), inboxVM(s2, "2026-07-30").groups[0]!.rows.find((r) => r.id === OK.id)!.tag])
      .toEqual([undefined, true, "New"]);
  });
});

describe("(T1693) the bell tells what changed since this phone last read, and drops nothing that still counts", () => {
  const A = row({ id: "is-a" });
  const H = row({ id: "is-h", water: "Heber Creek", effective: "November 25, 2026", from: "2026-11-25", firstSeen: "2026-11-19T18:00:00Z" });
  const L = links({ "is-a": ["gnis:1"], "is-h": ["gnis:3"] });
  const DATED: InSeasonLinks = { ...L, notices: { ...L.notices, "is-h": { ...L.notices["is-h"]!, to: "2026-12-15" } } };
  const dated = { ...H, to: "2026-12-15" };

  it("a closure posted before the install and starting after it: quiet until its first day, then one unread notice of that day", () => {
    const s0 = read(null, feed([A, dated]), DATED, "2026-11-20");
    expect([s0.items, s0.known, s0.ahead]).toEqual([[], ["is-a"], ["is-h"]]);
    const s1 = read(parseInbox(inboxText(s0)), feed([A, dated]), DATED, "2026-11-24");
    expect([inboxUnread(s1), s1.ahead]).toEqual([0, ["is-h"]]);
    const s2 = read(s1, feed([A, dated]), DATED, "2026-11-25");   // MUTATION PIN: 0 unread, for ever
    expect([inboxVM(s2, "2026-11-25").groups[0]!.rows.map((r) => r.label), s2.known, s2.ahead])
      .toEqual([["Unread. New: Heber Creek, Region 4, Nov 25. No fishing"], ["is-a", "is-h"], []]);
    expect(inboxUnread(read(inboxReadAll(s2), feed([A, dated]), DATED, "2026-11-26"))).toBe(0);
  });

  it("the same on a phone an older app had already filed it as known: it still comes on its first day", () => {
    const { ahead: _, feedAt: __, ...was } = read(null, feed([A, dated]), DATED, "2026-11-20");
    const s1 = read({ ...was, known: ["is-a", "is-h"] }, feed([A, dated]), DATED, "2026-11-21");
    expect([inboxUnread(s1), s1.known, s1.ahead]).toEqual([0, ["is-a"], ["is-h"]]);
    expect(inboxUnread(read(s1, feed([A, dated]), DATED, "2026-11-25"))).toBe(1);
  });

  it("an amendment older than the install is not news at the second read; one made after the last read is, once", () => {
    const amended = (at: string, effective: string) => row({ id: "is-a", effective, status: "changed",
      previous: { change: "No fishing", effective: "Nov 1, 2026" }, changedAt: at });
    const old = feed([amended("2026-11-10T18:00:00Z", "Nov 5, 2026")]);
    const s0 = read(null, old, L, "2026-11-20");
    const s1 = read(s0, old, L, "2026-11-21");                    // MUTATION PIN: 1 unread "Updated"
    expect(inboxUnread(s1)).toBe(0);
    const s2 = read(s1, feed([amended("2026-11-22T18:00:00Z", "Nov 8, 2026")]), L, "2026-11-22");
    expect([inboxUnread(s2), inboxMark(s2, "is-a")]).toEqual([1, "updated"]);
  });

  it("a notice in effect amended to a day three weeks off: news once, on the day it is listed again", () => {
    const later = row({ id: "is-a", effective: "December 20, 2026", from: "2026-12-20", status: "changed",
      previous: { change: "No fishing", effective: "Nov 1, 2026" }, changedAt: "2026-11-25T18:00:00Z" });
    const LD: InSeasonLinks = { ...L, notices: { ...L.notices, "is-a": { ...L.notices["is-a"]!, to: "2027-01-31" } } };
    const f = feed([{ ...later, to: "2027-01-31" }]);
    let s = read(read(null, feed([A]), L, "2026-11-20"), f, LD, "2026-11-25");
    expect(inboxUnread(s)).toBe(0);
    s = read(s, f, LD, "2026-11-26");
    s = read(s, f, LD, "2026-12-10");                             // MUTATION PIN: 0 unread, for ever
    expect([inboxUnread(s), inboxMark(s, "is-a")]).toEqual([1, "updated"]);
    expect(inboxUnread(read(inboxReadAll(s), f, LD, "2026-12-20"))).toBe(0);
  });

  it("a stamp of the evening is that B.C. day, not the next one", () => {
    const s0 = read(null, feed([]), L, "2026-11-10");
    const s1 = read(s0, feed([row({ id: "is-a", firstSeen: "2026-11-12T01:30:00Z" })]), L, "2026-11-11");
    expect(s1.items[0]!.at).toBe("2026-11-11");
    const s2 = read(s1, feed([], [{ id: "is-a", removedAt: "2026-11-20T01:30:00Z" }]), L, "2026-11-19");
    expect(inboxDetail(s2, "is-a", "2026-11-19")!.note).toBe("This change ended Nov 19.");
  });

  it("a notice in effect that is not on the map stays listed past 30 days and past 20 newer rows, until it ends", () => {
    const none = links({});
    const many = Array.from({ length: 22 }, (_, n) => row({ id: `is-m${String(n).padStart(2, "0")}`, water: `Creek ${n}`, firstSeen: "2026-12-20T18:00:00Z" }));
    const LM = links(Object.fromEntries(many.map((r, n) => [r.id, [`gnis:${n + 10}`]])));
    const s0 = read(read(null, feed([]), none, "2026-10-31"), feed([A]), none, "2026-11-01");
    const s1 = inboxReadAll(read(s0, feed([A, ...many]), LM, "2026-12-20"));
    const rows = inboxVM(s1, "2026-12-20").groups[0]!.rows;
    expect([rows.length, rows.at(-1)!.id, rows.at(-1)!.note]).toEqual([EARLIER_ROWS + 1, "is-a", "Not on the map yet"]);
    const s2 = read(s1, feed(many, [{ id: "is-a", removedAt: "2026-12-20T18:00:00Z" }]), LM, "2026-12-20");
    expect(inboxVM(s2, "2026-12-20").groups[0]!.rows.map((r) => r.id)).not.toContain("is-a");
  });

  it("(T1762) a closure posted long before it starts stays in the bell 30 days from the day this phone listed it, under its own day", () => {
    const early = row({ id: "is-h", water: "Heber Creek", effective: "November 25 to December 15, 2026", from: "2026-11-25", to: "2026-12-15",
      firstSeen: "2026-10-01T18:00:00Z" });
    const s = inboxReadAll(read(read(null, feed([]), DATED, "2026-09-20"), feed([early]), DATED, "2026-11-11"));
    expect([s.items[0]!.at, s.items[0]!.listed]).toEqual(["2026-10-01", "2026-11-11"]);
    const kept = read(parseInbox(inboxText(s)), feed([early]), DATED, "2026-11-12");
    const ids = (day: string) => inboxVM(kept, day).groups.flatMap((g) => g.rows.map((r) => r.id));
    expect([ids("2026-11-12"), ids("2026-12-11"), ids("2026-12-12")]).toEqual([["is-h"], ["is-h"], []]);   // MUTATION PIN: gone on Nov 12
    // 20 newer rows do not push it out while it is the last one listed
    const many = Array.from({ length: 22 }, (_, n) => row({ id: `is-m${String(n).padStart(2, "0")}`, water: `Creek ${n}`, firstSeen: "2026-10-20T18:00:00Z" }));
    const LM = links({ "is-h": ["gnis:3"], ...Object.fromEntries(many.map((r, n) => [r.id, [`gnis:${n + 10}`]])) });
    const busy = read(read(read(null, feed([]), LM, "2026-09-20"), feed(many), LM, "2026-10-20"), feed([...many, early]), LM, "2026-11-11");
    const rows = inboxVM(inboxReadAll(busy), "2026-11-12").groups[0]!.rows;
    expect([rows.length, rows.at(-1)!.id]).toEqual([EARLIER_ROWS, "is-h"]);
    expect(() => parseInbox(JSON.stringify({ ...s, items: [{ ...s.items[0]!, listed: "soon" }] }))).toThrow("in-season inbox: item 0 cannot be read");
  });

  it("(T1762) an amendment starts the count again from the day it is listed", () => {
    const s0 = inboxReadAll(read(read(null, feed([]), L, "2026-09-20"), feed([row({ id: "is-a", firstSeen: "2026-10-01T18:00:00Z" })]), L, "2026-11-11"));
    const Ad = row({ id: "is-a", effective: "Nov 5, 2026", status: "changed", previous: { change: "No fishing", effective: "Nov 1, 2026" },
      changedAt: "2026-11-20T18:00:00Z" });
    const s1 = read(s0, feed([Ad]), L, "2026-11-20");
    expect([s1.items[0]!.arrived, s1.items[0]!.at, s1.items[0]!.listed]).toEqual(["updated", "2026-11-20", undefined]);
  });

  it("a saved last read that cannot be read throws, naming it", () => {
    const s = read(null, feed([A]), L, "2026-11-20");
    expect(() => parseInbox(JSON.stringify({ ...s, feedAt: 5 }))).toThrow("in-season inbox: its last read cannot be read");
  });
});

describe("(T2089) new dates are told, also when the page moved again after them", () => {
  const l = links({ k: ["w-kaslo"], d: ["w-duncan"] });
  const day = (d: string, rows: InSeasonRow[]) => ({ ...feed(rows), fetchedAt: `${d}T18:00:00Z` });
  const was = row({ id: "k", water: "Kaslo River", effective: "July 4 to August 31, 2026", from: "2026-07-04", to: "2026-08-31", status: "unchanged",
                    firstSeen: "2026-07-05T12:00:00Z", changedAt: "2026-07-05T12:00:00Z" });
  const moved: InSeasonRow = { ...was, effective: "July 4 to September 30, 2026", to: "2026-09-30", changedAt: "2026-08-25T12:00:00Z" };
  const other = row({ id: "d", water: "Duncan River", from: "2026-08-20", status: "new", firstSeen: "2026-08-27T12:00:00Z", changedAt: "2026-08-27T12:00:00Z" });
  const start = read(null, day("2026-07-10", [was]), l, "2026-07-10");
  const listed = inboxReadAll(read({ ...start, known: [], feedAt: "2026-07-01T00:00:00Z", dates: {} }, day("2026-07-10", [was]), l, "2026-07-10"));
  const after = (s: InboxState) => read(s, day("2026-08-28", [moved, other]), l, "2026-08-28");

  it("a closure met at the first read, or listed in the bell, is marked Updated; the next read keeps it so", () => {
    expect(listed.items).toHaveLength(1);
    for (const s of [start, listed]) {
      const a = after(parseInbox(inboxText(s))!);
      expect([inboxMark(a, "k"), inboxMark(a, "d"), inboxUnread(a)]).toEqual(["updated", "new", 2]);
      expect(a.items.find((i) => i.id === "k")).toMatchObject({ at: "2026-08-25", ended: null, to: "2026-09-30" });
      const seen = after(inboxReadAll(a));
      expect(inboxUnread(seen)).toBe(0);
    }
  });
  it("one that had ended on the phone is back, marked Updated", () => {
    const ended = read(listed, day("2026-09-02", [was]), l, "2026-09-02");
    expect(ended.items[0]!.ended).not.toBeNull();
    const back = read(ended, day("2026-09-05", [{ ...moved, changedAt: "2026-09-03T12:00:00Z" }, other]), l, "2026-09-05");
    expect(inboxMark(back, "k")).toBe("updated");
  });
  it("told once when the phone opened between the two changes", () => {
    const linked: InSeasonRow = { ...moved, status: "changed", previous: { change: was.change, effective: was.effective } };
    const between = read(start, day("2026-08-26", [linked]), l, "2026-08-26");
    expect(inboxMark(between, "k")).toBe("updated");
    const a = after(inboxReadAll(between));
    expect([inboxMark(a, "k"), inboxMark(a, "d")]).toEqual([null, "new"]);
  });
  it("the same dates are no news: a feed written anew, or the dates put back", () => {
    const again = read(start, day("2026-08-28", [{ ...was, firstSeen: "2026-08-27T12:00:00Z", changedAt: "2026-08-27T12:00:00Z" }]), l, "2026-08-28");
    const put = read(start, day("2026-08-28", [{ ...was, changedAt: "2026-08-27T12:00:00Z" }, other]), l, "2026-08-28");
    expect([inboxMark(again, "k"), inboxMark(put, "k")]).toEqual([null, null]);
  });
  it("moved to a day more than two weeks off: news on the day it is listed", () => {
    const later: InSeasonRow = { ...moved, effective: "October 1 to 31, 2026", from: "2026-10-01", to: "2026-10-31" };
    const off = read(start, day("2026-08-28", [later, other]), l, "2026-08-28");
    expect(inboxMark(off, "k")).toBeNull();
    expect(inboxMark(read(off, day("2026-10-01", [later, other]), l, "2026-10-01"), "k")).not.toBeNull();
  });
  it("a history from before this kept no dates: quiet for what it only met", () => {
    const { dates: _, ...old } = start;
    expect(inboxMark(after(old), "k")).toBeNull();
    expect(() => parseInbox(JSON.stringify({ ...start, dates: { k: 5 } }))).toThrow("last read");
  });
});
