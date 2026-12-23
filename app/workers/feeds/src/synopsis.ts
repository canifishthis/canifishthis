// T1166: THE SYNOPSIS FEED. Once a week the worker starts feeds-synopsis.yml (src/dispatch.ts, the owner's token), which
// compares the province's served book with the tracked pin by each page's TEXT and the PDF's own dates (never the bytes:
// they move daily with no change in the book; pipeline/synopsis_feed.py) and puts its result at CHECK_KEY. Every daily
// run reads that result: a changed book is told once per change, a run that could not read the book is told once per
// week, and a week whose run was refused or never landed a result is told too. Reading the PDF's text needs PyMuPDF, so
// the reading is the workflow's; the worker only schedules and tells (owner 2026-11-05: GitHub is never the scheduler).
import { dispatchOnce, dispatchSteps, OVERDUE_MS, unfinished, type Dispatch, type DispatchEnv } from "./dispatch";
import type { FeedEvent } from "./events";
import type { Store } from "./io";

export const WORKFLOW = "feeds-synopsis.yml";
export const CHECK_KEY = "private/feeds/synopsis/check.json";
export const CHECK_FORMAT = "synopsis-check/2";
/** (T1166, new books) a result the workflow wrote before it read the Province's page: no book years, so it is read as
 *  "no result for this week yet" and this week's run is started (its result replaces it), never as a failed look forever */
export const OLD_FORMAT = "synopsis-check/1";
/** (T1166) how many days before the app's book ends the weekly "no new book yet" reminder starts */
export const REMIND_DAYS = 45;
export const BUTTON = 'GitHub → Actions → "feeds — synopsis check (has the province changed the book?)", with upload: true.';
/** What to do once a change is told: read the pages, adopt the book, then pin it (the next check is quiet again). */
export const afterAChange = (url: string): string =>
  "Read the changed pages RENDERED, not by their text layer (it mixes rows; T1157's method). Nothing in the app changed by itself. " +
  "Once the new book is adopted, pin it so the weekly check is quiet again: python -m pipeline.synopsis_feed pin --pdf <the new book> " +
  `--url ${url}`;

/** What to do with a new book (docs/runbooks/annual-synopsis.md). */
export const NEW_BOOK_STEPS =
  "Nothing in the app changed by itself. Follow docs/runbooks/annual-synopsis.md to bring the new book in. " +
  "Once it is the app's book, pin it so the weekly check is quiet again: python -m pipeline.synopsis_feed pin --pdf <the new book> --url <its address>.";
const MONTH_WORDS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-03-31" → "March 31, 2027" */
export const dayWords = (d: string): string => `${MONTH_WORDS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;

/** The workflow inputs for the week starting `week`. */
export const synopsisInputs = (week: string): Record<string, string> => ({ upload: "true", week });

/** The Monday (UTC, YYYY-MM-DD) of `now`'s week: one check per week, keyed by it. */
export function weekOf(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type Check =
  | { format: string; week: string; checked_at: string; state: "unchanged" | "changed"; summary: string;
      changed_pages: number[]; modified: [string, string]; created: [string, string]; pinned_on: string;
      /** the years each book covers (pinned, served), "2025-2027" */
      book: [string, string];
      /** the years of a NEW book (the served PDF's or one the Province's page links); "" when there is none */
      new_book: string;
      /** the pinned book's last day in force, YYYY-MM-DD */
      valid_to: string;
      /** where the checked book is (the page's link), and where the pinned one was */
      url: string; pinned_url: string;
      /** (T1699) a later book the page's words name with no link read for it; absent or "": none */
      named_book?: string }
  | { format: string; week: string; checked_at: string; state: "error"; error: string };

/** The workflow's result, or throws naming what is wrong (a result of another shape is never read as "unchanged"). */
export function parseCheck(text: string): Check | null {
  let c: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { c = JSON.parse(text); } catch (e) { throw new Error(`${CHECK_KEY} is not JSON: ${String((e as Error)?.message ?? e)}`); }
  const bad = (why: string) => new Error(`${CHECK_KEY} ${why}: ${text.slice(0, 120)}`);
  if (c?.format === OLD_FORMAT) return null;
  if (c?.format !== CHECK_FORMAT) throw bad(`is not ${CHECK_FORMAT}`);
  if (typeof c.week !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(c.week)) throw bad("names no week");
  if (typeof c.checked_at !== "string" || !c.checked_at) throw bad("names no checked_at");
  if (c.state === "error") {
    if (typeof c.error !== "string") throw bad("is an error with no words");
    return c;
  }
  if (c.state !== "unchanged" && c.state !== "changed") throw bad(`has state "${String(c.state)}"`);
  if (typeof c.summary !== "string" || !Array.isArray(c.changed_pages) || !c.changed_pages.every(Number.isInteger) ||
      !Array.isArray(c.modified) || c.modified.length !== 2 || !c.modified.every((d: unknown) => typeof d === "string") ||
      typeof c.pinned_on !== "string" || !c.pinned_on) throw bad("lacks its comparison");
  if (!Array.isArray(c.book) || c.book.length !== 2 || !/^\d{4}-\d{4}$/.test(String(c.book[0])) || typeof c.book[1] !== "string" ||
      typeof c.new_book !== "string" || typeof c.valid_to !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(c.valid_to) ||
      !/^(\d{4}-\d{4})?$/.test(String(c.book[1])) || !/^(\d{4}-\d{4})?$/.test(String(c.new_book)) ||
      typeof c.url !== "string" || !c.url || typeof c.pinned_url !== "string" || !c.pinned_url ||
      (c.named_book !== undefined && !/^(\d{4}-\d{4})?$/.test(String(c.named_book)))) throw bad("lacks its book (years, new book, last day, address)");
  return c;
}

/** The pages of a change in its key: "2,3,4" (all of them; the book has under 100 pages), or "dates" when only they moved. */
const pagesKey = (pages: number[]): string => (pages.length ? pages.join(",") : "dates");

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * One daily look: the events to tell (none on a quiet week). Reads the last result, then, while this week has no
 * result, starts this week's run (once; one more start if it landed nothing after OVERDUE_MS, then `overdue`).
 */
export async function checkSynopsis(env: DispatchEnv, fetch_: Fetch, bucket: { get(k: string): Promise<{ text(): Promise<string> } | null> },
                                    dispatchStore: Store, now: Date): Promise<FeedEvent[]> {
  const o = await bucket.get(CHECK_KEY);
  const check = o ? parseCheck(await o.text()) : null; // null: none yet, or one from before book years (OLD_FORMAT)
  const week = weekOf(now), day = now.toISOString().slice(0, 10), at = now.toISOString();
  // a later week (a hand run's typo) would quiet every look until that date: told as a failed look instead
  if (check && check.week > week) throw new Error(`${CHECK_KEY} is for the week of ${check.week}, after this week (${week}): start the check by hand for this week`);
  const evs: FeedEvent[] = [];
  if (check && check.state !== "error" && check.new_book) {
    evs.push({
      // one message per new book: its years, and again once the PDF itself is the new book (the page may name it first)
      key: `synopsis-new-book:${check.new_book}:${check.book[1] === check.new_book ? "served" : "linked"}`,
      kind: "synopsis",
      at,
      title: `A NEW fishing book is out: ${check.new_book} (the app has the ${check.book[0]} book)`,
      text: `The Province has a new Freshwater Fishing Regulations Synopsis for ${check.new_book}. This is a new book, not an edit of the ${check.book[0]} book. ` +
        `The app's rules come from the ${check.book[0]} book, in force to ${dayWords(check.valid_to)}.\n\n` +
        `The book: ${check.url} (${check.book[1] === check.new_book ? `the PDF there is the ${check.new_book} book`
          : `the Province's page names it, but the PDF there is ${check.book[1] ? `still the ${check.book[1]} book` : "a book that names no years"}; you will hear again when it is the new book`}).\n` +
        `What the check saw: ${check.summary}.\nChecked ${check.checked_at}.\n\n${NEW_BOOK_STEPS}`,
    });
  } else if (check?.state === "changed") {
    evs.push({
      // one message per change of the book: the served book's edit date and the pages it differs on, and (T1699) its address
      // while that is not the pinned one: a move is news of its own, also after an edit already told
      key: `synopsis:${check.modified[1]}:${pagesKey(check.changed_pages)}${check.url !== check.pinned_url ? `:${check.url}` : ""}`,
      kind: "synopsis",
      at,
      title: `The Province edited the ${check.book[0]} fishing book (${check.changed_pages.length ? `${check.changed_pages.length} pages` : check.url !== check.pinned_url ? "a new address" : "its dates"})`,
      text: `${check.summary}.\n\nChecked ${check.checked_at} against the book pinned ${check.pinned_on}.\n\n${afterAChange(check.url)}`,
    });
  } else if (check?.state === "error") {
    evs.push({
      // one message per failed run (a hand run that fails again the same week is told too)
      key: `synopsis-failed:${check.checked_at}`,
      kind: "synopsis",
      at,
      title: "The weekly synopsis check could not read the book",
      text: `${check.error}\n\nChecked ${check.checked_at}. Look at the run in GitHub → Actions, then start it again by hand: ${BUTTON}`,
    });
  }
  // (T1699) the page announces the next book before it links it: told once a month until a link is read, beside the comparison of the book in force
  if (check && check.state !== "error" && check.named_book)
    evs.push({
      key: `synopsis-named:${check.named_book}:${check.week.slice(0, 7)}`,
      kind: "synopsis",
      at,
      title: `The Province's page names a ${check.named_book} fishing book, but no link to it was read`,
      text: `The page names a ${check.named_book} Freshwater Fishing Regulations Synopsis. The check found no link to it, so it still compares the ${check.book[0]} book, as every week.\n\n` +
        `Look at the page. With no link there yet, there is nothing more to do: this email comes again each month until the check reads a link. With a link there, the check cannot read that link: teach it to page_links in pipeline/synopsis_feed.py.\n\nChecked ${check.checked_at}.`,
    });
  // (T1166) no new book yet as the app's book nears its end: told once a week from REMIND_DAYS before, and after it
  if (check && check.state !== "error" && !check.new_book) {
    const left = Math.round((Date.parse(check.valid_to + "T00:00:00Z") - Date.parse(day + "T00:00:00Z")) / 86_400_000);
    if (left <= REMIND_DAYS)
      evs.push({
        key: `synopsis-book-ends:${check.valid_to}:${week}`,
        kind: "synopsis",
        ...(left >= 0 ? { need: "fyi" as const } : {}), // (T1650) nothing to do while the app's book is in force
        at,
        title: left >= 0 ? `No new fishing book yet: the app's ${check.book[0]} book ends ${dayWords(check.valid_to)}`
          : `No new fishing book yet: the app's ${check.book[0]} book ended ${dayWords(check.valid_to)}`,
        text: `The Province's page still links only the ${check.book[0]} book (checked ${check.checked_at}). ` +
          (left >= 0 ? `The app's rules end on ${dayWords(check.valid_to)}, in ${left} ${left === 1 ? "day" : "days"}.`
            : `The app's rules ended on ${dayWords(check.valid_to)}, ${-left} ${left === -1 ? "day" : "days"} ago.`) +
          ` The weekly check emails you when the new book is out.`,
      });
  }
  if (check && check.week >= week) return evs;

  const dispatch: Dispatch = await dispatchOnce(env, fetch_, dispatchStore, WORKFLOW, week, synopsisInputs(week), now,
                                                { redoAfterMs: OVERDUE_MS });
  const steps = dispatchSteps(dispatch, BUTTON, "every day").map((s) => s.text).join("\n");
  const last = check ? `The last result is for the week of ${check.week}.` : "No check has run yet.";
  if (dispatch.state === "no-token")
    evs.push({ key: `synopsis-due:${week}`, kind: "synopsis", at, title: `Start the synopsis check for the week of ${week}`,
               text: `The worker has no GITHUB_DISPATCH_TOKEN, so it cannot start the weekly check. ${last}\n\n${steps}` });
  else if (unfinished(dispatch))
    evs.push({ key: `synopsis-start:${week}:unfinished${dispatch.state === "started" && dispatch.overdue ? ":overdue" : dispatch.state === "failed" ? `:refused:${day}` : ""}`, kind: "synopsis", at,
               title: `The synopsis check for the week of ${week} has not finished`, text: `${last}\n\n${steps}` });
  // a refusal is told once a week: the look runs daily, and the production worker is refused every day until the owner
  // enables the workflow's production target (its error, GitHub's own words, says so)
  else if (dispatch.state === "failed")
    evs.push({ key: `synopsis-start:${week}:refused`, kind: "synopsis", at,
               title: `The synopsis check for the week of ${week} could not be started`, text: `${last}\n\n${steps}` });
  return evs;
}
