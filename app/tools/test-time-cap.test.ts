/** (T1493 step 1) the 60 s cap's rule, and that the logic and render projects set it up and the slow tier does not */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CAP_S, overCap } from "./test-time-cap";

describe("(T1493) the 60 s cap outside the slow tier", () => {
  it("passes a test at or under the cap, fails one over it with the way out", () => {
    expect(CAP_S).toBe(60);
    expect(overCap("t", 59.9)).toBeNull();
    expect(overCap("t", 60)).toBeNull();
    const why = overCap("a slow one", 61.25);
    expect(why).toContain('"a slow one" ran 61.3 s');
    expect(why).toContain("*.slow.test.*");
  });

  it("is a setup file of logic and render, and the slow project takes exactly the *.slow.test.* files", () => {
    const cfg = readFileSync(new URL("../vitest.config.ts", import.meta.url), "utf8");
    expect(cfg.match(/"\.\/tools\/test-time-cap\.ts"/g)?.length).toBe(2);
    expect(cfg).toContain('name: "slow"');
    expect(cfg.match(/exclude: \[\.\.\.configDefaults\.exclude, SLOW\]/g)?.length).toBe(2);
  });
});
