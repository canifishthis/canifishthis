/** (T2087) The photo Android still holds after it ended the app under the camera, as the add page asks for it. */
import { describe, expect, it, vi } from "vitest";

const held = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("expo-image-picker", () => ({ getPendingResultAsync: async () => held.value }));

describe("pendingPhoto (T2087)", () => {
  it("is the photo, or null where none is held or the picker was closed; what the picker says went wrong is thrown", async () => {
    const { pendingPhoto } = await import("./pickPhoto.native");
    const ask = (value: unknown) => { held.value = value; return pendingPhoto(); };
    expect(await ask(null)).toBeNull();
    expect(await ask({ canceled: true, assets: null })).toBeNull();
    expect(await ask({ canceled: false, assets: [{ uri: "file:///cache/a.jpg", mimeType: "image/jpeg" }] }))
      .toEqual({ uri: "file:///cache/a.jpg", mimeType: "image/jpeg", fileName: null });
    await expect(ask({ code: "ERR", message: "no file" })).rejects.toThrow("no file");
  });
});
