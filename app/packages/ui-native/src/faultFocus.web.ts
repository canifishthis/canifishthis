/**
 * (T1164, the independent review: "On the web, keyboard focus is lost when the faulted subtree unmounts (the fallback's Try
 * again takes none)") A SCREEN'S FAULT KEEPS THE KEYBOARD READER IN PLACE. The focused control was inside the screen that
 * faulted; it is gone, and the browser hands the focus to the page body, so the next Tab starts again from the top. When the
 * focus was lost that way (nothing but the body holds it), the fault's Try again takes it. Focus held anywhere else (the
 * search field, the tab bar: a screen faulting behind the reader) is never taken.
 */
export function focusFault(view: unknown): void {
  if (!(view instanceof HTMLElement)) return;
  const now = view.ownerDocument.activeElement;
  if (now && now !== view.ownerDocument.body) return;
  const retry = view.querySelector('[data-testid="screen-fault-retry"]');
  if (retry instanceof HTMLElement) retry.focus();
}
