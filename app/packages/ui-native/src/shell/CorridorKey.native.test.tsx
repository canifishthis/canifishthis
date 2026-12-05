/**
 * (T1411 review) A PHONE'S CORRIDOR KEY ROWS (`./CorridorKey.native.tsx`, imported by its own name: the tests run as the
 * web, whose key draws none). Each row the hook hands is drawn whole, with its ring; none: nothing.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CORRIDOR_WORDS } from "@app/core/corridors";
import type { CorridorsVM } from "../corridors/useCorridors";
import { LIGHT } from "../theme";
import { CorridorKeyGroup } from "./CorridorKey.native";

afterEach(cleanup);

const vm = (key: CorridorsVM["key"]): CorridorsVM => ({ draw: null, heldHere: false, key, noteCamera: () => {} });

describe("(T1411 review) the corridor key rows on a phone", () => {
  it("the kept row and the grey one, whole, in order", () => {
    render(<CorridorKeyGroup palette={LIGHT} corridors={vm([{ kind: "kept", label: CORRIDOR_WORDS.key.past },
                                                             { kind: "pending", label: CORRIDOR_WORDS.key.pending }])} />);
    expect([screen.getByTestId("legend-corridor-kept").textContent, screen.getByTestId("legend-corridor-pending").textContent])
      .toEqual(["Satellite saved: less sharp at this zoom", "Satellite still downloading"]);
  });

  it("no row: nothing drawn", () => {
    render(<CorridorKeyGroup palette={LIGHT} corridors={vm([])} />);
    expect(screen.queryByTestId("legend-corridors")).toBeNull();
  });
});
