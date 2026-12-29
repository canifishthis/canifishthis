/**
 * The sync state carries HYDAT's notice off the SAME feed-index read the sync icon makes (owner 2026-10-22 late:
 * "similar to bundle changes where the app checks when in service for updates") — re-read on the poll and on a tap,
 * so a notice the publisher writes reaches the reader with no app change. Mounted (jsdom) because it is a hook.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import type { GaugeFeed } from "@app/data";
import type { HydatNotice } from "@app/core";
import { useSync, type SyncState } from "./sync";

afterEach(cleanup);

const DUE = { kind: "hydat", since: "2026-10-22T21:00:00Z", current: "20260717", latest: "20261020",
              action: "scripts/update-hydat.sh" };

function feedOf(index: () => unknown): GaugeFeed {
  return { index: async () => index(), refresh: () => {} } as unknown as GaugeFeed;
}

function Probe({ feed, out }: { feed: GaugeFeed; out: { s?: SyncState } }) {
  out.s = useSync({ feed, release: null });
  return null;
}

const settle = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });

describe("useSync: HYDAT's notice rides the feed-index read", () => {
  it("due, current, an index from before notices, and no feed answer", async () => {
    const got: (HydatNotice | null)[] = [];
    for (const idx of [
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {}, hydat: { release: "20260717", latest: "20261020", stale: true },
        maintenance: [DUE] },
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {}, hydat: { release: "20260717", latest: "20260717", stale: false },
        maintenance: [] },
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {}, hydat: { release: "20260717", latest: "20261020", stale: true } },
      null,
    ]) {
      const out: { s?: SyncState } = {};
      render(<Probe feed={feedOf(() => idx)} out={out} />);
      await settle();
      got.push(out.s!.hydatNotice);
      cleanup();
    }
    expect(got).toEqual(["due", { current: "2026-07-17", feed: "2026-07-17" }, null, null]);
  });

  it("a tap re-reads it: the notice clears once the publisher has caught up", async () => {
    let idx: unknown = { fetchedAt: "2026-10-22T21:00:00Z", stations: {},
                         hydat: { release: "20260717", latest: "20261020", stale: true }, maintenance: [DUE] };
    const out: { s?: SyncState } = {};
    render(<Probe feed={feedOf(() => idx)} out={out} />);
    await settle();
    const before = out.s!.hydatNotice;
    idx = { fetchedAt: "2026-10-22T22:00:00Z", stations: {},
            hydat: { release: "20261020", latest: "20261020", stale: false }, maintenance: [] };
    act(() => out.s!.refresh());
    // a tap shows "checking" for at least SYNC_MIN_CHECK_MS (600 ms)
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    expect([before, out.s!.hydatNotice, out.s!.newRelease]).toEqual(["due", { current: "2026-10-20", feed: "2026-10-20" }, null]);
  });
});

describe("useSync: (T68) the newest forecast run's issue time rides the same read", () => {
  it("a stamp, none held (null), an index from before the field (undefined), and no feed answer (undefined)", async () => {
    const got: (string | null | undefined)[] = [];
    for (const idx of [
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {}, forecastIssuedAt: "2026-10-22T12:53:00" },
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {}, forecastIssuedAt: null },
      { fetchedAt: "2026-10-22T21:00:00Z", stations: {} },
      null,
    ]) {
      const out: { s?: SyncState } = {};
      render(<Probe feed={feedOf(() => idx)} out={out} />);
      await settle();
      got.push(out.s!.forecastIssuedAt);
      cleanup();
    }
    expect(got).toEqual(["2026-10-22T12:53:00", null, undefined, undefined]);
  });
});

describe("useSync: (T2106) the forecasts are as old as the oldest model in use", () => {
  it("the index's oldest model wins over the newest run; without it, or with a wrong type, the newest run as before", async () => {
    const got: (string | null | undefined)[] = [];
    const newest = "2026-12-28T07:00:00-08:00", oldest = "2026-12-24T09:02:00-07:00";
    for (const more of [{ forecastOldestAt: oldest }, {}, { forecastOldestAt: 5 }]) {
      const idx = { fetchedAt: "2026-12-29T01:00:00Z", stations: {}, forecastIssuedAt: newest, ...more };
      const out: { s?: SyncState } = {};
      render(<Probe feed={feedOf(() => idx)} out={out} />);
      await settle();
      got.push(out.s!.forecastIssuedAt);
      cleanup();
    }
    expect(got).toEqual([oldest, newest, newest]);
  });
});

describe("useSync: (T129) the web's boot read answers the first release check", () => {
  const noIndex = feedOf(() => null);              // one feed: its identity is an effect dependency
  function Named({ named, check, out }: { named: string | null; check: () => Promise<string | null>;
                                          out: { s?: SyncState } }) {
    out.s = useSync({ feed: noIndex, release: "r-1", checkRelease: check, named });
    return null;
  }

  it("named: no second manifest request at mount; a tap asks the server, and says a newer release", async () => {
    let asks = 0;
    const check = async () => { asks++; return "r-2"; };
    const out: { s?: SyncState } = {};
    render(<Named named="r-1" check={check} out={out} />);
    await settle();
    expect([asks, out.s!.newRelease]).toEqual([0, null]);
    act(() => out.s!.refresh());
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    expect([asks, out.s!.newRelease]).toEqual([1, "r-2"]);
  });

  it("not named (a phone: its boot opened the held set): the first check asks", async () => {
    let asks = 0;
    const out: { s?: SyncState } = {};
    render(<Named named={null} check={async () => { asks++; return "r-2"; }} out={out} />);
    await settle();
    expect([asks, out.s!.newRelease]).toEqual([1, "r-2"]);
  });
});

describe("useSync: (T2044) newer data that is not in use yet", () => {
  const status = (id: string, o: object = {}) => ({ id, checkedAt: 1, updatedAt: null, error: null, failedAt: null, offline: false, failures: 0, ...o });
  const read = (release: object) => {
    const snap = { checking: false, manual: null, feeds: [status("gauges")], release: { ...status("release"), phase: "current", target: null, targetDate: null, refused: null, progress: null, ...release } } as never;
    const updates = { subscribe: () => () => {}, snapshot: () => snap, onFeedChange: () => () => {} } as never;
    const out: { s?: SyncState } = {};
    function Served() { out.s = useSync({ release: "r-1", updates }); return null; }
    render(<Served />);
    const s = out.s!;
    cleanup();
    return [s.update!.newer, s.sources.map((x) => x.newer), s.failed.length];
  };
  it("the button and the bell are told, also when the failure is the connection's and is not shown", () => {
    expect([read({ newest: false, error: "offline", offline: true }), read({ newest: false, refused: "r-2" }), read({ newest: true }), read({})]).toEqual([
      ["waits", [undefined, true], 0], ["refused", [undefined, true], 0], [null, [undefined, undefined], 0], [null, [undefined, undefined], 0]]);
  });
});
