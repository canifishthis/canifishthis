/**
 * (T1164) THE ERROR BOUNDARY OF A SCREEN. A throw while one screen is drawn (a render, a hook, a lifecycle) used to end the
 * app; now it ends that screen only: the screen's own line says so, with "Try again" (draw it again) and, where a
 * screen has a place to go back to, "Go back", and the fault goes through core's one reporter (`reportFailure`).
 * The shell around it (the tab bar, the rail, the sheets) is outside and stays whole, so another tab still works.
 *
 * It resets by itself when `resetKey` changes (a different tab, a different water), so leaving the broken screen and
 * coming back draws it afresh. It is a class because React has no hook for this (no dependency: `deps.md`).
 * Every screen, menu page and panel is mounted through it in `Shell.tsx` / `MenuHost.tsx`; `tools/screen-boundary.test.ts` fails one
 * that is not. A panel over a screen (`placing` top / bottom) shows a band, not a screen, so the map and the tab bar stay in view.
 * A boundary catches what is thrown while drawing, in a lifecycle or in an effect: an event handler's or a promise's failure is
 * reported where it is caught (AGENTS W46), and `tools/check-no-render-throw.mjs` keeps new such code from throwing.
 * On the web, a keyboard focus the fault took away (its control was in the screen that faulted) goes to Try again
 * (`faultFocus.web.ts`). A fault in a held water pane ends the hold at once: the faulted view's waits go with it.
 * The report names the screen that caught it (owner 2026-12-17, "Yes we should"): the error is marked (`caughtBy`) and its
 * crash report carries it as `boundary` (crash/3).
 */
import { Component, createRef, type ComponentRef, type ErrorInfo, type ReactNode } from "react";
import { View } from "react-native";
import { SCREEN_FAULT_ACTIONS, caughtBy, reportFailure, screenFaultLine, type ScreenName } from "@app/core";
import { ErrorState } from "./ErrorState";
import { Button } from "./Button";
import { focusFault } from "./faultFocus";
import type { Palette } from "./theme";

type Props = {
  screen: ScreenName;
  palette: Palette;
  /** a change of this draws the screen afresh (the tab, the water) */
  resetKey: string;
  /** the way back to where the reader came from; absent on a tab (the tab bar is the way out). On a panel
   *  (`placing` "top" / "bottom") it is how the reader closes it: the Close beside the line. */
  goBack?: () => void;
  /** "screen" (the default): the line fills the screen's place. "top" / "bottom": a panel over a screen (a sheet, the search
   *  bar, the map's key): a slim band at that edge, so the map and the tab bar stay in view and work */
  placing?: "screen" | "top" | "bottom";
  children: ReactNode;
};

export class ScreenBoundary extends Component<Props, { faulted: boolean; key: string }> {
  override state = { faulted: false, key: this.props.resetKey };

  /** a new key draws the screen afresh, BEFORE it renders (resetting after a fault would draw the fault's own key twice) */
  static getDerivedStateFromProps(props: Props, state: { faulted: boolean; key: string }): { faulted: boolean; key: string } | null {
    return props.resetKey !== state.key ? { faulted: false, key: props.resetKey } : null;
  }

  static getDerivedStateFromError(): { faulted: boolean } { return { faulted: true }; }

  /** (T1164, owner 2026-12-17 "Yes we should") the report names this screen: crash/3 `boundary` */
  override componentDidCatch(error: unknown, _info: ErrorInfo): void { reportFailure(caughtBy(error, this.props.screen)); }

  private retry = (): void => { this.setState({ faulted: false }); };

  /** the fault's own view: on the web, a focus the fault lost goes to its Try again (`faultFocus.web.ts`) */
  private fault = createRef<ComponentRef<typeof View>>();

  override componentDidMount(): void { if (this.state.faulted) focusFault(this.fault.current); }

  override componentDidUpdate(_p: Props, prev: { faulted: boolean }): void {
    if (this.state.faulted && !prev.faulted) focusFault(this.fault.current);
  }

  override render(): ReactNode {
    if (!this.state.faulted) return this.props.children;
    const { screen, palette, goBack, placing = "screen" } = this.props;
    if (placing !== "screen") {
      return (
        <View ref={this.fault} testID={`screen-fault-${screen}`} collapsable={false}
              style={{ position: "absolute", left: 0, right: 0, [placing]: 0, zIndex: 9, padding: 12, alignItems: "center",
                       backgroundColor: palette.card }}>
          <ErrorState palette={palette} message={screenFaultLine(screen)} align="center"
                      onRetry={this.retry} retryLabel={SCREEN_FAULT_ACTIONS.retry} retryTestID="screen-fault-retry" />
          {goBack && <Button palette={palette} kind="link" size="meta" label={SCREEN_FAULT_ACTIONS.close}
                             onPress={() => { goBack(); this.retry(); }} testID="screen-fault-close" style={{ alignSelf: "center" }} />}
        </View>
      );
    }
    return (
      <View ref={this.fault} testID={`screen-fault-${screen}`} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24,
                                                    backgroundColor: palette.card }}>
        <ErrorState palette={palette} size="body" align="center" message={screenFaultLine(screen)}
                    onRetry={this.retry} retryLabel={SCREEN_FAULT_ACTIONS.retry} retryTestID="screen-fault-retry" />
        {goBack && <Button palette={palette} kind="link" size="body" label={SCREEN_FAULT_ACTIONS.back} onPress={goBack}
                           testID="screen-fault-back" style={{ alignSelf: "center" }} />}
      </View>
    );
  }
}
