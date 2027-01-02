/** The box's Try again: it waits long enough to be seen, and leaves no timer behind a page that is gone (one ended after a test's window and failed the run). */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SYNC_MIN_CHECK_MS } from "@app/ui";
import { LIGHT } from "../theme";
import { OldListsBox } from "./OldListsBox";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const box = (onRetry: () => Promise<void>) => render(<OldListsBox id="box" words={{ head: "Head", note: "Note" }} web={[]} salmonFailed={false} onRetry={onRetry} palette={LIGHT} />);
const busy = () => screen.getByTestId("box-retry").getAttribute("aria-busy") === "true";

it("busy for its short wait, then pressed again it asks again", async () => {
  const ask = vi.fn(async () => {});
  box(ask);
  fireEvent.click(screen.getByTestId("box-retry"));
  const during = busy();
  await act(async () => { await vi.advanceTimersByTimeAsync(SYNC_MIN_CHECK_MS); });
  const after = busy();
  fireEvent.click(screen.getByTestId("box-retry"));
  expect([during, after, ask.mock.calls.length]).toEqual([true, false, 2]);
});

it("the page gone while it waits: no timer is left", () => {
  const r = box(async () => {}), before = vi.getTimerCount();
  fireEvent.click(screen.getByTestId("box-retry"));
  const during = vi.getTimerCount();
  r.unmount();
  expect([during > before, vi.getTimerCount()]).toEqual([true, before]);
});
