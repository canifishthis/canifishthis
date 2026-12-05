/**
 * (T1419) The phone's: see `PageScroll.d.ts`. The map's `onTouchStart` holds the page (`scrollEnabled` false); the scroll
 * view's own capture of the touch end or cancel, once no finger is left, lets it go. Capture, so the release is seen
 * wherever the touch ends. A pinch (two fingers) holds until both are up. A hold can never outlive its reason: a map that
 * unmounts while it holds (`DonorMap` remounts by key) lets go, and so does the app leaving the foreground (a touch the
 * system took away sends no end).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { AppState, ScrollView, type GestureResponderEvent, type ScrollViewProps } from "react-native";

type Holders = { hold: (who: object) => void; release: (who: object) => void };
const HoldContext = createContext<Holders | null>(null);

export function PageScroll({ children, onTouchEndCapture, onTouchCancelCapture, scrollEnabled = true, ...rest }:
    ScrollViewProps & { ref?: Ref<ComponentRef<typeof ScrollView>> }): ReactNode {
  const who = useRef(new Set<object>());
  const [held, setHeld] = useState(false);
  const holders = useMemo((): Holders => ({
    hold: (w) => { who.current.add(w); setHeld(true); },
    release: (w) => { who.current.delete(w); if (who.current.size === 0) setHeld(false); },
  }), []);
  const clear = useCallback(() => { who.current.clear(); setHeld(false); }, []);
  const lift = (e: GestureResponderEvent) => { if (e.nativeEvent.touches.length === 0) clear(); };
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") clear(); });
    return () => sub.remove();
  }, [clear]);
  return (
    <HoldContext.Provider value={holders}>
      <ScrollView {...rest} scrollEnabled={scrollEnabled && !held}
                  onTouchEndCapture={(e) => { lift(e); onTouchEndCapture?.(e); }}
                  onTouchCancelCapture={(e) => { lift(e); onTouchCancelCapture?.(e); }}>
        {children}
      </ScrollView>
    </HoldContext.Provider>
  );
}

export function usePageScrollHold(): { onTouchStart?: (e: GestureResponderEvent) => void } {
  const holders = useContext(HoldContext);
  const me = useRef({}).current;
  // a map that goes away while it holds the page lets it go
  useEffect(() => () => { holders?.release(me); }, [holders, me]);
  return useMemo(() => (holders ? { onTouchStart: () => holders.hold(me) } : {}), [holders, me]);
}
