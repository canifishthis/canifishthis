/**
 * (T1707, bug r2-web-13) THE ARROW KEYS OF A GROUP OF RADIO BUTTONS, on the web: → or ↓ moves to the next choice and takes it,
 * ← or ↑ the one before, round the ends, as a browser's own radio buttons do. A greyed choice is passed over. Put on the
 * element with the role "radiogroup". A group whose press closes its own list (the parts, the gauges) takes `arrowFocusProps`
 * instead, where the arrows only move and Enter chooses.
 */
export function radioKeyProps(): { onKeyDown: (e: unknown) => void } {
  return { onKeyDown: (e) => {
    const k = e as { key: string; target: EventTarget | null; currentTarget: Element; shiftKey?: boolean; metaKey?: boolean;
                     ctrlKey?: boolean; altKey?: boolean; preventDefault(): void; stopPropagation(): void };
    if (k.shiftKey || k.metaKey || k.ctrlKey || k.altKey) return;
    const by = k.key === "ArrowRight" || k.key === "ArrowDown" ? 1 : k.key === "ArrowLeft" || k.key === "ArrowUp" ? -1 : 0;
    if (by === 0) return;
    const radios = [...k.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
      .filter((el) => el.getAttribute("aria-disabled") !== "true");
    const at = radios.findIndex((el) => el === k.target);
    if (at === -1) return;               // the focus is on something else in the group (a button, a link): its keys are its own
    k.preventDefault();                  // the page does not scroll under the arrow
    k.stopPropagation();                 // nor does the list round the group move the focus on (`arrowFocusProps`)
    const next = radios[(at + by + radios.length) % radios.length]!;
    if (next === k.target) return;
    next.focus();
    next.click();
  } };
}
