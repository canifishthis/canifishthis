/** (T1708) A water's page whose data did not come: the words, Try again, asking again by itself, and the wait with no connection. */
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NET_WORDS, loadFailure } from "@app/core";
import { ERROR_LOG, NetContext, type NetState } from "@app/ui";
import { Again, LoadFailed } from "./LoadFailed";
import { OfflineWait } from "./regs/NetWaiting";
import { LIGHT } from "./theme";

afterEach(() => { cleanup(); ERROR_LOG.clear(); });

const FETCH = new Error("https://data.example/geo-1.sqlite.gz: Failed to fetch");
const refusal = () => Object.assign(new Error("this release has no answer for the day"), { name: "RegsStoreError" });
const line = (offline: boolean) => ({ mode: { low: false, why: null, offline }, net: null, setting: "auto", setSetting: () => {} }) as unknown as NetState;

describe("what a page says when its data did not come", () => {
  it("a file that would not download: plain words and asking again; a release that refuses: its own reason, and no asking", () => {
    expect([loadFailure(FETCH, NET_WORDS.part.water), loadFailure(FETCH, NET_WORDS.part.regs), loadFailure(refusal(), NET_WORDS.part.regs)]).toEqual([
      { message: "The app could not load this water", retry: true },
      { message: "The app could not load the regulations", retry: true },
      { message: "this release has no answer for the day", retry: false }]);
  });

  it("draws the words and the button, never the web address, which the error log keeps", () => {
    const again = vi.fn();
    render(<LoadFailed error={FETCH} what={NET_WORDS.part.water} palette={LIGHT} onRetry={again} />);
    expect(document.body.textContent).toBe("⚠The app could not load this waterTry again");
    expect(ERROR_LOG.recent().map((l) => l.slice(6))).toEqual(["this water: https://data.example/geo-1.sqlite.gz: Failed to fetch"]);
    fireEvent.click(screen.getByTestId("water-retry"));
    expect(again).toHaveBeenCalledTimes(1);
    cleanup();
    render(<LoadFailed error={refusal()} what={NET_WORDS.part.water} palette={LIGHT} onRetry={again} />);
    expect(screen.queryByTestId("water-retry")).toBeNull();
  });

  it("asks again by itself when the device comes back online, once; `Again` mounts the view anew", () => {
    let mounts = 0;
    function View({ again }: { again: () => void }) {
      useState(() => { mounts++; return null; });
      return <LoadFailed error={FETCH} what={NET_WORDS.part.water} palette={LIGHT} onRetry={again} />;
    }
    const at = (offline: boolean) => <NetContext.Provider value={line(offline)}><Again>{(again) => <View again={again} />}</Again></NetContext.Provider>;
    const { rerender } = render(at(true));
    const before = mounts;
    act(() => { rerender(at(false)); });
    act(() => { rerender(at(false)); });
    expect(mounts - before).toBe(1);
  });
});

it("a wait with no connection says what it waits for; with one, nothing", () => {
  const at = (offline: boolean) => <NetContext.Provider value={line(offline)}><OfflineWait palette={LIGHT} /></NetContext.Provider>;
  const { rerender } = render(at(true));
  expect(screen.getByTestId("offline-wait").textContent).toBe("Offline. The page loads when you are back online.");
  rerender(at(false));
  expect(screen.queryByTestId("offline-wait")).toBeNull();
});
