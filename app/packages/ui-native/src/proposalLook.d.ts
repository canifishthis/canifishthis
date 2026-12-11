/**
 * (0.12.1 proposals, lane P4: AGENTS 34d) The look a proposal is drawn in (`@app/core` `PROPOSAL_LOOKS`): `today` unless a
 * test-bed link (`.native.ts`, the test bed's build only) or a web development page's address (`.web.ts`) names one.
 * Removed with the choices it was made for.
 */
import type { ProposalKey, ProposalLook } from "@app/core";

export declare function useProposalLook(key: ProposalKey): ProposalLook;
