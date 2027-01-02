/** (T2171) a clarity answer's photo: one is asked for, a closed picker is none, and it is made small before it goes. */
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ picked: [] as { uri: string }[], asked: [] as unknown[] }));
vi.mock("./pickPhoto", () => ({ pickPhoto: async (...a: unknown[]) => { m.asked.push(a); return m.picked; } }));
vi.mock("@app/data/spots", async (real) => ({ ...(await real<object>()), sentPhoto: async (uri: string) => `small ${uri}` }));

describe("takeClarityPhoto (T2171)", () => {
  it("asks for one photo and makes it small; none when the picker was closed", async () => {
    const { takeClarityPhoto } = await import("./clarityPhoto.native");
    expect(await takeClarityPhoto!("camera")).toBeNull();
    m.picked = [{ uri: "file:///a.jpg" }];
    expect([await takeClarityPhoto!("library"), m.asked]).toEqual(["small file:///a.jpg", [["camera", true], ["library", true]]]);
  });
});
