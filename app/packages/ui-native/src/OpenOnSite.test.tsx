/** (T2213) The gauge page's "Open on the website": a button in the phone app, nothing on the website itself, where it opened the same gauge again. */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { OpenOnSite as Native } from "./OpenOnSite.native";
import { OpenOnSite as Web } from "./OpenOnSite.web";
import { LIGHT } from "./theme";

afterEach(cleanup);
const props = { palette: LIGHT, label: "Open on the website", url: "https://canifishthis.ca/gauges/08MH001", testID: "gauge-open-site" };

it("the phone app has the button, the website draws nothing", () => {
  render(<Native {...props} />);
  expect(screen.getByTestId("gauge-open-site").textContent).toBe("Open on the website");
  cleanup();
  expect(render(<Web {...props} />).container.innerHTML).toBe("");
});
