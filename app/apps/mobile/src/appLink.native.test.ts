/**
 * (T1698) THE PHONE'S FIRST LINK AFTER A RESTART: an update restarts the app in the same process, and the phone still answers
 * the link that first started it. It was opened then; the resume note says where the reader is now.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppLinkOpen } from "@app/ui";

const phone = vi.hoisted(() => ({ first: "https://canifishthis.ca/?regs=gnis:5", heard: null as ((e: { url: string }) => void) | null }));
vi.mock("expo", () => ({ requireOptionalNativeModule: () => null }));
vi.mock("react-native", () => ({ Linking: {
  getInitialURL: async () => phone.first,
  addEventListener: (_: string, f: (e: { url: string }) => void) => { phone.heard = f; return { remove() { phone.heard = null; } }; },
} }));
import { onAppLink } from "./appLink.native";

const items = (seen: AppLinkOpen[]) => seen.map((o) => ("item" in o ? o.item : null));
beforeEach(() => { vi.resetModules(); });

describe("the link that started the app", () => {
  it("is opened on a cold start", async () => {
    const seen: AppLinkOpen[] = [];
    const stop = onAppLink((o) => seen.push(o));
    await vi.waitFor(() => expect(items(seen)).toEqual(["gnis:5"]));
    stop();
  });

  it("is not opened again by the app's own restart; a link tapped after it is", async () => {
    const seen: AppLinkOpen[] = [];
    const stop = onAppLink((o) => seen.push(o), { resumed: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(seen).toEqual([]);
    phone.heard!({ url: "https://canifishthis.ca/?regs=gnis:7" });
    await vi.waitFor(() => expect(items(seen)).toEqual(["gnis:7"]));
    stop();
  });
});
