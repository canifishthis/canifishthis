/**
 * T279 — A RENDER THREAD's work: the water pages the main thread asks for, one at a time — the pane rendered (pane.tsx),
 * the app's document around it (prerender.ts), the page checked (site.ts `checkWaterPage`). The main thread gets the page's
 * HTML, the facts the budget reads of it and its problems back, and at the end this thread's part of the shared stylesheet.
 * (T917) The page is compressed and written by a job thread (jobs.ts), not here: that was 31 % of this thread's time.
 */
import type { MessagePort } from "node:worker_threads";
import type { ItemId } from "@app/data";
import { makeReleaseSource } from "@app/data/release";
import { openReleaseDir } from "@app/data/release/node";
import type { FishImages } from "@app/ui-native";
import { readAppExport } from "./appExport";
import { pinClock } from "./buildClock";
import { pageFacts } from "./compressed";
import { PaneRenderer } from "./pane";
import { appDocument, linkNearby, type AppDocument } from "./prerender";
import { checkWaterPage } from "./site";

export interface ThreadData {
  readonly releaseDir: string; readonly appDir: string; readonly out: string; readonly origin: string;
  /** (T1643) the build's moment (epoch ms): what the app's clock reads on every page, however long the build takes */
  readonly at: number;
  /** the test fixture's release (pane.tsx `PaneInputs.gaps`) */
  readonly gaps: boolean;
  readonly doc: Pick<AppDocument, "critical" | "cssHref" | "preload">;
}
/** `pane`: the water's pane alone, asked before its page's head is known; `page`: the whole page, around `pane` when that was drawn already */
export type ToThread = { t: "pane"; id: string } | { t: "page"; id: string; region: string | null; head: string; file: string; pane?: string }
  | { t: "slugs"; slugs: ReadonlyMap<string, string> } | { t: "css" } | { t: "stop" };

/** @public — loaded by tools/seo/pane-worker.mjs through the module runner (a dynamic load knip cannot follow). */
export async function serve(port: MessagePort, d: ThreadData): Promise<void> {
  pinClock(d.at);
  const loader = openReleaseDir(d.releaseDir), app = readAppExport(d.appDir);
  // (T405) a picture the app requires but its export does not serve is an error, never a pane drawn without it
  (globalThis as { __ciftAsset?: (p: string) => unknown }).__ciftAsset = (p: string) => {
    const a = app.asset(p);
    if (!a) throw new Error(`build-seo: the app export ${d.appDir} serves no ${p} (rebuild the export)`);
    return a;
  };
  const images = await import("../../apps/mobile/src/fishImages.generated");
  const panes = new PaneRenderer({ source: makeReleaseSource(loader), loader,
                                   fishImages: images.FISH_IMAGES as FishImages, gaps: d.gaps });
  let chain = Promise.resolve(), slugs: ReadonlyMap<string, string> = new Map();
  port.on("message", (m: ToThread) => {
    chain = chain.then(async () => {
      if (m.t === "stop") { port.close(); return; }
      if (m.t === "slugs") { slugs = m.slugs; return; }
      if (m.t === "css") { port.postMessage({ t: "css", parts: panes.parts() }); return; }
      try {
        if (m.t === "pane") { port.postMessage({ t: "done", pane: await panes.water(m.id as ItemId) }); return; }
        const html = appDocument(app.template, { ...d.doc, head: m.head, item: m.id, region: m.region, pane: linkNearby(m.pane ?? await panes.water(m.id as ItemId), (i) => slugs.get(i) ?? null) });
        port.postMessage({ t: "done", html, facts: pageFacts(m.file, html), problems: checkWaterPage(html, d.origin) });
      } catch (e) {
        port.postMessage({ t: "done", error: e instanceof Error ? e.stack ?? e.message : String(e) });
      }
    });
  });
  port.postMessage({ t: "ready" });
}
