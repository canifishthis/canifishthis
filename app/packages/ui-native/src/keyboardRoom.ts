/**
 * (T1377, T2171) HOW MUCH OF A BOX THE ON-SCREEN KEYBOARD COVERS, in points; 0 while none is up or `on` is false. A scrolling page in the box gets it as foot
 * room, so its last row scrolls clear. Measured against the box's own place in the window: nothing where the platform already shrank the page. `again`: what
 * moves the box. Measured once more when the keyboard has come to rest, as a window may shrink after the keyboard said where it is.
 */
import { useEffect, useState, type RefObject } from "react";
import { footRoom } from "./guideLayout";
import { useKeyboardTop } from "./keyboardTop";
import { windowRect } from "./windowRect";

const AT_REST_MS = 350;
type Measured = { measureInWindow?: (f: (x: number, y: number, w: number, h: number) => void) => void };

export function useKeyboardRoom(box: RefObject<unknown>, on: boolean, again?: unknown): number {
  const top = useKeyboardTop();
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (top === null || !on) { setRoom(0); return; }
    let live = true;
    const measure = () => {
      const node = box.current;
      if (!node) { setRoom(0); return; }
      const take = (y: number, h: number) => { if (live) setRoom(Math.round(footRoom(0, top, { y, h }))); };
      const now = windowRect(node);
      if (now) take(now.y, now.h);
      else if (now === undefined) (node as Measured).measureInWindow?.((_x, y, _w, h) => take(y, h));
      else setRoom(0);
    };
    measure();
    const late = setTimeout(measure, AT_REST_MS);
    return () => { live = false; clearTimeout(late); };
  }, [box, top, on, again]);
  return room;
}
