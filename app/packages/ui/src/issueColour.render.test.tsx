/** (T2125, look-first-visit) The salmon issue stripes ask for their waters only when they are wanted: on the web, once Salmon is pressed. */
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SalmonFacts } from "@app/core";
import type { WaterSource } from "@app/data";

vi.mock("@app/core", async (o) => ({ ...(await o<object>()), salmonIssueItems: () => new Set(["gnis:1"]) }));
const { useIssueColour } = await import("./salmonColour");

it("no water is read until it is wanted; then its sections are the stripe's", async () => {
  const sectionsOfAll = vi.fn(async () => (new Set([7, 8])));
  const source = { sectionsOfAll } as unknown as WaterSource, facts = { payload: {} } as unknown as SalmonFacts;
  const { result, rerender } = renderHook(({ wanted }) => useIssueColour({ source, facts, mapTab: true, wanted }), { initialProps: { wanted: false } });
  await new Promise((r) => setTimeout(r, 20));
  expect([result.current, sectionsOfAll.mock.calls.length]).toEqual([null, 0]);
  rerender({ wanted: true });
  await waitFor(() => expect([...result.current!.sections]).toEqual([7, 8]));
});

it("(T2149) another tab and back reads no water again, and hands the map the same sections", async () => {
  const sectionsOfAll = vi.fn(async () => (new Set([7, 8])));
  const source = { sectionsOfAll } as unknown as WaterSource, facts = { payload: {} } as unknown as SalmonFacts;
  const { result, rerender } = renderHook(({ mapTab }) => useIssueColour({ source, facts, mapTab }), { initialProps: { mapTab: true } });
  await waitFor(() => expect(result.current).not.toBeNull());
  const first = result.current;
  rerender({ mapTab: false });
  expect(result.current).toBeNull();
  rerender({ mapTab: true });
  expect(result.current).toBe(first);
  await new Promise((r) => setTimeout(r, 20));
  expect(sectionsOfAll.mock.calls.length).toBe(1);
});

it("(T2149) a read that failed is asked again by itself: the stripe is not lost for the session", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const sectionsOfAll = vi.fn(async () => (new Set([7]))).mockRejectedValueOnce(new Error("lost"));
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  const source = { sectionsOfAll } as unknown as WaterSource, facts = { payload: {} } as unknown as SalmonFacts;
  const { result } = renderHook(() => useIssueColour({ source, facts, mapTab: true }));
  await waitFor(() => expect(sectionsOfAll).toHaveBeenCalledTimes(1));
  await vi.advanceTimersByTimeAsync(16_000);
  await waitFor(() => expect([...result.current!.sections]).toEqual([7]));
  said.mockRestore(); vi.useRealTimers();
});
