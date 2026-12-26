/**
 * (T1674, r2-web-9) A PRINTED WATER PRINTS WHOLE. The app is one screen high with the water's words scrolling inside it,
 * so paper (or "Save as PDF") got one sheet with only what stood on screen, and nothing said that the rest was cut off.
 * On paper only: every box around the open water, and the water's own scrolling boxes, grow to their whole length, and
 * all that is not the water (the map beside it, the search, the rail) is left out. (T2017) So is an open sheet: it is drawn
 * beside #root and fixed to the window, and the browser repeated it on every page, over the rules. With no water open nothing changes.
 * The water keeps the width it has on screen: its year bars and charts are drawn for that width, and on a wider sheet a
 * bar would end before the month letters over it. Colours print (`print-color-adjust`): a chosen button is white on dark.
 */
const W = '[data-testid="water-frame"]', SCROLL = `${W} [data-testid$="-scroll"]`;
const GROW = `#root:has(${W}), #root :has(${W}), ${W}, ${W} :has([data-testid$="-scroll"]), ${SCROLL}`;

const PRINT_CSS = `@media print {
html:has(${W}), body:has(${W}) { height: auto !important; overflow: visible !important; }
${GROW} { display: block !important; position: static !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; transform: none !important; }
#root:has(${W}) :not(:has(${W})):not(${W}):not(${W} *) { display: none !important; }
body:has(${W}) > :not(#root) { display: none !important; }
${W} { width: var(--print-width, auto) !important; }
${W}, ${W} * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
}`;

export function addPrintStyle(): void {
  const el = document.createElement("style");
  el.id = "print-style";
  el.textContent = PRINT_CSS;
  document.head.appendChild(el);
  window.addEventListener("beforeprint", () => {
    const frame = document.querySelector<HTMLElement>(W);
    if (frame) document.documentElement.style.setProperty("--print-width", `${frame.offsetWidth}px`);
  });
}
