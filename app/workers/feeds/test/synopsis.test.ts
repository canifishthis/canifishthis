// T1166: the weekly synopsis check, worker-started. The worker starts feeds-synopsis.yml once a week, reads its result
// daily, and tells the owner of a changed book (once per change), a check that could not read the book, and a week
// whose run was refused or landed nothing. A result of the wrong shape throws: never read as "unchanged".
import { describe, expect, it } from "vitest";
import { DEFAULT_REF, OVERDUE_MS } from "../src/dispatch";
import { BUTTON, CHECK_KEY, checkSynopsis, dayWords, parseCheck, REMIND_DAYS, weekOf, WORKFLOW } from "../src/synopsis";

const URL_BEFORE = "https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-recreation/fishing-and-hunting/freshwater-fishing/fishing_synopsis.pdf";

const mem = () => {
  const m = new Map<string, string>();
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, b: string) => void m.set(k, b) };
};
const bucket = (check: object | string | null) => {
  const asked: string[] = [];
  return { asked, get: async (k: string) => { asked.push(k); return check === null ? null : { text: async () => typeof check === "string" ? check : JSON.stringify(check) }; } };
};
const posts = (status = 204) => {
  const calls: { url: string; body: any }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  return { calls, f: async (url: string, init?: RequestInit) => { calls.push({ url, body: JSON.parse(String(init!.body)) }); return new Response(status === 204 ? null : "no", { status }); } };
};
const TOKEN = { GITHUB_DISPATCH_TOKEN: "t" };
// Monday 2026-12-14 11:10 UTC, the cron's time
const MON = new Date("2026-12-14T11:10:00Z");
const day = (n: number) => new Date(MON.getTime() + n * 86_400_000);
const unchanged = (week: string) => ({ format: "synopsis-check/2", week, checked_at: `${week}T11:14:00Z`, state: "unchanged",
  summary: "the synopsis is unchanged", changed_pages: [], page_count: [88, 88], modified: ["a", "a"], created: ["c", "c"], pinned_on: "2026-12-16",
  book: ["2025-2027", "2025-2027"], new_book: "", valid_to: "2027-03-31", url: URL_BEFORE, pinned_url: URL_BEFORE, page_books: ["2025-2027"] });
const changed = (week: string) => ({ ...unchanged(week), state: "changed",
  summary: "the synopsis changed: changed pages: PDF pp. 2, 3; PDF modified D:20251118135325-08'00' -> D:20260825152610-07'00'",
  changed_pages: [2, 3], modified: ["D:20251118135325-08'00'", "D:20260825152610-07'00'"] });

describe("weekOf", () => {
  it("is the Monday of the UTC week", () => {
    expect([weekOf(MON), weekOf(day(6)), weekOf(day(7)), weekOf(new Date("2026-12-13T23:59:00Z")), weekOf(new Date("2027-01-01T00:00:00Z"))])
      .toEqual(["2026-12-14", "2026-12-14", "2026-12-21", "2026-12-07", "2026-12-28"]);
  });
});

describe("checkSynopsis", () => {
  it("no result yet: starts this week's run on the trunk with upload and the week, once, and says nothing", async () => {
    const g = posts(), s = mem(), b = bucket(null);
    expect(await checkSynopsis(TOKEN, g.f, b, s, MON)).toEqual([]);
    expect(b.asked).toEqual([CHECK_KEY]);
    expect(g.calls.map((c) => c.url)).toEqual([`https://api.github.com/repos/canifishthis/canifishthis/actions/workflows/${WORKFLOW}/dispatches`]);
    expect(g.calls[0]!.body).toEqual({ ref: DEFAULT_REF, inputs: { upload: "true", week: "2026-12-14" } });
    await checkSynopsis(TOKEN, g.f, b, s, new Date(MON.getTime() + 3600_000));
    expect(g.calls).toHaveLength(1);
  });

  it("this week's result is in and the book is the pinned one: nothing started, nothing said", async () => {
    const g = posts();
    expect(await checkSynopsis(TOKEN, g.f, bucket(unchanged("2026-12-14")), mem(), day(1))).toEqual([]);
    expect(g.calls).toHaveLength(0);
  });

  it("a new week starts a new run; last week's quiet result says nothing", async () => {
    const g = posts();
    expect(await checkSynopsis(TOKEN, g.f, bucket(unchanged("2026-12-07")), mem(), MON)).toEqual([]);
    expect(g.calls.map((c) => c.body.inputs.week)).toEqual(["2026-12-14"]);
  });

  it("a changed book is told with its pages and what to do, under one key per change", async () => {
    const [e, ...rest] = await checkSynopsis(TOKEN, posts().f, bucket(changed("2026-12-14")), mem(), day(1));
    expect(rest).toEqual([]);
    expect(e).toEqual({
      key: "synopsis:D:20260825152610-07'00':2,3",
      kind: "synopsis",
      at: "2026-12-15T11:10:00.000Z",
      title: "The Province edited the 2025-2027 fishing book (2 pages)",
      text: "the synopsis changed: changed pages: PDF pp. 2, 3; PDF modified D:20251118135325-08'00' -> D:20260825152610-07'00'.\n\n" +
        "Checked 2026-12-14T11:14:00Z against the book pinned 2026-12-16.\n\n" +
        "Read the changed pages RENDERED, not by their text layer (it mixes rows; T1157's method). Nothing in the app changed by itself. " +
        "Once the new book is adopted, pin it so the weekly check is quiet again: python -m pipeline.synopsis_feed pin --pdf <the new book> --url " + URL_BEFORE,
    });
    // the same change next week has the same key (the outbox tells a key once)
    const [again] = await checkSynopsis(TOKEN, posts().f, bucket(changed("2026-12-21")), mem(), day(8));
    expect(again!.key).toBe(e!.key);
  });

  it("(T1699) a book that moves after an edit already told is told again, once per address", async () => {
    const at = async (url: string, n: number) => (await checkSynopsis(TOKEN, posts().f, bucket({ ...changed(weekOf(day(n))), url }), mem(), day(n)))[0]!;
    const NEW = "https://www2.gov.bc.ca/assets/gov/new.pdf";
    const [edit, moved, later] = [await at(URL_BEFORE, 1), await at(NEW, 8), await at(NEW, 15)];
    expect([edit.key, moved.key, later.key]).toEqual(["synopsis:D:20260825152610-07'00':2,3", `synopsis:D:20260825152610-07'00':2,3:${NEW}`, moved.key]);
    expect(moved.text.endsWith(`pin --pdf <the new book> --url ${NEW}`)).toBe(true);
  });

  it("(T1699) the page only names the next book: told once a month, and the book in force is still compared", async () => {
    const evs = await checkSynopsis(TOKEN, posts().f, bucket({ ...changed("2026-12-14"), named_book: "2027-2029" }), mem(), day(1));
    expect(evs.map((e) => e.key)).toEqual(["synopsis:D:20260825152610-07'00':2,3", "synopsis-named:2027-2029:2026-12"]);
    expect([evs[1]!.title, evs[1]!.text]).toEqual(["The Province's page names a 2027-2029 fishing book, but no link to it was read",
      "The page names a 2027-2029 Freshwater Fishing Regulations Synopsis. The check found no link to it, so it still compares the 2025-2027 book, as every week.\n\n" +
      "Look at the page. With no link there yet, there is nothing more to do: this email comes again each month until the check reads a link. With a link there, the check cannot read that link: teach it to page_links in pipeline/synopsis_feed.py.\n\nChecked 2026-12-14T11:14:00Z."]);
    expect(() => parseCheck(JSON.stringify({ ...changed("2026-12-14"), named_book: "soon" }))).toThrow("lacks its book");
  });

  it("(T1699) a new book beside a refused start: the subject says the new book first, never '2 items'", async () => {
    const { compose } = await import("../src/events");
    const evs = await checkSynopsis(TOKEN, posts(403).f, bucket({ ...unchanged("2026-12-07"), new_book: "2027-2029", page_books: ["2025-2027", "2027-2029"] }), mem(), MON);
    const [m] = compose([...evs].reverse(), true);
    expect(m!.subject).toContain("A NEW fishing book is out: 2027-2029 (the app has the 2025-2027 book); The synopsis check for the week of 2026-12-14 could not be started");
  });

  it("only the dates moved: said so", async () => {
    const [e] = await checkSynopsis(TOKEN, posts().f, bucket({ ...changed("2026-12-14"), changed_pages: [] }), mem(), day(1));
    expect([e!.key, e!.title]).toEqual(["synopsis:D:20260825152610-07'00':dates", "The Province edited the 2025-2027 fishing book (its dates)"]);
  });

  it("a check that could not read the book is told once for its week, with the button", async () => {
    const err = { format: "synopsis-check/2", week: "2026-12-14", checked_at: "2026-12-14T11:14:00Z", state: "error",
                  error: "https://www2.gov.bc.ca/… answered HTTP 503" };
    const g = posts();
    const evs = await checkSynopsis(TOKEN, g.f, bucket(err), mem(), day(1));
    expect(evs).toEqual([{ key: "synopsis-failed:2026-12-14T11:14:00Z", kind: "synopsis", at: "2026-12-15T11:10:00.000Z",
      title: "The weekly synopsis check could not read the book",
      text: `https://www2.gov.bc.ca/… answered HTTP 503\n\nChecked 2026-12-14T11:14:00Z. Look at the run in GitHub → Actions, then start it again by hand: ${BUTTON}` }]);
    expect(g.calls).toHaveLength(0);
  });

  it("a run that landed nothing: started once more after OVERDUE_MS, then told it has not finished, twice a week at most", async () => {
    const g = posts(), s = mem(), b = bucket(unchanged("2026-12-07"));
    expect(await checkSynopsis(TOKEN, g.f, b, s, MON)).toEqual([]);
    const second = await checkSynopsis(TOKEN, g.f, b, s, new Date(MON.getTime() + OVERDUE_MS));
    expect(second.map((e) => [e.key, e.title])).toEqual([["synopsis-start:2026-12-14:unfinished", "The synopsis check for the week of 2026-12-14 has not finished"]]);
    expect(second[0]!.text).toMatch(/^The last result is for the week of 2026-12-07\.\n\nThe run the worker started at 2026-12-14T11:10:00.000Z did not finish its work within 6 h, so it started "feeds-synopsis.yml" on main again at /);
    const over = await checkSynopsis(TOKEN, g.f, b, s, day(2));
    expect(over.map((e) => e.key)).toEqual(["synopsis-start:2026-12-14:unfinished:overdue"]);
    expect((await checkSynopsis(TOKEN, g.f, b, s, day(3))).map((e) => e.key)).toEqual(["synopsis-start:2026-12-14:unfinished:overdue"]);
    expect(g.calls).toHaveLength(2);
  });

  it("a refused start is told once a week (the production worker is refused daily); no token: the button, once a week", async () => {
    const s = mem();
    const no = await checkSynopsis(TOKEN, posts(403).f, bucket(null), s, MON);
    expect(no).toEqual([{ key: "synopsis-start:2026-12-14:refused", kind: "synopsis", at: "2026-12-14T11:10:00.000Z",
      title: "The synopsis check for the week of 2026-12-14 could not be started",
      text: `No check has run yet.\n\nThe worker could not start "feeds-synopsis.yml" (GitHub answered 403: no). It tries again every day; or start it by hand:\n${BUTTON}` }]);
    expect((await checkSynopsis(TOKEN, posts(403).f, bucket(null), s, day(1))).map((e) => e.key)).toEqual(["synopsis-start:2026-12-14:refused"]);
    const none = await checkSynopsis({}, posts().f, bucket(null), mem(), MON);
    expect(none).toEqual([{ key: "synopsis-due:2026-12-14", kind: "synopsis", at: "2026-12-14T11:10:00.000Z",
      title: "Start the synopsis check for the week of 2026-12-14",
      text: `The worker has no GITHUB_DISPATCH_TOKEN, so it cannot start the weekly check. No check has run yet.\n\n${BUTTON}` }]);
  });

  it("a result for a later week (a hand run's typo) throws: told as a failed look, never a quiet week", async () => {
    await expect(checkSynopsis(TOKEN, posts().f, bucket(unchanged("2027-12-13")), mem(), MON)).rejects.toThrow(
      `${CHECK_KEY} is for the week of 2027-12-13, after this week (2026-12-14): start the check by hand for this week`);
  });

  it("a result of the wrong shape throws, naming the key; never read as unchanged", async () => {
    for (const [bad, says] of [["{nope", "is not JSON"], [{ ...unchanged("2026-12-14"), format: "x" }, "is not synopsis-check/2"],
                               [{ ...unchanged("2026-12-14"), week: "" }, "names no week"], [{ ...unchanged("2026-12-14"), state: "fine" }, 'has state "fine"'],
                               [{ ...unchanged("2026-12-14"), changed_pages: undefined }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), modified: ["a"] }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), pinned_on: "" }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), checked_at: undefined }, "names no checked_at"],
                               [{ ...unchanged("2026-12-14"), book: ["2025-2027"] }, "lacks its book (years, new book, last day, address)"],
                               [{ ...unchanged("2026-12-14"), new_book: undefined }, "lacks its book (years, new book, last day, address)"],
                               [{ ...unchanged("2026-12-14"), valid_to: "soon" }, "lacks its book (years, new book, last day, address)"]] as const) {
      await expect(checkSynopsis(TOKEN, posts().f, bucket(bad), mem(), MON)).rejects.toThrow(`${CHECK_KEY} ${says}`);
    }
    expect(() => parseCheck(JSON.stringify({ format: "synopsis-check/2", week: "2026-12-14", checked_at: "2026-12-14T11:14:00Z", state: "error" }))).toThrow("is an error with no words");
  });
});

// (T1166) the next book: told as a NEW book (never as an edit), and a weekly reminder while none has come as the app's ends
describe("checkSynopsis: a new book", () => {
  const NEW = "https://www2.gov.bc.ca/assets/gov/fishing_synopsis_2027-2029.pdf";
  const newBook = (week: string) => ({ ...unchanged(week), state: "changed", new_book: "2027-2029", book: ["2025-2027", "2027-2029"], url: NEW,
    page_books: ["2025-2027", "2027-2029"], changed_pages: [1, 2],
    summary: `the synopsis changed: a NEW book is out: 2027-2029 (the pinned book is 2025-2027); the Province's page links the book at a new address: ${NEW}; changed pages: PDF pp. 1, 2` });

  it("is told once, as a new book with its address and what to do, not as an edit", async () => {
    const evs = await checkSynopsis(TOKEN, posts().f, bucket(newBook("2026-12-14")), mem(), day(1));
    expect(evs).toEqual([{
      key: "synopsis-new-book:2027-2029:served",
      kind: "synopsis",
      at: "2026-12-15T11:10:00.000Z",
      title: "A NEW fishing book is out: 2027-2029 (the app has the 2025-2027 book)",
      text: "The Province has a new Freshwater Fishing Regulations Synopsis for 2027-2029. This is a new book, not an edit of the 2025-2027 book. " +
        "The app's rules come from the 2025-2027 book, in force to March 31, 2027.\n\n" +
        `The book: ${NEW} (the PDF there is the 2027-2029 book).\nWhat the check saw: the synopsis changed: a NEW book is out: 2027-2029 (the pinned book is 2025-2027); ` +
        `the Province's page links the book at a new address: ${NEW}; changed pages: PDF pp. 1, 2.\nChecked 2026-12-14T11:14:00Z.\n\n` +
        "Nothing in the app changed by itself. Follow docs/runbooks/annual-synopsis.md to bring the new book in. " +
        "Once it is the app's book, pin it so the weekly check is quiet again: python -m pipeline.synopsis_feed pin --pdf <the new book> --url <its address>.",
    }]);
    // next week: the same key (told once); and no "no new book yet" reminder beside it, even near the end
    const late = new Date("2027-03-22T11:10:00Z");
    expect((await checkSynopsis(TOKEN, posts().f, bucket(newBook(weekOf(late))), mem(), late)).map((e) => e.key)).toEqual(["synopsis-new-book:2027-2029:served"]);
  });

  it("the page names the new book before its PDF is there: told as linked, and told again once the PDF is the new book", async () => {
    const linked = { ...newBook("2026-12-14"), book: ["2025-2027", "2025-2027"], url: URL_BEFORE };
    const [e] = await checkSynopsis(TOKEN, posts().f, bucket(linked), mem(), day(1));
    expect(e!.key).toBe("synopsis-new-book:2027-2029:linked");
    expect(e!.text).toContain(`The book: ${URL_BEFORE} (the Province's page names it, but the PDF there is still the 2025-2027 book; you will hear again when it is the new book).\n`);
  });

  it("a new_book or served years that are not a book span are refused", async () => {
    for (const bad of [{ new_book: "x" }, { book: ["2025-2027", "soon"] }, { pinned_url: "" }])
      await expect(checkSynopsis(TOKEN, posts().f, bucket({ ...unchanged("2026-12-14"), ...bad }), mem(), MON)).rejects.toThrow("lacks its book");
  });

  it("an edit that moved the book to a new address says so in its title", async () => {
    const [e] = await checkSynopsis(TOKEN, posts().f, bucket({ ...unchanged("2026-12-14"), state: "changed", url: NEW, summary: "the synopsis changed: x" }), mem(), day(1));
    expect(e!.title).toBe("The Province edited the 2025-2027 fishing book (a new address)");
  });

  it(`no new book yet: a weekly reminder from ${45} days before the app's book ends, and after it ends`, async () => {
    expect(REMIND_DAYS).toBe(45);
    const at = (iso: string) => new Date(iso + "T11:10:00Z");
    const look = async (iso: string) => checkSynopsis(TOKEN, posts().f, bucket(unchanged(weekOf(at(iso)))), mem(), at(iso));
    expect(await look("2027-02-13")).toEqual([]);   // 46 days before
    expect(await look("2027-02-14")).toEqual([{ key: "synopsis-book-ends:2027-03-31:2027-02-08", kind: "synopsis", need: "fyi", at: "2027-02-14T11:10:00.000Z",
      title: "No new fishing book yet: the app's 2025-2027 book ends March 31, 2027",
      text: "The Province's page still links only the 2025-2027 book (checked 2027-02-08T11:14:00Z). The app's rules end on March 31, 2027, in 45 days. " +
        "The weekly check emails you when the new book is out." }]);
    expect((await look("2027-03-30"))[0]!.text).toContain("in 1 day.");
    const after = await look("2027-04-02");
    expect(after[0]!.need).toBeUndefined();   // (T1650) the app's book is over: his to act on
    expect([after[0]!.key, after[0]!.title]).toEqual(["synopsis-book-ends:2027-03-31:2027-03-29", "No new fishing book yet: the app's 2025-2027 book ended March 31, 2027"]);
    expect(after[0]!.text).toBe("The Province's page still links only the 2025-2027 book (checked 2027-03-29T11:14:00Z). The app's rules ended on March 31, 2027, 2 days ago. " +
      "The weekly check emails you when the new book is out.");
  });

  it("a result from before book years (synopsis-check/1) is read as no result: this week's run is started, nothing told", async () => {
    const g = posts();
    const old = { ...unchanged("2026-12-14"), format: "synopsis-check/1" };
    expect(await checkSynopsis(TOKEN, g.f, bucket(old), mem(), day(1))).toEqual([]);
    expect(g.calls.map((c) => c.body.inputs.week)).toEqual(["2026-12-14"]);
    expect(parseCheck(JSON.stringify(old))).toBeNull();
  });

  it("dayWords", () => {
    expect([dayWords("2027-03-31"), dayWords("2027-01-05")]).toEqual(["March 31, 2027", "January 5, 2027"]);
  });
});
