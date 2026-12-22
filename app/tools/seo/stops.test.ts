/**
 * (T1643) A WATER PAGE NEVER GOES OUT WITHOUT ITS RULES. Until 2026-12-22 a question
 * with no answer in 4 s was drawn as "still loading": the first pages of a slow machine had the water's name and no rules, and
 * every check passed.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { makeReleaseSource } from "@app/data/release";
import type { ItemId, WaterSource } from "@app/data";
import { openFixture, TODAY } from "./fixture";
import { listWaterOrds, waterModel } from "./model";
import { PaneRenderer } from "./pane";
import { hasRules } from "./prerender";
import { checkWaterPage } from "./site";

let fx: Awaited<ReturnType<typeof openFixture>>, item: ItemId;
beforeAll(async () => {
  fx = await openFixture();
  for (const ord of await listWaterOrds(fx.store)) { const m = await waterModel(fx.store, ord, TODAY); if (m) { item = m.id as ItemId; break; } }
}, 60_000);

/** the fixture's source, every read of it answered by `answer` */
const answering = (answer: () => Promise<never>): WaterSource =>
  new Proxy(makeReleaseSource(fx.loader), { get: (t, k) => (typeof Reflect.get(t, k) === "function" ? answer : Reflect.get(t, k)) });

describe("a pane is drawn with its rules or the build stops", () => {
  it("a question with no answer in time stops the build, naming the water and the question", async () => {
    const panes = new PaneRenderer({ source: answering(() => new Promise(() => {})), loader: fx.loader, gaps: true }, 50);
    await expect(panes.water(item)).rejects.toThrow(new RegExp(`^seo: ${item} \\(phone, light\\) asked "[^"]+" and had no answer in 0\\.05 s; the build stops$`));
  }, 30_000);
  it("a question that fails stops a real build; the test fixture, which lacks files, is drawn without its rules and refused for that", async () => {
    const source = () => answering(() => Promise.reject(new Error("no such file")));
    await expect(new PaneRenderer({ source: source(), loader: fx.loader }).water(item))
      .rejects.toThrow(new RegExp(`^seo: ${item} \\(phone, light\\) asked "[^"]+" and it failed: no such file; the build stops$`));
    await expect(new PaneRenderer({ source: source(), loader: fx.loader, gaps: true }).water(item))
      .rejects.toThrow(`seo: ${item} (phone, light) was drawn without its rules; the build stops`);
  }, 30_000);
  it("the page's own check: the rules are an element of the page, not their name in the hand-over script", () => {
    expect(hasRules('<div class="r" data-testid="regs-scroll"><p>Open</p></div>')).toBe(true);
    expect(hasRules('<div data-testid="water-frame">Chilko Lake</div><script>d(p,"regs-scroll")</script>')).toBe(false);
    expect(checkWaterPage(`<h1>Chilko Lake</h1><script>d(p,"regs-scroll")</script>`, "https://x.ca")[0]).toBe("the page has no rules on it");
  });
});
