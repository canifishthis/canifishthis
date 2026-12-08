// @vitest-environment jsdom
/** (T1282) the held read failure is reported ONCE by the root's mount (the app builds the setting at module scope, before the sink). */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { setFailureSink } from "@app/core";
import { createCrashSetting, CrashSettingRoot, useCrashSetting } from "./crashReport";

afterEach(cleanup);

describe("CrashSettingRoot (T1282)", () => {
  it("an unreadable store: off for the run, the failure reported once after mount, not again on a re-render", () => {
    const bad = new Error("crash setting store unreadable");
    const setting = createCrashSetting({ read: () => { throw bad; }, write: () => {} });   // before any sink
    const seen: unknown[] = [];
    const un = setFailureSink((e) => { seen.push(e); });
    expect(seen).toEqual([]);
    const wrap = ({ children }: { children?: ReactNode }) => createElement(CrashSettingRoot, { setting, children });
    const r = renderHook(() => useCrashSetting(), { wrapper: wrap });
    r.rerender();
    render(createElement(CrashSettingRoot, { setting }));
    un();
    expect(r.result.current!.on).toBe(false);
    expect(seen).toEqual([bad]);
  });
});
