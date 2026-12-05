/**
 * (T1419) The phone's: see `PageScroll.d.ts`. The map's `onTouchStart` holds the page (`scrollEnabled` false); the scroll
 * view's own capture of the touch end or cancel, once no finger is left, lets it go. Capture, so the release is seen
 * wherever the touch ends and a page can never be left stuck. A pinch (two fingers) holds until both are up.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { ScrollView, type GestureResponderEvent, type ScrollViewProps } from "react-native";

const HoldContext = createContext<(() => void) | null>(null);

export function PageScroll({ children, onTouchEndCapture, onTouchCancelCapture, scrollEnabled = true, ...rest }:
    ScrollViewProps & { ref?: Ref<ComponentRef<typeof ScrollView>> }): ReactNode {
  const [held, setHeld] = useState(false);
  const hold = useCallback(() => setHeld(true), []);
  const lift = (e: GestureResponderEvent) => { if (e.nativeEvent.touches.length === 0) setHeld(false); };
  return (
    <HoldContext.Provider value={hold}>
      <ScrollView {...rest} scrollEnabled={scrollEnabled && !held}
                  onTouchEndCapture={(e) => { lift(e); onTouchEndCapture?.(e); }}
                  onTouchCancelCapture={(e) => { lift(e); onTouchCancelCapture?.(e); }}>
        {children}
      </ScrollView>
    </HoldContext.Provider>
  );
}

export function usePageScrollHold(): { onTouchStart?: (e: GestureResponderEvent) => void } {
  const hold = useContext(HoldContext);
  return useMemo(() => (hold ? { onTouchStart: () => hold() } : {}), [hold]);
}
