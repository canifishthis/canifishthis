/** Never called on a phone (More draws no Reload there): a call is a defect, thrown to be shown and reported. */
export function reloadPage(): void { throw new Error("reloadPage: a phone has no page to reload"); }
