import { useEffect, useState, type ReactNode } from "react";
import { isTyping } from "../review";
import { useClosed } from "./Locked";
import { failed } from "../failures";
import { api } from "../api";
import type { Ready } from "../types";

/* THE ONE TOP BAR (owner 2026-10-28: "make the tabs easier to switch between"). Every view renders this
   as its first row: the main tabs (short label, a done/total badge, a 1-9 / g+letter key), then — only for
   the active tab — its sub-tabs on a second row. A tab's filters live in a collapsible "Filters" fold
   (`useFold`, open/closed remembered per tab). Navigation is the URL: it sets the hash
   and fires `hashchange`, which App reads, so every old link keeps working. */

export type TabId = "entries" | "dfo" | "tidal" | "sloughs" | "inseason" | "reports";

/* owner 2026-11-09: the DONE queues are off the bar — Tidal (the top tab and the DFO sub-tab) and Entries → "P1 quick
   confirm". Their views and routes stay: a deep link (`#tidal/`, `#p1/`) still opens, with no tab lit. */

/** `domain`: the review domain the tab marks (T325: a closed one — it feeds nothing, ponds — shows "closed") */
interface Tab { id: TabId; label: string; key: string; title: string; hash: string; domain?: string }
const TABS: Tab[] = [
  { id: "entries", label: "Entries", key: "e", hash: "", title: "the synopsis entries queue" },
  { id: "dfo", label: "DFO", key: "d", hash: "dfo/", domain: "dfo", title: "T164: every scraped DFO salmon extent (sub-tab: Cascade)" },
  { id: "sloughs", label: "Sloughs", key: "s", hash: "sloughs/", domain: "sloughs", title: "T55: slough / canal pieces drawn as lakes (sub-tab: small ponds Q154)" },
  { id: "inseason", label: "In-season", key: "i", hash: "inseason/", title: "T230: the provincial in-season changes — where each applies" },
  { id: "reports", label: "Reports", key: "r", hash: "reports/", title: "T237: problem reports and crashes from the live app and from staging, status kept here" },
];

/** the sub-tabs of a main tab; `hash` is the whole target */
const SUBS: Partial<Record<TabId, { id: string; label: string; hash: string; title?: string; domain?: string }[]>> = {
  entries: [
    { id: "queue", label: "Queue", hash: "" },
    { id: "checks", label: "Extents checklist", hash: "checks/",
      title: "T532: every regulation extent (and the DFO places on the same water) as a checklist, water by water" },
  ],
  dfo: [
    { id: "extents", label: "Extents", hash: "dfo/" },
    { id: "cascade", label: "Cascade", hash: "cascade/skeena", title: "T229: which DFO places apply where (map)" },
  ],
  sloughs: [
    { id: "sloughs", label: "Sloughs", hash: "sloughs/" },
    { id: "ponds", label: "Small ponds (Q154)", hash: "sloughs/q154/", domain: "ponds",
      title: "Q154: small unnamed ponds a river runs through — pool (river rules) or real lake?" },
  ],
  reports: [
    { id: "reports", label: "Reports", hash: "reports/", title: "T237: what people wrote" },
    { id: "crashes", label: "Crashes", hash: "reports/crashes", title: "T558: the crash kinds the app sent (read only)" },
  ],
};

/** go to a tab / sub-tab without a reload: the URL changes, App (listening to hashchange) swaps the view */
export function navigate(hash: string) {
  window.history.replaceState(null, "", `${window.location.pathname}${hash ? `#${hash}` : ""}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/* ---- badges: each tab's progress, read once a minute from the same endpoints the views use ---- */
type Badges = Partial<Record<TabId, string>>;
let badges: Badges = {};
let fetchedAt = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export function setBadge(id: TabId, text: string) {
  if (badges[id] === text) return;
  badges = { ...badges, [id]: text };
  emit();
}
// owner 2026-10-30: a queue with nothing left to mark just says "done" (no lock step: the marks are already in the
// curated files by write-through)
const frac = (done?: number, total?: number) =>
  (total == null ? "" : total > 0 && (done ?? 0) >= total ? "done" : `${done ?? 0}/${total}`);
async function j(url: string): Promise<any> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
}
function refreshBadges() {
  if (Date.now() - fetchedAt < 60_000) return;
  fetchedAt = Date.now();
  // owner 2026-10-28: AFTER the first paint and ONE AT A TIME. Fired together on load, seven badge reads held
  // the browser's six connections and the backend's threads, and the open tab's own data waited behind them.
  const jobs: (() => Promise<unknown>)[] = [];
  const read = (url: string, set: (p: any) => void) => jobs.push(() => j(url).then(set).catch(failed(`the tab badge (${url})`)));
  read("/api/regions", (rs: { total: number; by_verify?: Record<string, number> }[]) =>
    setBadge("entries", frac(rs.reduce((n, r) => n + (r.by_verify?.verified ?? 0), 0), rs.reduce((n, r) => n + r.total, 0))));
  read("/api/dfo/progress", (p) => setBadge("dfo", frac(p.all?.done, p.all?.total)));
  read("/api/sloughs/progress", (p) => setBadge("sloughs", frac(p.done, p.total)));
  read("/api/inseason/queue", (q) => setBadge("inseason", frac(q.progress?.matched, q.progress?.total)));
  window.setTimeout(async () => { for (const job of jobs) await job(); }, 1000);
}

/* ---- (T541) WHICH BACKEND THIS IS: its start commit, marks store and write-through, from GET /api/ready, read once a
   minute. A backend started on an older commit (a second run.sh whose backend died on a taken port left the OLD one
   answering) gets a banner: its code, marks store and write-through are that commit's. ---- */
let ready: Ready | null = null;
let readyAt = 0;
function refreshReady() {
  if (Date.now() - readyAt < 60_000) return;
  readyAt = Date.now();
  api.ready().then((r) => { ready = r; emit(); }).catch(failed("the backend's identity (/api/ready)"));
}
const short = (c: string | null) => (c ? c.slice(0, 9) : "?");

function BackendLine() {
  if (!ready) return null;
  const b = ready.backend;
  return (
    <span className="topnav-backend" data-testid="backend-line"
      title={`backend pid ${b.pid}, started on ${b.started_commit ?? "?"}; HEAD now ${b.head_now ?? "?"}; marks ${b.marks_path}`}>
      backend {short(b.started_commit)} · write-through {b.write_through ? "on" : "OFF"} · marks {b.marks_path.split("/").slice(-3).join("/")}
    </span>
  );
}

function BackendBanner() {
  if (!ready) return null;
  const b = ready.backend;
  if (b.head_moved === false) return null;
  return (
    <div className="topnav-row pending-build" role="alert" data-testid="backend-stale">
      {b.head_moved
        ? <>This backend (pid {b.pid}) started on commit {short(b.started_commit)}; the repo is now at {short(b.head_now)}, so it
            may be serving old code. Stop it (Ctrl-C in its terminal) and run <code className="cmd">bash tools/curation-review/run.sh</code> again.</>
        : <>Cannot tell whether this backend (pid {b.pid}) is the repo's current code: {b.git_error ?? "git gave no commit"}.</>}
    </div>
  );
}

export function TopNav({ active, sub, right }: {
  active: TabId;
  /** the active sub-tab's id (see SUBS) */
  sub?: string;
  /** the active view's slim progress, and its Filters toggle — kept on the bar's row */
  right?: ReactNode;
}) {
  const [, tick] = useState(0);
  const closed = useClosed();
  const lockedBadge = (domain?: string) =>
    domain && closed[domain] ? <span className="topnav-badge" data-testid={`locked-${domain}`}>closed</span> : null;
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    refreshBadges();
    refreshReady();
    const t = window.setInterval(refreshReady, 60_000);
    return () => { listeners.delete(l); window.clearInterval(t); };
  }, []);
  useEffect(() => {
    let g = 0; // a pending "g" (go to) press
    const onKey = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const go = (t: Tab) => { navigate(t.hash); ev.preventDefault(); };
      const n = Number(ev.key);
      if (n >= 1 && n <= TABS.length) { go(TABS[n - 1]); g = 0; return; }
      if (ev.key === "g") { g = Date.now(); return; }
      if (g && Date.now() - g < 1500) {
        const t = TABS.find((x) => x.key === ev.key);
        g = 0;
        if (t) go(t);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const subs = SUBS[active];
  return (
    <div className="topnav" data-testid="topnav">
      <div className="topnav-row">
        <div className="mode-tabs" role="tablist">
          {TABS.map((t, i) => (
            <button key={t.id} role="tab" aria-selected={t.id === active} data-testid={`${t.id}-tab`}
              className={`btn small topnav-tab${t.id === active ? " primary" : ""}`}
              title={`${t.title} — key ${i + 1}, or g ${t.key}`}
              onClick={() => navigate(t.hash)}>
              <kbd>{i + 1}</kbd>{t.label}{lockedBadge(t.domain) ?? (badges[t.id] ? <span className="topnav-badge">{badges[t.id]}</span> : null)}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <BackendLine />
        {right}
      </div>
      <BackendBanner />
      {subs && (
        <div className="topnav-row topnav-sub" role="tablist" data-testid="subnav">
          {subs.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === sub} data-testid={s.id === "ponds" ? "ponds-tab" : `sub-${s.id}`}
              className={`btn small topnav-subtab${s.id === sub ? " primary" : ""}`} title={s.title}
              onClick={() => navigate(s.hash)}>{s.label}{lockedBadge(s.domain)}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---- the Filters fold: open/closed remembered per tab (localStorage; per viewer only) ---- */
const foldKey = (tab: string) => (tab === "entries" ? "curation-review.filters-open" : `curation-review.filters-open.${tab}`);
export function useFold(tab: string) {
  const [open, setOpen] = useState(() => {
    try { return window.localStorage.getItem(foldKey(tab)) === "1"; } catch { return false; }
  });
  const toggle = () => setOpen((o) => {
    try { window.localStorage.setItem(foldKey(tab), o ? "0" : "1"); } catch { /* per-viewer only */ }
    return !o;
  });
  return { open, toggle };
}

/** the Filters button; `set` = how many filters are away from their default (so a folded filter is never hidden) */
export function FoldToggle({ fold, set = 0, title }: { fold: { open: boolean; toggle: () => void }; set?: number; title?: string }) {
  return (
    <button type="button" className={`btn small${fold.open ? " primary" : ""}`} data-testid="filters-toggle"
      aria-expanded={fold.open} onClick={fold.toggle} title={title ?? "this tab's filters and options"}>
      Filters{set ? ` (${set})` : ""} {fold.open ? "▴" : "▾"}
    </button>
  );
}
