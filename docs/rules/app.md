# Rules: the app

Part of [`AGENTS.md`](../../AGENTS.md), same force. Its one-line form of each rule is a reminder, this page is the rule. A new rule's id goes in both places.
Read whole before touching `app/`.

## The app (`app/`)

22. **`packages/core` has no React and no platform imports; `packages/ui` may import `react` but never `react-dom`
    or `react-native`.** Enforced by `app/tools/check-boundaries.mjs`: fix your code, never weaken the gate.
23. **Status is rendered by ONE function in `core/`, never re-implemented per surface.** Navigation may differ
    between phone and desktop; the answer may not.
24. **Hooks are shared; components are not.** A hook returns data, so it runs under both renderers.
25. **Logic never lives in a component**; it lives in `core/` or a hook. A layout that wants to duplicate logic has it in the wrong place.
26. **Phone web renders the same `packages/ui-native` components as the native app** (react-native-web), and
    desktop is a layout class, not a second app: the same components arrange themselves by `useLayoutClass()`.
    There is no `apps/web` and no separate DOM component set.
27. **One React version, workspace-wide**, pinned through `pnpm.overrides`. Two Reacts in one bundle is
    `Invalid hook call`, found only at bundle time.
28. **Map layers are added only by editing `app/packages/map/style/layers.source.json`**, then `pnpm style:build`; the only
    runtime layers are those `app/tools/runtime-layers.test.ts` lists (T1074). Colours: tokens by name. No map SDK import.
29. **A categorical colour mode over an enum colours every member, and a continuous mode defines `missing`**, so
    `unknown` and `default_only` can never be drawn as something they are not.
29a. **The trout and char table is written whole by Python** (`pipeline/deliver/answers/trout/`): every row, word,
    number and date. `core/src/regs/trout.ts` only fills the day slot and the screen-reader label; the app draws what it
    is given. A frame the app cannot hold to its shape is reported and no table is drawn, never a fallback. A trout word
    or row change is a Python change, proved by `trout/check.py` and the shared vectors (`app/fixtures/trout/`).
30. **Every app dependency has a line in `app/deps.md`** saying why it is there.
31. **`pnpm check` must pass.** Its steps are `app/package.json` `scripts.check`, not a list here. They include
    knip: no unused file, export or dependency; an allowance needs its reason in `app/knip.jsonc`. Generated native
    projects (`apps/mobile/ios|android`) are not source.
32. **A screen never asserts a fact about the data it sits on; it asks.** Counts come from `source.counts()` and
    the feed's own index. A figure that is not available renders as NOTHING: "we have not asked" and "there are
    none" are different claims, and only one is safe to show.
33. **Assert the whole composed string, never the fragment you interpolated.** A regex over a substring you
    supplied cannot fail (one passed while a broken sentence shipped).
    Sentences are composed in `core/`, where a test pins the finished string.
34. **`accessibilityState` is dead; use the ARIA props.** react-native-web ignores it silently. `aria-checked`
    (role=radio), `aria-selected` (role=tab) and `aria-disabled` work on both targets; `app/tools/check-platform.mjs` fails on the old spelling.
34a. **Web and native code are split by FILE, never by branch.** Code that differs by platform is a pair,
    `foo.web.ts(x)` + `foo.native.ts(x)`, typed by one `foo.d.ts`, doing the same job; a fix to one half is checked
    against the other in the same commit. Shared files have no `Platform.OS` and no `typeof window / document /
    navigator`; a one-value difference may use `Platform.select`. A fix only one platform needs goes in that
    platform's file; the map's `src/web/` and `src/native/` are imported only from their own platform. Enforced by
    `pnpm platform` (`app/tools/check-platform.mjs`): fix the code; a new `INLINE_ALLOWED` entry needs the owner's
    reason. Details: `app/README.md` "Web and native code".
34b. **R8 is on for every Android release build, and its mapping goes to Play with the AAB.**
    `app/apps/mobile/plugins/with-r8.js` turns it on with `plugins/r8-keep-rules.pro` (each keep rule with its
    reason); `app/tools/r8-report.mjs check` holds the AAB's scores over the floors. R8 off is refused for any build
    that can reach a phone. Never lower a floor or add a broad `{ *; }` keep rule to get a build through. A new
    native module, or a library in `with-r8.js` `IGNORED_RULES` added or updated, gets a keep-rule review and a
    walk of its path. Before the app SCHEDULES a notification for later, R8 must keep what expo-notifications'
    triggers' serialVersionUID is computed from (keep rule 8), or it will not load after an update.
34c. **UI work loads the `ui-change` skill** (`.claude/skills/ui-change/`); a UI sub-agent runs as the `ui` agent type (`.claude/agents/ui.md`, which loads it) or its brief says to load it (owner 2026-12-03: "it will be for consistent appearance etc").
34d. **A UI change is proposed before it is built: 2-4 whole options drawn IN THE APP, the owner picks** (owner 2026-12-09: "for ui changes we want a standing agent rule that it should bring UI proposals to me showing a few options within the UI for how it could look so I can decide best option it should use proper UI skill to do them"). Each option is the real screen with that option built (behind a switch or a branch), shot as the ui-change skill §4-5 says (web first, then phone), never a mock-up; asked as one A-D question; only the picked option ships.
