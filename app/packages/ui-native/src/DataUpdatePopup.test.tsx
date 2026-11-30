/** (T1330) The downloaded-data popup draws core's sentence whole and its two buttons; closed, it draws nothing. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { dataUpdatePopupVM } from "@app/core";
import { DataUpdatePopup } from "./DataUpdatePopup";
import { LIGHT } from "./theme";

afterEach(cleanup);

describe("<DataUpdatePopup> (T1330)", () => {
  it("the sentence, Apply now and Later; each button says what it is for", () => {
    const said: string[] = [];
    render(<DataUpdatePopup popup={dataUpdatePopupVM({ phase: "ready", target: "r-b" }, null)} palette={LIGHT}
                            onApply={() => said.push("apply")} onDismiss={() => said.push("later")} />);
    expect(screen.getByText("New data has been downloaded.")).toBeTruthy();
    expect(screen.getByTestId("data-update-popup-apply").textContent).toBe("Apply now");
    expect(screen.getByTestId("data-update-popup-later").textContent).toBe("Later");
    fireEvent.click(screen.getByTestId("data-update-popup-apply"));
    fireEvent.click(screen.getByTestId("data-update-popup-later"));
    expect(said).toEqual(["apply", "later"]);
  });

  it("closed (no popup): nothing drawn", () => {
    render(<DataUpdatePopup popup={null} palette={LIGHT} onApply={() => {}} onDismiss={() => {}} />);
    expect(screen.queryByTestId("data-update-popup")).toBeNull();
  });
});
