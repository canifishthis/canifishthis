// T1166: the weekly synopsis check, worker-started. The worker starts feeds-synopsis.yml once a week, reads its result
// daily, and tells the owner of a changed book (once per change), a check that could not read the book, and a week
// whose run was refused or landed nothing. A result of the wrong shape throws: never read as "unchanged".
import { describe, expect, it } from "vitest";
import { DEFAULT_REF, OVERDUE_MS } from "../src/dispatch";
import { BUTTON, CHECK_KEY, checkSynopsis, parseCheck, weekOf, WORKFLOW } from "../src/synopsis";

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
const unchanged = (week: string) => ({ format: "synopsis-check/1", week, checked_at: `${week}T11:14:00Z`, state: "unchanged",
  summary: "the synopsis is unchanged", changed_pages: [], page_count: [88, 88], modified: ["a", "a"], created: ["c", "c"], pinned_on: "2026-12-16" });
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
      title: "The province changed the fishing synopsis (2 pages)",
      text: "the synopsis changed: changed pages: PDF pp. 2, 3; PDF modified D:20251118135325-08'00' -> D:20260825152610-07'00'.\n\n" +
        "Checked 2026-12-14T11:14:00Z against the book pinned 2026-12-16.\n\n" +
        "Read the changed pages RENDERED, not by their text layer (it mixes rows; T1157's method). Nothing in the app changed by itself. " +
        "Once the new book is adopted, pin it so the weekly check is quiet again: python -m pipeline.synopsis_feed pin --pdf <the new book>.",
    });
    // the same change next week has the same key (the outbox tells a key once)
    const [again] = await checkSynopsis(TOKEN, posts().f, bucket(changed("2026-12-21")), mem(), day(8));
    expect(again!.key).toBe(e!.key);
  });

  it("only the dates moved: said so", async () => {
    const [e] = await checkSynopsis(TOKEN, posts().f, bucket({ ...changed("2026-12-14"), changed_pages: [] }), mem(), day(1));
    expect([e!.key, e!.title]).toEqual(["synopsis:D:20260825152610-07'00':dates", "The province changed the fishing synopsis (its dates)"]);
  });

  it("a check that could not read the book is told once for its week, with the button", async () => {
    const err = { format: "synopsis-check/1", week: "2026-12-14", checked_at: "2026-12-14T11:14:00Z", state: "error",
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
      text: `No check has run yet.\n\nThe worker could not start "feeds-synopsis.yml" (GitHub answered 403: no). It retries every 6 h; or start it by hand:\n${BUTTON}` }]);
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
    for (const [bad, says] of [["{nope", "is not JSON"], [{ ...unchanged("2026-12-14"), format: "x" }, "is not synopsis-check/1"],
                               [{ ...unchanged("2026-12-14"), week: "" }, "names no week"], [{ ...unchanged("2026-12-14"), state: "fine" }, 'has state "fine"'],
                               [{ ...unchanged("2026-12-14"), changed_pages: undefined }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), modified: ["a"] }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), pinned_on: "" }, "lacks its comparison"],
                               [{ ...unchanged("2026-12-14"), checked_at: undefined }, "names no checked_at"]] as const) {
      await expect(checkSynopsis(TOKEN, posts().f, bucket(bad), mem(), MON)).rejects.toThrow(`${CHECK_KEY} ${says}`);
    }
    expect(() => parseCheck(JSON.stringify({ format: "synopsis-check/1", week: "2026-12-14", checked_at: "2026-12-14T11:14:00Z", state: "error" }))).toThrow("is an error with no words");
  });
});
