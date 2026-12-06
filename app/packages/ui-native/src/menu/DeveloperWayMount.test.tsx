/**
 * (T1434) WHERE THE DEVELOPER CARD IS MOUNTED: inside the About page. About is a Modal; an iOS Modal that mounts beside a Modal
 * already up is never presented (iPhone test bed 12-06: the long press ran, the card did not show). A Mapbox map draws no ©
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { BackLayerContext, LayoutWidthContext, useBack, useMenu, useRoute } from "@app/ui";
import { LIGHT } from "../theme";
import { MenuContext } from "./MenuContext";
import type { MenuInfo } from "./MenuHost";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), LAB_ON: true }));
vi.mock("../DeveloperModal", () => ({ DeveloperModal: () => <div data-testid="developer-modal-mount" /> }));

const { MenuHost } = await import("./MenuHost");

afterEach(() => cleanup());

const INFO: MenuInfo = { appBuild: "0.12.0 (build 9)", contact: null };

function Host({ out }: { out: { menu?: ReturnType<typeof useMenu> } }) {
  const [route, go] = useRoute();
  const b = useBack(route, go, null);
  const menu = useMenu();
  out.menu = menu;
  return (
    <LayoutWidthContext.Provider value={null}>
      <BackLayerContext.Provider value={b.layers}>
        <MenuContext.Provider value={menu}>
          <MenuHost menu={menu} palette={LIGHT} loader={null} info={INFO} tiles={null} route={route} day={null} />
        </MenuContext.Provider>
      </BackLayerContext.Provider>
    </LayoutWidthContext.Provider>
  );
}

describe("T1434: the Developer card's mount", () => {
  it("is a child of the About page, not a sibling of it", () => {
    const out: { menu?: ReturnType<typeof useMenu> } = {};
    render(<Host out={out} />);
    act(() => { out.menu!.show("about", "more"); });
    expect(screen.getByTestId("menu-page-about").contains(screen.getByTestId("developer-modal-mount"))).toBe(true);
  });
});

describe("T1434: who gets the About long press (AGENTS 34a)", () => {
  it("a phone does, the web does not", async () => {
    expect((await import("./phoneWay.native")).PHONE_DEVELOPER_WAY).toBe(true);
    expect((await import("./phoneWay.web")).PHONE_DEVELOPER_WAY).toBe(false);
  });
});
