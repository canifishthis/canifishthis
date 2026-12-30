/**
 * (T2144) A test build made on the Mac names a support address: without `EXPO_PUBLIC_CONTACT` the app reads none, and Send feedback had no
 * email to offer. Every script that makes the app's code for a test phone sets it. MUTATION: the variable taken out of either script.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it.each(["session.sh", "js-repack.mjs"])("tools/testbed/%s sets the contact address", (f) => {
  expect(readFileSync(new URL(`./testbed/${f}`, import.meta.url), "utf8")).toMatch(/EXPO_PUBLIC_CONTACT[=:]\s*["']?support@canifishthis\.ca/);
});
