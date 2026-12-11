/** (0.12.1 proposals, lane P4) See `./proposalLook.d.ts`: a development page's address, `?t1482=A`; a production build: `today`. */
import { readProposalLook, type ProposalKey, type ProposalLook } from "@app/core";

export function useProposalLook(key: ProposalKey): ProposalLook {
  if (process.env.NODE_ENV === "production") return "today";
  return readProposalLook(new URLSearchParams(window.location.search).get(key));
}
