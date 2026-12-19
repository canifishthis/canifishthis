/**
 * (T1572) THE `/spot/` PAGE: its script (spotPageEntry.ts bundled with core's reading of the link and the "Get the app" block into one
 * plain file) and its HTML. The page is a static file: no data is loaded, no request is made; the shared spot is in the
 * address's fragment and is drawn in the browser. It is not in the sitemap and says `noindex`: it is a private link, not a page to find.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SPOT_LINK_WORDS as W } from "@app/core";
import { browserSafe } from "./gauges";
import { esc, shell, type Site } from "./html";

const HERE = dirname(fileURLToPath(import.meta.url));

export async function spotPageScript(): Promise<string> {
  const { build: esbuild } = await import("esbuild");
  const r = await esbuild({
    entryPoints: [join(HERE, "spotPageEntry.ts")], absWorkingDir: join(HERE, "../.."),
    bundle: true, minify: true, format: "iife", platform: "browser", target: "es2020", write: false, logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    // core's platform pairs (`engine-imagery`), the web's side, as the app's web build and the chart's bundle resolve them
    resolveExtensions: [".web.ts", ".ts", ".js", ".mjs", ".json"],
  });
  if (r.errors.length) throw new Error(`seo: the spot page's script did not build: ${r.errors.map((e) => e.text).join("; ")}`);
  const js = r.outputFiles[0]!.text;
  browserSafe(js);
  return js;
}

/** The page: a heading and the words for a reader whose script did not run; the script draws the spot into #spot. */
export function spotPageHtml(site: Site, cssHref: string, scriptHref: string): string {
  return shell({ title: `${W.pageTab} — ${site.name}`, description: W.pageTitle, path: "/spot/", cssHref, robots: "noindex,nofollow", getApp: false,
    body: `<div id="spot"><h1>${esc(W.pageTitle)}</h1><noscript><p>${esc(W.noScript)}</p></noscript></div><script src="${esc(scriptHref)}" defer></script>` }, site);
}
