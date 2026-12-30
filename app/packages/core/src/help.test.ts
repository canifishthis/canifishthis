/**
 * (T248) The first-run walkthrough's words and the Help page's content: generated from the legend tokens, so a status, a
 * gear mark, a salmon status, a run state or a sync state added without a help sentence fails here.
 */
import { describe, expect, it } from "vitest";
import { GEAR_LEGEND } from "./method";
import { RUN_STATES } from "./runTiming";
import { SALMON_MAP_STATUSES } from "./salmon";
import { WATER_STATUSES } from "./status";
import { HELP_MAP_KEY, HELP_WORDS, helpFacts, SYNC_KINDS, WALKTHROUGH_VERSION, guideResumeAt, guideSteps, helpVM,
         walkthroughSeen, withGuideAt, withSeen, WALKTHROUGH_WORDS, type GuideStepWords } from "./help";

describe("the walkthrough (T293, T984)", () => {
  it("(T984) five cards that only point and describe: search, the map, the day, the colour mode, you're all set", () => {
    // (T824) was 41 on the phone, then 10; (T842) six; (T984, owner 2026-11-21: "only a walk through not modify the state")
    // five looks at controls the Map tab draws: no step is a move (no `kind`, no `keyboard`, no `optional`)
    const app = guideSteps("app");
    expect(app.map((s) => s.key)).toEqual(["search", "map", "days", "modes", "done"]);
    expect(app.map((s) => s.targets)).toEqual([["search"], ["map"], ["days"], ["modes", "key"], []]);
    for (const s of app) for (const f of ["kind", "keyboard", "optional"]) expect(s, `${s.key}.${f}`).not.toHaveProperty(f);
    for (const k of ["Conditions", "Spots", "Help", "More"]) expect(app.at(-1)!.body).toContain(k);
    for (const s of app) { expect(s.title.length, s.key).toBeGreaterThan(3); expect(s.body.length, s.key).toBeGreaterThan(20); }
    expect(new Set(app.map((s) => s.key)).size).toBe(app.length);
  });
  it("(T2102, owner 2026-12-28) the colours card: its words, and its three lines, two of which say Open", () => {
    const s = guideSteps("app").find((x) => x.key === "modes")!;
    expect([s.title, s.body, s.names, WALKTHROUGH_WORDS.colours]).toEqual([
      "Read the colours", "Tap Key to see all the colours. Switch between game fish and salmon here.", ["Key"],
      { closed: "Closed", own: "Open: its own rules", base: "Open: region rules only" }]);
  });
  it("no card says ring, or that Next does something to the app (a tap, a pick, an open): it only points", () => {
    const all = [...guideSteps("app"), ...guideSteps("web")].flatMap((s) => [s.title, s.body]);
    for (const t of [...all, ...(Object.values(WALKTHROUGH_WORDS) as unknown[]).filter((v): v is string => typeof v === "string")]) {
      expect(t, t).not.toMatch(/\bring(s|ed)?\b/i);
      expect(t, t).not.toMatch(/show me|next (searches|opens|picks)/i);
    }
  });
  it("(T824) one short sentence a card (the first also says how the walk works, the map card says both taps (owner 2026-12-29), the colours card names two controls, the last says where things are)", () => {
    for (const s of [...guideSteps("app"), ...guideSteps("web")]) {
      const sentences = s.body.split(/(?<=[.!?])\s+/);
      expect(sentences.length, s.key).toBeLessThanOrEqual(["map", "search", "modes", "done"].includes(s.key) ? 2 : 1);
      for (const t of sentences) expect(t.split(/\s+/).length, t).toBeLessThanOrEqual(20);
    }
  });
  it("the web's walk is the same walk (T302: spots are the phone app's): its last card names Help alone", () => {
    const web = guideSteps("web"), app = guideSteps("app");
    expect(web.map((s) => s.key)).toEqual(app.map((s) => s.key));
    expect(web.filter((s) => s !== app.find((a) => a.key === s.key)).map((s) => s.key)).toEqual(["done"]);
    expect(web.at(-1)!.body).not.toMatch(/Spots/);
    expect(app.at(-1)!.body).toMatch(/Spots/);
  });
  it("(owner 2026-10-30) everyday words: no app-internal terms, short sentences", () => {
    // (T466) a control named by its own label ("Show rules for this part") is the app's word, not the walk's
    const unnamed = (s: GuideStepWords, t: string) => (s.names ?? []).reduce((x, n) => x.split(n).join(""), t);
    const all = [...guideSteps("app"), ...guideSteps("web")].flatMap((s) => [s.title, unnamed(s, s.body)]);
    for (const t of all) {
      expect(t, t).not.toMatch(/\b(paint|section|part|parts|verdict|feed|donor|release|synopsis|percentile|horizon|basin)\b/i);
      for (const sentence of t.split(/(?<=[.:!?])\s+/)) expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(26);
    }
  });
  it("seen only when the stored text is the current version", () => {
    expect([walkthroughSeen(null), walkthroughSeen(""), walkthroughSeen("walkthrough-2"), walkthroughSeen(WALKTHROUGH_VERSION),
            walkthroughSeen(` ${WALKTHROUGH_VERSION}\n`)]).toEqual([false, false, false, true, true]);
  });
  it("keeps where an unfinished walk was left, one line beside the others, and forgets it", () => {
    const s = withGuideAt(withSeen(null, WALKTHROUGH_VERSION), "answer");
    expect([s, guideResumeAt(s)]).toEqual([`${WALKTHROUGH_VERSION}\nguide-at:${WALKTHROUGH_VERSION}/answer`, "answer"]);
    const moved = withGuideAt(s, "book");
    expect([guideResumeAt(moved), moved.split("\n").length]).toEqual(["book", 2]);
    expect([guideResumeAt(withGuideAt(moved, null)), withGuideAt(moved, null)]).toEqual([null, WALKTHROUGH_VERSION]);
  });
  it("(T842) a step kept by an older walk is not resumed (the 10-step walk's \"answer\" was its step 4): it starts at step 1", () => {
    expect(guideResumeAt("walkthrough-5\nguide-at:answer")).toBeNull();
    expect(guideResumeAt("guide-at:walkthrough-6/answer")).toBeNull();
    // and a new resume line replaces the old one
    expect(withGuideAt("walkthrough-5\nguide-at:answer", "pick")).toBe(`walkthrough-5\nguide-at:${WALKTHROUGH_VERSION}/pick`);
  });
});

describe("the Help page (T248)", () => {
  const rows = helpVM().flatMap((s) => s.rows);
  const keys = rows.map((r) => r.key);

  it("covers every water status, gear mark, salmon status, run state and sync state — no hand-listed set", () => {
    const want = [
      ...WATER_STATUSES.map((s) => `status-${s}`),
      ...GEAR_LEGEND.map((m) => `gear-${m}`),
      ...SALMON_MAP_STATUSES.map((s) => `salmon-${s}`),
      ...RUN_STATES.map((s) => `run-${s}`), "run-none",
      ...SYNC_KINDS.map((k) => `sync-${k}`),
      "tidal", "not-fishing", "age-closed", "bell",
    ];
    for (const k of want) expect(keys, k).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("the owner's list: closed, bait ban, fly only, no access, tidal area are all there, in words", () => {
    const said = (k: string) => rows.find((r) => r.key === k)!.name;
    expect([said("status-closed"), said("gear-bait"), said("gear-fly"), said("status-no_access"), said("tidal"), said("age-closed")])
      .toEqual(["Closed", "Bait ban", "Fly fishing only", "No public access", "Tidal water", "Closed to most anglers 16 and over"]);
  });
  it("(T2123, owner 2026-12-28) the marks have the names the map's Key gives them", () => {
    expect(["gear-fly", "gear-bait", "status-no_access", "not-fishing"].map((k) => rows.find((r) => r.key === k)!.name))
      .toEqual(["Fly fishing only", "Bait ban", "No public access", "Not fishable"]);
  });
  it("every row has a name; no swatch carries a hex colour (tokens only)", () => {
    for (const r of rows) expect(r.name.length, r.key).toBeGreaterThan(1);
    expect(JSON.stringify(helpVM())).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it("(T873, owner 2026-11-18: \"way way to verbose\") a page read in ten seconds: no intro, few short notes, short facts", () => {
    // a note only where the name alone would mislead or leave out what to do: these, word for word
    expect(Object.fromEntries(rows.filter((r) => r.note).map((r) => [r.key, r.note]))).toEqual({
      "status-base": "Only the region's rules apply.",
      "status-no_access": "Regulations still apply; check access first.",
      tidal: "DFO's tidal rules apply here.",
      "run-none": "Not the same as no fish.",
      "sync-stale": "Tap it, or restart the app.",
      "sync-error": "Tap the red mark to retry.",
      bell: "Changes not on the map yet.",
      "fresh-stale": "Refresh before you trust this data.",
      "fresh-unknown": "No date recorded.",
      "fresh-dated": "Map base data: age doesn't matter.",
    });
    expect(HELP_WORDS.facts.app).toEqual(["Regulations, the map and your spots work with no signal.",
                                          "Gauges and weather need a connection.", "Big updates wait for Wi-Fi.",
                                          "To show Zoom buttons, go to More, then Settings, then Display."]);
    expect(HELP_WORDS.facts.web).toEqual(["This page needs a signal. The phone app works without one.",
                                          "To show Zoom buttons, go to More, then Settings, then Display."]);
    for (const t of [...HELP_WORDS.facts.app, ...HELP_WORDS.facts.web]) expect(t.split(/\s+/).length, t).toBeLessThanOrEqual(12);
    // the map's key leads the page; every section title is short
    expect(helpVM().slice(0, HELP_MAP_KEY.length).map((s) => s.key)).toEqual([...HELP_MAP_KEY]);
    for (const s of helpVM()) expect(s.title.split(/\s+/).length, s.title).toBeLessThanOrEqual(5);
    // (T860) one speaker: the app is "I", never "we"
    const all = JSON.stringify([HELP_WORDS, helpVM().map((s) => s.rows.map((r) => [r.name, r.note]))]);
    expect(all).not.toMatch(/\b(we|we're|we've|our|us)\b/i);
  });
  it("(T1292, owner 2026-12-07, pick A) one line on top and section names that say where each is seen, whole", () => {
    expect(HELP_WORDS.intro).toBe("Each map has a Key button. It shows that map's colours. This page shows the main ones.");
    expect(helpVM("web").map((s) => s.title)).toEqual(["Rules map: Game fish", "Rules map: marks and areas", "Rules map: Salmon",
      "Conditions map: Flow and Level", "Facts map: Runs", "The refresh button (on More)", "Data badges (on More)"]);
    expect(helpVM("app").map((s) => s.title)).toEqual(["Rules map: Game fish", "Rules map: marks and areas", "Rules map: Salmon",
      "Conditions map: Flow and Level", "Facts map: Runs", "The refresh button", "The bell", "Data badges (on More)"]);
    // spots are not a web feature: the web page says nothing of them
    expect(JSON.stringify(HELP_WORDS.facts.web)).not.toMatch(/spot/i);
  });
  it("(T1838) the Conditions map's five colours and (T2001) its grey, in its key's order and words", () => {
    const rows = helpVM().find((x) => x.key === "conditions")!.rows;
    expect(rows.map((r) => [r.name, r.swatch])).toEqual([
      ["Very high", { kind: "band", band: "much-above" }], ["High", { kind: "band", band: "above" }],
      ["Normal", { kind: "band", band: "normal" }], ["Low", { kind: "band", band: "below" }],
      ["Very low", { kind: "band", band: "much-below" }], ["No estimate", { kind: "noestimate" }]]);
  });
  it("the sync rows carry the icon's own label, kind for kind", () => {
    const sync = rows.filter((r) => r.swatch.kind === "sync").map((r) => r.swatch.kind === "sync" ? r.swatch.sync.kind : null);
    expect(sync).toEqual([...SYNC_KINDS]);
    expect(Object.keys(HELP_WORDS.sync).sort()).toEqual([...SYNC_KINDS].sort());
  });
  it("no access is drawn dotted and the rest solid, as the map draws them", () => {
    const dotted = rows.filter((r) => r.swatch.kind === "status" && r.swatch.dotted).map((r) => r.key);
    expect(dotted).toEqual(["status-no_access"]);
  });

  it("(T1292) the Zoom buttons line goes where the web map draws its own + / − (a wide window); it stays on a phone-wide one", () => {
    const zoom = "To show Zoom buttons, go to More, then Settings, then Display.";
    expect(helpFacts("web", true)).toEqual(["This page needs a signal. The phone app works without one."]);
    expect(helpFacts("web", false)).toContain(zoom);
    expect(helpFacts("app", false)).toContain(zoom);
  });
});
