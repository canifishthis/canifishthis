/**
 * (T2105, owner 2026-12-28 "Yes, fix it") THE WHEEL MOVES THE PAGE. A small map that came under the mouse took the wheel, and the page stopped.
 * Over a map in a page that scrolls the wheel is the page's; with Ctrl held (a trackpad's pinch arrives so) it zooms the map. A map that is
 * not in such a page (the big maps, a map pinned over the facts) zooms with the plain wheel, as before.
 */
export function leaveWheelToPage(host: HTMLElement): () => void {
  // on the way down, so MapLibre's own listener inside never hears it; not prevented, so the browser scrolls the page
  const h = (e: WheelEvent) => { if (!e.ctrlKey && inScroller(host)) e.stopPropagation(); };
  host.addEventListener("wheel", h, { capture: true, passive: true });
  return () => host.removeEventListener("wheel", h, { capture: true });
}

function inScroller(el: HTMLElement): boolean {
  for (let p = el.parentElement; p; p = p.parentElement)
    if (p.scrollHeight > p.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(p).overflowY)) return true;
  return false;
}
