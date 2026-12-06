/**
 * (T1434) THE DEVELOPER CARD IS A CONTAINER: not one accessible element. As one, iOS folded its children into it: the
 * test bed's accessibility tree held the four tabs and none of the log's rows, so a screen reader could not reach them.
 * (react-native-web draws the same markup either way, so the props the card hands its Pressable are read.)
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { mapChrome } from "@app/map";
import { DEV_WORDS } from "@app/core";
import { LIGHT } from "./theme";

const seen: Record<string, Record<string, unknown>> = {};
vi.mock("./Pressable", () => ({
  Pressable: ({ children, ...p }: Record<string, unknown> & { children?: unknown }) => {
    seen[String(p.testID)] = p;
    return <div>{children as never}</div>;
  },
}));

const { DeveloperCard } = await import("./DeveloperCard");
const { DeveloperModal } = await import("./DeveloperModal");

afterEach(cleanup);

describe("T1434: the Developer card's accessibility", () => {
  it("the card is a container (accessible={false}); its tabs and Close stay elements of their own", () => {
    render(<DeveloperCard palette={LIGHT} chrome={mapChrome("light")} info={{ appBuild: "0.12.0 (build 9)", contact: null }} release={null} onClose={() => {}} />);
    expect(seen["developer-card"]!.accessible).toBe(false);
    expect(seen["developer-tab-updates"]!.accessible).not.toBe(false);
    expect(seen["developer-close"]!.accessible).not.toBe(false);
    // rendered output: the card is named by its title, a header (the card's own label is ignored when it is not an element)
    expect(screen.getByRole("heading").textContent).toBe(DEV_WORDS.title);
  });

  it("the backdrop around the card is not an accessible element either (it would fold the card's children the same way)", () => {
    render(<DeveloperModal open theme="light" palette={LIGHT} info={{ appBuild: "0.12.0 (build 9)", contact: null }} release={null} onClose={() => {}} />);
    expect(seen["developer-backdrop"]!.accessible).toBe(false);
  });
});
