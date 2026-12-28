/**
 * (T1703) A VIEW'S TAB KEEPS THE KEYBOARD READER IN PLACE. Each view of a water draws its own header, so the tab just pressed is
 * unmounted with the old view, the browser hands the focus to the page body, and the next Tab starts again from the top. The new
 * view's strip takes it back (`giveTabFocus`) on the tab pressed; never when something else holds it by then (`faultFocus.web.ts`).
 */
let pressed: string | null = null;

export function keepTabFocus(view: string): void { pressed = view; }

export function giveTabFocus(on: string): void {
  if (pressed !== on) return;
  pressed = null;
  const now = document.activeElement;
  if (now && now !== document.body) return;
  const tab = document.querySelector(`[data-testid="water-view-${on}"]`);
  if (tab instanceof HTMLElement) tab.focus();
}
