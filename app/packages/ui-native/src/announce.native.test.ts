/** (T1983) A line that has just appeared is said by the app on an iPhone only, after what VoiceOver is saying: Android has the live region. */
import { beforeEach, expect, it, vi } from "vitest";
import * as RN from "react-native";
import { announceAppeared } from "./announce.native";

const said = vi.fn();
vi.mock("react-native", () => ({ Platform: { OS: "ios" }, AccessibilityInfo: { announceForAccessibilityWithOptions: (...a: unknown[]) => said(...a) } }));
beforeEach(() => said.mockClear());

it.each([["ios", [["Couldn’t save.", { queue: true }]]], ["android", []]] as const)("%s", (os, calls) => {
  (RN.Platform as { OS: string }).OS = os;
  announceAppeared("Couldn’t save.");
  expect(said.mock.calls).toEqual(calls);
});
