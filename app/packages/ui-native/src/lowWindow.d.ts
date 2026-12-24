/** (T1687) Is the window too low for a bar under a map (`lowWindow`)? The web asks the page's own height, never the part a keyboard leaves (lowWindow.web.ts);
 *  a phone the window's (lowWindow.native.ts). */
export declare function useLowWindow(): boolean;
