/**
 * (T1434) THE DEVELOPER CARD IS A CONTAINER: not one accessible element. As one, iOS folded its children into it: the
 * test bed's accessibility tree held the four tabs and none of the log's rows, so a screen reader could not reach them.
 * (react-native-web draws the same markup either way, so the props the card hands its Pressable are read.)
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { mapChrome } from "@app/map";
import { LIGHT } from "./theme";

const seen: Record<string, Record<string, unknown>> = {};
vi.mock("./Pressable", () => ({
  Pressable: ({ children, ...p }: Record<string, unknown> & { children?: unknown }) => {
    seen[String(p.testID)] = p;
    return <div>{children as never}</div>;
  },
}));

const { DeveloperCard } = await import("./DeveloperCard");

afterEach(cleanup);

describe("T1434: the Developer card's accessibility", () => {
  it("the card is a container (accessible={false}); its tabs and Close stay elements of their own", () => {
    render(<DeveloperCard palette={LIGHT} chrome={mapChrome("light")} info={{ appBuild: "0.12.0 (build 9)", contact: null }} release={null} onClose={() => {}} />);
    expect(seen["developer-card"]!.accessible).toBe(false);
    expect(seen["developer-tab-updates"]!.accessible).not.toBe(false);
    expect(seen["developer-close"]!.accessible).not.toBe(false);
  });
});
