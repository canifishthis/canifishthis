/**
 * T196 — THE PERFORMANCE GATE. A static page must beat the app, so the release fails when a built page, the shared stylesheet
 * or the p95 page exceeds the budget (beside T129's WEB_BUDGET), or when a page ships blocking JavaScript. Sizes are the
 * gzip of what is on disk; the numbers are recorded in `budget.json` next to the pages. The Lighthouse mobile run (LCP, CLS,
 * TBT as INP's lab proxy, Performance, SEO, Accessibility) is `lighthouserc.json`, generated here for the pages that exist,
 * and run by the release job with `lhci autorun` (the CI tool is not a dependency of this workspace).
 */
import { gzipSync } from "node:zlib";

export const BUDGET = {
  /** every HTML page, gzip */ htmlGzipBytes: 30 * 1024,
  /** the 95th-percentile page, gzip (a typical water page is a few KB; this catches a template that bloats them all) */ p95HtmlGzipBytes: 18 * 1024,
  // (T1152, jasij 2027-01-02 "Raise it from 16 to 18 KB") 16 KB until every water page carried its Facts tab: over 204 waters of
  // r-320ad7c78d1a the p95 was 14 842 B without it, 16 993 B with it, 17 219 B with the nearby waters too (about 13.5 KB sent, brotli)
  /** the shared stylesheet, gzip */ cssGzipBytes: 10 * 1024,
  /** the inlined critical CSS, raw */ criticalCssBytes: 2 * 1024,
  /** (T406) one water's share card, PNG (Facebook takes up to 8 MB, X 5 MB; a card is ~30 KB) */ sharePngBytes: 100 * 1024,
  /** (T1039) the gauge page's deferred chart script, gzip: the app's own chart (owner Q183, "~260 KB"); measured 292 KB on
   *  2026-11-23, this leaves ~10 % headroom. Raise it only with the measured figure, in the ticket that grows it.
   *  (T1060, 2026-12-07) 326 580 B on main (macOS zlib), 326 736 B with T1060's held answers and the failure kinds (+156 B);
   *  CI's zlib measured 327 800 B, 120 B over 320 KiB: raised to 330 KiB */ chartJsGzipBytes: 330 * 1024,
  /** lab targets, mobile profile, 4G throttled */ lcpMs: 1800, cls: 0.05, tbtMs: 200, performance: 0.95, seo: 1, accessibility: 0.95,
} as const;

export interface Measured {
  readonly pages: number; readonly largest: { readonly path: string; readonly gzipBytes: number };
  readonly p95GzipBytes: number; readonly cssGzipBytes: number; readonly criticalCssBytes: number;
}

export const gz = (s: string): number => gzipSync(s, { level: 9 }).length;

/** One built page's numbers, taken as it is made (a water page is written out at once, never held: T269). */
export interface PageSize { readonly path: string; readonly gzipBytes: number; readonly blocking: boolean; readonly critical: string }
export const pageSize = (path: string, html: string): PageSize => ({
  path, gzipBytes: gz(html), blocking: blockingScripts(html).length > 0,
  // the inlined critical CSS: the page's own `<style>` (not the app's `<style id="expo-reset">`)
  critical: /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "",
});

/** The pages' sizes, the largest inlined critical CSS, and the largest shared stylesheet (`css`: each one's text). */
export function measure(pages: readonly PageSize[], css: readonly string[]): Measured {
  const sizes = [...pages].sort((a, b) => a.gzipBytes - b.gzipBytes);
  return {
    pages: sizes.length, largest: sizes.length ? { path: sizes.at(-1)!.path, gzipBytes: sizes.at(-1)!.gzipBytes } : { path: "", gzipBytes: 0 },
    p95GzipBytes: sizes.length ? sizes[Math.min(sizes.length - 1, Math.ceil(sizes.length * 0.95) - 1)]!.gzipBytes : 0,
    cssGzipBytes: Math.max(0, ...css.map(gz)), criticalCssBytes: Math.max(0, ...pages.map((p) => Buffer.byteLength(p.critical))),
  };
}

/** A `<script>` that blocks the parser: not JSON-LD, not async, not deferred, not a module. */
export function blockingScripts(html: string): string[] {
  return [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]!)
    // a data block (JSON-LD; (T487) a gauge page's config, application/json) is never run, so it blocks nothing
    .filter((a) => !/type="application\/(ld\+)?json"/.test(a) && !/\b(async|defer)\b/.test(a) && !/type="module"/.test(a));
}

/** What is over budget; [] = within. */
export function checkBudget(m: Measured, pages: readonly PageSize[]): string[] {
  const bad: string[] = [];
  if (m.largest.gzipBytes > BUDGET.htmlGzipBytes) bad.push(`${m.largest.path} is ${m.largest.gzipBytes} B gzip, over ${BUDGET.htmlGzipBytes}`);
  if (m.p95GzipBytes > BUDGET.p95HtmlGzipBytes) bad.push(`p95 page is ${m.p95GzipBytes} B gzip, over ${BUDGET.p95HtmlGzipBytes}`);
  if (m.cssGzipBytes > BUDGET.cssGzipBytes) bad.push(`a shared stylesheet is ${m.cssGzipBytes} B gzip, over ${BUDGET.cssGzipBytes}`);
  if (m.criticalCssBytes > BUDGET.criticalCssBytes) bad.push(`the inlined critical CSS is ${m.criticalCssBytes} B, over ${BUDGET.criticalCssBytes}`);
  for (const p of pages) if (p.blocking) bad.push(`${p.path} ships blocking JavaScript`);
  return bad;
}

/** The Lighthouse CI config for the built pages (mobile, simulated 4G); `urls` are site paths of pages in the dist folder. */
export function lighthouseConfig(urls: readonly string[]): object {
  const err = (n: number) => ["error", { minScore: n }];
  const max = (n: number) => ["error", { maxNumericValue: n }];
  return {
    ci: {
      collect: {
        staticDistDir: ".", url: urls, numberOfRuns: 3,
        settings: { formFactor: "mobile", throttlingMethod: "simulate", throttling: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 } },
      },
      assert: {
        assertions: {
          "categories:performance": err(BUDGET.performance), "categories:seo": err(BUDGET.seo), "categories:accessibility": err(BUDGET.accessibility),
          "largest-contentful-paint": max(BUDGET.lcpMs), "cumulative-layout-shift": max(BUDGET.cls), "total-blocking-time": max(BUDGET.tbtMs),
        },
      },
    },
  };
}

/** (T1039) the gauge chart's script over its budget (`chartJsGzipBytes`), named; [] = within */
export function chartJsProblems(files: ReadonlyMap<string, string>): string[] {
  const out: string[] = [];
  for (const [name, js] of files) {
    if (!/^assets\/gauge-chart\.[0-9a-f]{10}\.js$/.test(name)) continue;
    const n = gz(js);
    if (n > BUDGET.chartJsGzipBytes) out.push(`${name} is ${n} B gzip, over ${BUDGET.chartJsGzipBytes}`);
  }
  return out;
}
