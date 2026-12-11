# T1523 — the web dev server (`scripts/app-dev.sh`) serves the app's fonts

Status: IN PROGRESS — fix built, in a PR

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1523 | `bash scripts/app-dev.sh` served no web fonts: /assets/fonts/ was a 404, every web picture drew a serif face | IN PROGRESS | fix/T1523-web-fonts | merge |

Source: 0.12.1 UI build, lane L2 (the restart page's trap: "app-dev.sh must serve the web fonts").

Cause: the web app draws its faces from `/assets/fonts/<Face>.<sha12>.woff2` (`fonts.web.ts`). The export carries those
files (`tools/web-shell.mjs`), but Expo's dev server (Metro) answers `/assets/...` itself as its asset route and has no
such file, so each face returned 404 and the page fell back to the system serif face.

Built: `apps/mobile/dev-fonts.js`, a Metro `enhanceMiddleware` (wired in `metro.config.js`) that answers exactly the
paths `webFonts.generated.ts` names from `tools/seo/fonts/` (sha256-checked against `fonts.json`) and passes every
other path on. Test: `tools/T1523.dev-fonts.test.ts`. Proof: `curl` of `/assets/fonts/Archivo_400Regular.1fc9bf8606e9.woff2`
on a dev server returned 200, `font/woff2`, 29952 bytes; a web shot at 360 px draws the sans face. After a bundle
change, restart Metro with `--clear`.
