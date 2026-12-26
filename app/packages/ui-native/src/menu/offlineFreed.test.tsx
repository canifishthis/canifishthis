/**
 * (T1696) A phone's Offline maps after an area of satellite is removed: its pictures stay on the phone until freeing ends,
 * so the folders are read again then, and "Storage used" goes down with the page still open.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { KeptImagery, PhoneStorage } from "@app/core";
import type { ReleaseLoader } from "@app/data/release";

const MB = 1_000_000;
const phone = vi.hoisted(() => ({ total: 0, reads: 0 }));
vi.mock("@app/data/release/storage", () => ({ readPhoneStorage: (): PhoneStorage => {
  phone.reads += 1;
  return { total: phone.total, regs: 0, tiles: 0, basemap: 0, pictures: 0, book: 0, runTiming: 0, gauges: 0, mapCache: 0, satellite: phone.total, charts: 0 };
} }));
import { useOfflineMaps } from "@app/ui";
import { LIGHT } from "../theme";
import { OfflinePage } from "./OfflinePage";

const loader = { manifest: { files: {}, tiles: {} } } as unknown as ReleaseLoader;
function Page({ imagery }: { imagery: KeptImagery }) {
  const c = useOfflineMaps({ loader, open: true, platform: "phone", imagery });
  return c && <OfflinePage c={c} palette={LIGHT} />;
}
const total = () => screen.getByTestId("offline-total").textContent;
afterEach(cleanup);

it("reads the folders again when freeing has ended, not only when the row goes", async () => {
  phone.total = 600 * MB;
  const act = () => {};
  const { rerender } = render(<Page imagery={{ act, freed: 0, regions: [{ id: "a", name: "River A", bytes: 200 * MB, state: "kept" }] }} />);
  await waitFor(() => expect(total()).toBe("Storage used600.0 MB"));
  rerender(<Page imagery={{ act, freed: 0, regions: [] }} />);   // the row is gone, its pictures are not yet
  await waitFor(() => expect(phone.reads).toBe(2));
  expect(total()).toBe("Storage used600.0 MB");
  phone.total = 400 * MB;
  rerender(<Page imagery={{ act, freed: 1, regions: [] }} />);
  await waitFor(() => expect(total()).toBe("Storage used400.0 MB"));
});
