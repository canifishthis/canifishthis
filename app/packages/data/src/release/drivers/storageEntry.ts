/**
 * (T1582) THE PHONE'S STORAGE READER ALONE (`@app/data/release/storage`): the Offline maps hook imports this and not
 * `./platform`, which would pull every release driver into each bundle that imports `@app/ui` (the gauge page's chart script
 * has a byte budget). The split is on the relative import, as `platform.ts` says.
 */
export { readPhoneStorage } from "./storage";
