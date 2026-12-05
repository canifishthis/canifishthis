/** (T723 G9) A refused open is reported and shown. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Linking } from "react-native";
import { setFailureSink } from "@app/core";
import { openLink, setLinkFailedSink } from "./openLink";

afterEach(() => vi.restoreAllMocks());

describe("openLink (T723 G9): a refused open is reported AND shown", () => {
  it("hands the sink the whole line, and still reports", async () => {
    vi.spyOn(Linking, "openURL").mockRejectedValue(new Error("no handler"));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const lines: string[] = [];
    const undo = setLinkFailedSink((l) => lines.push(l));
    const reported: unknown[] = [];
    const unsink = setFailureSink((e) => reported.push(e));
    await openLink("mailto:a@b.ca?subject=x");
    await openLink("https://www2.gov.bc.ca/x.pdf");
    undo(); unsink();
    expect(lines).toEqual(["Could not open an email draft. Is a mail app set up on this phone?", "Could not open www2.gov.bc.ca."]);
    expect(reported).toHaveLength(2);
  });
});
