/**
 * (T236, owner 2026-10-28) THE FIRST-RUN NOTICE: the app is not the official regulations and not legal advice — said
 * once per device, before anything else opens by itself (the Shell holds the in-season notice back while it is up).
 * "I understand" stores the notice's version (core `FIRST_RUN_VERSION`); closing it any other way shows it again on the
 * next start. Words are core's (`LEGAL_WORDS.firstRun`); About carries the same disclaimer for good.
 *
 * (T1458, owner 2026-12-08 "B: its own step") STEP 2, "Choose your units": after "I understand" the same sheet asks for the
 * units (Metric already chosen; `UNITS_WORDS.step`), then "Continue". Closing it any other way keeps what is chosen. Where
 * (T2120, ui-g-map 2) Neither step has "Done": it read as yes, and the notice came back at the next start. Where
 * the app keeps no units choice (a screen alone in a test) "I understand" closes the sheet, as before.
 */
import { useCallback, useState } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { FIRST_RUN_VERSION, firstRunAccepted, LEGAL_WORDS, NEARBY_WORDS, REGIONS_PATH, UNITS_WORDS } from "@app/core";
import { useUnitsSetting } from "@app/ui";
import { Button } from "./Button";
import { STRIP_ON_WATER } from "./FirstRunStrip";
import { Pressable } from "./Pressable";
import { hitProps } from "./regs/hit";
import { Sheet } from "./Sheet";
import { siteHref } from "./siteHref";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";
import { UnitsChoice } from "./UnitsChoice";

/** Where the accepted version is kept (`@app/data` `openFirstRunStore`: localStorage on the web, a file on a phone). */
export interface FirstRunStore { read(): string | null; write(text: string): void }

/** `open`: the sheet is up. `units`: it is on its second step, the units (T1458). `strip` (T1152): a strip under a water's page says the notice instead
 *  (the website); `more` opens the sheet from it. `waiting`: something of it is still to come, so nothing else opens by itself. */
export interface FirstRun {
  readonly open: boolean; readonly units?: boolean; readonly strip?: boolean; readonly waiting?: boolean;
  accept(): void; close(): void; more?(): void;
}

/** Open until accepted (stored) and the units step passed, or closed (this run only). No store (a test, a screen alone): never opens.
 *  `onWater`: a water's page is up. On the website nothing covers it: the notice is the strip, and the units wait for the map. */
export function useFirstRun(store: FirstRunStore | null, onWater = false): FirstRun {
  const hasUnits = useUnitsSetting() !== null;
  const [step, setStep] = useState<"notice" | "units" | null>(() => {
    if (!store) return null;
    try { return firstRunAccepted(store.read()) ? null : "notice"; } catch { return "notice"; }
  });
  const [reading, setReading] = useState(false);
  const accept = useCallback(() => {
    setReading(false);
    try { store?.write(FIRST_RUN_VERSION); } catch { /* a refused write: shown again next start, no harm */ }
    setStep((s) => (s === "notice" && hasUnits ? "units" : null));
  }, [store, hasUnits]);
  const low = STRIP_ON_WATER && onWater, strip = low && step === "notice" && !reading;
  // closed from "Read more", it is the strip again: only "I understand" (or the map's own sheet) ends it
  const close = useCallback(() => { setReading(false); if (!low) setStep(null); }, [low]);
  const more = useCallback(() => setReading(true), []);
  return { open: step !== null && !strip && !(low && step === "units"), units: step === "units", strip, waiting: step !== null, accept, close, more };
}

/**
 * (T257, owner 2026-10-29) A CALM SHEET, in the app's own sheet: the title, one quiet line, three short numbered points
 * (what the app is, who decides, what changes), "I understand", and the way to the page that names every source.
 */
export function FirstRunNotice({ state, palette, onSources }: { state: FirstRun; palette: Palette; onSources?: () => void }) {
  const w = LEGAL_WORDS.firstRun, regions = siteHref(REGIONS_PATH);
  const units = useUnitsSetting();
  if (state.units && units) return <UnitsStep state={state} palette={palette} units={units} />;
  return (
    <Sheet open={state.open} onClose={state.close} title={w.title} sub={null} palette={palette} scroll dialog done={false}>
      <View testID="first-run-notice" style={{ paddingTop: SPACE.s4, paddingBottom: SPACE.s2, gap: SPACE.s4 }}>
        <Text style={{ ...TYPE.body, color: palette.sub }}>{w.lead}</Text>
        {w.points.map((p, i) => (
          <View key={p.title} testID={`first-run-point-${i + 1}`} style={{ flexDirection: "row", gap: SPACE.s3 + 2 }}>
            <View importantForAccessibility="no-hide-descendants" aria-hidden
                  style={{ width: 28, height: 28, borderWidth: 1.5, borderColor: palette.ink, alignItems: "center",
                           justifyContent: "center" }}>
              <Text style={{ ...TYPE.figure, color: palette.ink }}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{p.title}</Text>
              <Text style={{ ...TYPE.body, color: palette.sub }}>{p.body}</Text>
            </View>
          </View>
        ))}
        <View style={{ gap: SPACE.s1, marginTop: SPACE.s2 }}>
          <Button palette={palette} label={w.accept} onPress={state.accept} testID="first-run-accept" />
          {/* (T1152, owner 2027-01-01 "B: one link") the website's page of every region: how a search engine gets from the home page to the waters */}
          {regions && (
            <Pressable testID="first-run-regions" {...regions} {...hitProps({ w: 60, h: 44 })} accessibilityRole="link"
                       style={{ minHeight: 44, justifyContent: "center", alignSelf: "center" }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{NEARBY_WORDS.regions}</Text>
            </Pressable>
          )}
          {onSources && (
            <Button palette={palette} kind="link" label={w.sources} onPress={onSources} testID="first-run-sources"
                    style={{ alignSelf: "center" }} />
          )}
        </View>
      </View>
    </Sheet>
  );
}

/** (T1458) Step 2: the units, Metric already chosen; "Continue" (or any other close) keeps what is chosen. */
function UnitsStep({ state, palette, units }: {
  state: FirstRun; palette: Palette; units: NonNullable<ReturnType<typeof useUnitsSetting>>;
}) {
  const w = UNITS_WORDS.step;
  return (
    <Sheet open={state.open} onClose={state.close} title={w.title} sub={null} palette={palette} scroll dialog done={false}>
      <View testID="first-run-units" style={{ paddingTop: SPACE.s4, paddingBottom: SPACE.s2, gap: SPACE.s4 }}>
        <Text style={{ ...TYPE.body, color: palette.sub }}>{w.lead}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{w.later}</Text>
        <UnitsChoice palette={palette} units={units} idPrefix="first-run-units" />
        <View style={{ marginTop: SPACE.s2 }}>
          <Button palette={palette} label={w.done} onPress={state.accept} testID="first-run-units-done" />
        </View>
      </View>
    </Sheet>
  );
}
