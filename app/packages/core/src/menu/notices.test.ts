/** (T1100) The open-source notices: every row is the lockfile's (generated), the words are whole, the link is ours (rule 33). */
import { describe, expect, it } from "vitest";
import { NOTICES } from "../notices.generated";
import { SITE_ORIGIN } from "../share";
import { NOTICE_LICENCE_NAMES, NOTICE_WORDS, noticesVM } from "./notices";

describe("the open-source notices on the Sources page (T1100)", () => {
  it("says its words whole", () => {
    expect(NOTICE_WORDS.title).toBe("Open-source software and fonts");
    expect(NOTICE_WORDS.intro).toBe("The code and fonts this app is built with. Each one asks us to show its licence.");
    expect([NOTICE_WORDS.licence, NOTICE_WORDS.text, NOTICE_WORDS.textFor("expo")]).toEqual(["Licence", "Licence text", "Licence text for expo"]);
  });
  it("lists every generated package once, with a licence, and opens OUR copy of its text (never a third party's page)", () => {
    const vm = noticesVM();
    expect(vm.rows.map((r) => r.name)).toEqual(NOTICES.map((n) => n.name));
    expect(new Set(vm.rows.map((r) => r.name)).size).toBe(vm.rows.length);
    for (const r of vm.rows) {
      expect(r.licence, r.name).not.toBe("");
      expect(r.url.startsWith(`${SITE_ORIGIN}/licences/`) && r.url.endsWith(".txt"), r.url).toBe(true);
    }
  });
  it("says a two-licence package in plain words, not the raw SPDX", () => {
    expect(noticesVM().rows.find((r) => r.name === "@expo-google-fonts/archivo")!.licence).toBe("MIT licence and SIL Open Font Licence 1.1");
  });
  it("gives every licence in the list a plain name", () => {
    for (const n of NOTICES) expect(NOTICE_LICENCE_NAMES[n.licence], n.name).toBeDefined();
    expect(NOTICE_LICENCE_NAMES["BSD-3-Clause"]).toBe("BSD 3-clause licence");
  });
  it("names the libraries the owner found missing, and the three fonts (T1100)", () => {
    const names = noticesVM().rows.map((r) => r.name);
    for (const n of ["maplibre-gl", "react-native-pdf", "expo", "react-native", "fflate", "pmtiles", "@protomaps/basemaps",
                     "@expo-google-fonts/archivo", "@expo-google-fonts/bricolage-grotesque", "@expo-google-fonts/jetbrains-mono"])
      expect(names, n).toContain(n);
  });
});
