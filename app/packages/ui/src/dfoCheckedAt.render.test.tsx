/** (T526) The DFO feed's checked time for the Data line: the feed's run, or its oldest region's last good read (T2083); a missing or unreadable one is REPORTED, not guessed. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import type { SalmonFeedSource } from "@app/data";
import { useDfoCheckedAt } from "./dfoNotice";

// the pick itself (`pickSalmon`) is core's and tested there; here only that More follows it
vi.mock("@app/core", async (orig) => ({ ...(await orig<typeof import("@app/core")>()),
  salmonFeedOf: (f: { fed?: boolean } | null) => (f?.fed ? { at: "x", stale: [] } : null) }));

afterEach(cleanup);
const settle = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });
const src = (f: unknown): SalmonFeedSource => ({ latest: async () => f as never });
function Probe({ source }: { source: SalmonFeedSource | null }) {
  return <p>{String(useDfoCheckedAt(source))}</p>;
}

describe("useDfoCheckedAt", () => {
  it("is the feed's checked time, not reported", async () => {
    const seen: unknown[] = []; const off = setFailureSink((e) => seen.push(e));
    const { container } = render(<Probe source={src({ at: "2026-11-09T12:00:00Z", regions: {} })} />);
    await settle(); off();
    expect(container.textContent).toBe("2026-11-09T12:00:00Z");
    expect(seen).toEqual([]);
  });
  it("(T2083) is the oldest region's last good read, as the map and the water page say it", async () => {
    const region = (used: string) => ({ checked: "2026-11-09T12:00:00Z", used, stale: false, held: null });
    const { container } = render(<Probe source={src({ at: "2026-11-09T12:00:00Z",
      regions: { "1": region("2026-11-09T12:00:00Z"), "2": region("2026-10-28T14:15:00Z") } })} />);
    await settle();
    expect(container.textContent).toBe("2026-10-28T14:15:00.000Z");
  });
  it("is null and REPORTED when no feed was read, or its stamp is not a time", async () => {
    for (const f of [null, { at: "soon" }]) {
      const seen: unknown[] = []; const off = setFailureSink((e) => seen.push(e));
      const { container } = render(<Probe source={src(f)} />);
      await settle(); off();
      expect(container.textContent).toBe("null");
      cleanup();
      expect(seen.length).toBe(1);
    }
  });
});

describe("useDfoCheckedAt with the card's pick (T620 G14)", () => {
  function Probe2({ fed }: { fed: boolean }) {
    return <p>{String(useDfoCheckedAt(src({ at: "2026-11-09T12:00:00Z", regions: {} }), { salmon: async () => ({ fed }) as never }))}</p>;
  }
  it("More says the feed's time when the card shows the feed; nothing when a newer release's own file is what the card shows", async () => {
    const fresh = render(<Probe2 fed />);
    await settle();
    expect(fresh.container.textContent).toBe("2026-11-09T12:00:00Z");
    cleanup();
    const old = render(<Probe2 fed={false} />);
    await settle();
    expect(old.container.textContent).toBe("null");
  });
});

describe("useDfoCheckedAt reads only the salmon head (T808)", () => {
  it("asks the loader for NO regions: the pick needs the head, never a salmon-<r> shard", async () => {
    const asked: unknown[] = [];
    function Probe3() {
      return <p>{String(useDfoCheckedAt(src({ at: "2026-11-09T12:00:00Z", regions: {} }),
        { salmon: async (regions?: readonly string[]) => { asked.push(regions); return { fed: true } as never; } }))}</p>;
    }
    const r = render(<Probe3 />);
    await settle();
    expect(r.container.textContent).toBe("2026-11-09T12:00:00Z");
    expect(asked).toEqual([[]]);
  });
});
