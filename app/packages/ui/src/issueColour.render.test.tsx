/** (T2125, look-first-visit) The salmon issue stripes ask for their waters only when they are wanted: on the web, once Salmon is pressed. */
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SalmonFacts } from "@app/core";
import type { WaterSource } from "@app/data";

vi.mock("@app/core", async (o) => ({ ...(await o<object>()), salmonIssueItems: () => new Set(["gnis:1"]) }));
const { useIssueColour } = await import("./salmonColour");

it("no water is read until it is wanted; then its sections are the stripe's", async () => {
  const water = vi.fn(async () => ({ sections: ["7", "8"] }));
  const source = { water } as unknown as WaterSource, facts = { payload: {} } as unknown as SalmonFacts;
  const { result, rerender } = renderHook(({ wanted }) => useIssueColour({ source, facts, mapTab: true, wanted }), { initialProps: { wanted: false } });
  await new Promise((r) => setTimeout(r, 20));
  expect([result.current, water.mock.calls.length]).toEqual([null, 0]);
  rerender({ wanted: true });
  await waitFor(() => expect([...result.current!.sections]).toEqual([7, 8]));
});
