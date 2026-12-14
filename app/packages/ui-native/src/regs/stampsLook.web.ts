/** (T1563 PROPOSAL) the web's switch for the stamp lines' look: `?stamps=A|B|C|D` in the link (default D, today). See `stampsLook.ts`. */
export type StampsLook = "A" | "B" | "C" | "D";

const look = (): StampsLook => {
  const q = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("stamps") ?? "";
  return q === "A" || q === "B" || q === "C" ? q : "D";
};
const picked = look();
export function useStampsLook(): StampsLook { return picked; }
