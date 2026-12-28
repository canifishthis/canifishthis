/**
 * T1458 (owner 2026-12-08, size limits "cm, inches in brackets") A REGULATIONS PAGE UNDER IMPERIAL: every legal number keeps
 * the regulations' own figure, never rounded, with the imperial figure in brackets after it ("within 100 m (328 ft)");
 * a figure the book already brackets ("50 cm (20 in)") is left as the book prints it. Metric: the page as built.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { imperialDeep, type RegsPage } from "@app/core";
import { RegsScreen } from "./RegsScreen";
import vedder1010 from "./fixtures/vedder_1010.json";
import { LIGHT } from "../theme";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(cleanup);
const PAGE = vedder1010 as unknown as RegsPage;
const ADDED = / \((?:\d+(?:\.\d+)?–)?\d+(?:\.\d+)? (?:in|ft|mi|lb|mph)\)/g;

describe("(T1458) the Regulations page under Imperial", () => {
  it("only brackets are added: taking them out gives back the page as built, number for number", () => {
    const imp = imperialDeep(PAGE, "imperial");
    const before = JSON.stringify(PAGE), after = JSON.stringify(imp);
    expect(after).not.toBe(before);
    expect(after.match(ADDED)!.length).toBeGreaterThan(5);
    expect(after.replace(ADDED, "")).toBe(before.replace(ADDED, ""));
    expect(imperialDeep(PAGE, "metric")).toBe(PAGE);
  });

  it("the drawn page says the metric figure first and the imperial one in brackets; the book's own brackets stay", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={imperialDeep(PAGE, "imperial")} palette={LIGHT}
                       actions={{ onSheet() {}, onBook() {} }} onDate={() => {}} />);
    const text = document.body.textContent!;
    expect(text).toContain("50 cm (19.7 in)");
    expect(text).not.toMatch(/\(20 in\) \(/);
    expect(text).toMatch(/\d+ (?:cm|m) \(\d+(?:\.\d+)? (?:in|ft)\)/);
    expect(screen.getAllByText(/cm/).length).toBeGreaterThan(0);
  });
});
