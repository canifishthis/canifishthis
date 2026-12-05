/** (T1423) The native "Directions": the phone's own menu. Web keeps today's link (`directions.web.ts`). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActionSheetIOS, Linking } from "react-native";

// react-native-web has no action sheet: a stand-in with the real call shape
vi.mock("react-native", async (orig) => ({ ...(await orig<typeof import("react-native")>()), ActionSheetIOS: { showActionSheetWithOptions: vi.fn() } }));
import { openDirections } from "./directions.native";
import { openDirections as openWeb } from "./directions.web";

afterEach(() => vi.restoreAllMocks());
const P = { lat: 49.25, lon: -123.1 };

describe("openDirections on the phone", () => {
  it("Android: the geo link, so the system lists its own map apps", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await openDirections(P, "android");
    expect(open.mock.calls.map((c) => c[0])).toEqual(["geo:49.25,-123.1?q=49.25,-123.1"]);
  });
  it("iPhone: the action sheet lists only apps that can open, then opens the one tapped", async () => {
    vi.spyOn(Linking, "canOpenURL").mockImplementation(async (u) => u !== "comgooglemaps://");
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const sheet = vi.spyOn(ActionSheetIOS, "showActionSheetWithOptions").mockImplementation((o, cb) => cb(1));
    await openDirections(P, "ios");
    expect(sheet.mock.calls[0]![0]).toMatchObject({ title: "Directions to the parking", message: "Choose a map app.", options: ["Apple Maps", "Waze", "Cancel"], cancelButtonIndex: 2 });
    expect(open.mock.calls.map((c) => c[0])).toEqual(["waze://?ll=49.25,-123.1&navigate=yes"]);
  });
  it("iPhone: Cancel opens nothing; one app opens at once; none opens Apple Maps' web link", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const can = vi.spyOn(Linking, "canOpenURL").mockResolvedValue(true);
    vi.spyOn(ActionSheetIOS, "showActionSheetWithOptions").mockImplementation((o, cb) => cb(3));
    await openDirections(P, "ios");
    expect(open).not.toHaveBeenCalled();
    can.mockImplementation(async (u) => u === "waze://");
    await openDirections(P, "ios");
    can.mockResolvedValue(false);
    await openDirections(P, "ios");
    expect(open.mock.calls.map((c) => c[0])).toEqual(["waze://?ll=49.25,-123.1&navigate=yes", "http://maps.apple.com/?daddr=49.25,-123.1"]);
  });
});

describe("openDirections on the web", () => {
  it("is today's link, unchanged", async () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await openWeb(P);
    expect(open.mock.calls.map((c) => c[0])).toEqual(["https://www.google.com/maps/dir/?api=1&destination=49.25,-123.1"]);
  });
});
