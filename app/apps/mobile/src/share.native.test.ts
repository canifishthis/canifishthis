/** (T385) The phone's share sheet: iOS takes the link as `url`, Android as text; a closed sheet is a choice, not a failure. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const rn = vi.hoisted(() => ({ os: "ios", action: "sharedAction", sheet: [] as unknown[][] }));
vi.mock("react-native", () => ({
  Platform: { get OS() { return rn.os; } },
  Share: { dismissedAction: "dismissedAction", share: async (...a: unknown[]) => { rn.sheet.push(a); return { action: rn.action }; } },
}));
vi.mock("@app/ui", () => ({ slugReader: () => ({ of: async () => null }) }));
import { share } from "./share.native";

const LINK = { url: "https://example.test/water", title: "A water" };

describe("share (native)", () => {
  beforeEach(() => { rn.sheet.length = 0; rn.action = "sharedAction"; });
  it("iPhone: the link goes as a link", async () => {
    rn.os = "ios";
    expect(await share!.send(LINK)).toBe("sent");
    expect(rn.sheet).toEqual([[{ url: LINK.url, title: LINK.title }, { dialogTitle: LINK.title }]]);
  });
  it("Android: the link goes as the message, the one thing its chooser sends", async () => {
    rn.os = "android";
    expect(await share!.send(LINK)).toBe("sent");
    expect(rn.sheet).toEqual([[{ message: LINK.url, title: LINK.title }, { dialogTitle: LINK.title }]]);
  });
  it("a sheet closed without sending says so", async () => {
    rn.action = "dismissedAction";
    expect(await share!.send(LINK)).toBe("dismissed");
  });
});
