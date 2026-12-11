/**
 * (0.12.1 proposals, lane P4: AGENTS 34d) WHICH LOOK A PROPOSAL BUILD DRAWS. The owner picks one of 2-4 whole options from
 * pictures of the real screen; each option is built behind this switch until he does, then only the pick ships and this
 * goes. `today` is the app as it is. Read from a test-bed link on a phone (`canifishthis://testbed/look?name=t1502&v=A`)
 * and from the page's address on a web development build (`?t1482=A`); anywhere else every switch is `today`.
 */
export const PROPOSAL_LOOKS = ["today", "A", "B", "C", "D"] as const;
export type ProposalLook = (typeof PROPOSAL_LOOKS)[number];

/** The proposals this switch serves, by ticket. */
export type ProposalKey = "t1502" | "t1505" | "t1476" | "t1482";

/** A look named in a link or an address; anything else is `today` (a typo shows the app as it is, never a guess). */
export function readProposalLook(v: string | null | undefined): ProposalLook {
  return PROPOSAL_LOOKS.find((l) => l === v) ?? "today";
}
