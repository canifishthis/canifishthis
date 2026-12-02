/** (T1365) The rules worker's failure carries its cause; a worker that never started says so. */
import { describe, expect, it } from "vitest";
import { workerFailure } from "./rulesShared";

describe("(T1365) the rules worker's failure says why", () => {
  it("a message with a place keeps both", () =>
    expect(workerFailure({ message: "Uncaught ReferenceError: fflate is not defined", filename: "blob:https://x/1", lineno: 3, colno: 9 }))
      .toBe("the rules worker failed: Uncaught ReferenceError: fflate is not defined (at blob:https://x/1:3:9)"));
  it("a message alone is kept", () =>
    expect(workerFailure({ message: "boom", filename: "", lineno: 0, colno: 0 })).toBe("the rules worker failed: boom"));
  it("an event with nothing in it says that the script did not start, never just 'no message'", () => {
    const s = workerFailure({ message: "", filename: "", lineno: 0, colno: 0 });
    expect(s).toMatch(/^the rules worker failed: no message; the event had no message, file or line, so the worker script did not start or was blocked/);
  });
  it("no message but a place names the place", () =>
    expect(workerFailure({ message: "", filename: "blob:y", lineno: 1, colno: 2 })).toBe("the rules worker failed: no message (at blob:y:1:2)"));
});
