# Technical handoff — Tuesday Plugins

## Grounded source audit (2026-11-29)

Tuesday 1 inspected at `fce9b24c20c5a9c124753cc8daa314f7af88ddc8`:
- [Editor model, file handling and load event](https://github.com/Kirilllive/tuesday-js/blob/fce9b24c20c5a9c124753cc8daa314f7af88ddc8/tuesday_visual.html#L1017-L1127)
- [Native save clears dirty flag before async picker completes](https://github.com/Kirilllive/tuesday-js/blob/fce9b24c20c5a9c124753cc8daa314f7af88ddc8/tuesday_visual.html#L1341-L1368)
- [Runtime plugins included in preview](https://github.com/Kirilllive/tuesday-js/blob/fce9b24c20c5a9c124753cc8daa314f7af88ddc8/tuesday_visual.html#L1610-L1619)
- [Native 10-snapshot history and unload guard](https://github.com/Kirilllive/tuesday-js/blob/fce9b24c20c5a9c124753cc8daa314f7af88ddc8/tuesday_visual.html#L6036-L6051)
- [Existing gameplay plugin](https://github.com/Kirilllive/tuesday-js/blob/master/plugins/terrain_map.js)

Tuesday 2 inspected at [c0b7833](https://github.com/Kirilllive/Tuesday_2/commit/c0b7833cb8443c40a65114616ebeb95d682f9d75). Only a README and single HTML prototype; no declared license. It writes `wensday.json` but reads `tue.json`, saves data disconnected from DOM, has no implemented runtime, no preview/build actions, no history or portable plugin API. These are not identical defects in Tuesday 1. Do not write a Tuesday 2 adapter based on guesses about future APIs.

## Rules

- No upstream fork or commits. Keep installer-generated editor disposable.
- Core modules may never depend on Tuesday globals; adapters may. Keep game plugins isolated from authoring extensions. Preserve all native data including unknown fields, localization and paths.
- Never load remote executable plugin code automatically; explicit trust and pinned versions. Never execute imported project JS in the editor origin. Current upstream preview is not an isolation guarantee.
- Do not change source assets destructively. Avoid silently replacing project state or reporting success before storage transactions complete. User controls exports and deletes.

## P0 — release gates

| Work | Status | Acceptance |
| --- | --- | --- |
| Adapter + editor loader | Starter | Launch real pinned editor, no console errors; fail closed on unsupported version; check all languages and native wrapper separately |
| Checkpoint committed story/asset data | Starter | Reopen after browser crash, compare every story field and asset hash; test quota failure, denied persistence, interrupted write, project switching and multiple tabs |
| Portable archive | Starter | Real JSZip roundtrip, nested paths and same basename, localized assets, font/audio/video, 512 MiB stress, collision rejection and malformed archive failure without altering current project |
| Native save cancellation | Starter | Cancel picker, fail disk write, edit during save, undo after save; verify dirty state; native download fallback |
| Asset management | Partial | Normalize native paths without collisions (including mp3 handling); dedup by hash; release object URLs only after replacement and snapshots succeed; preflight destructive native opens; avoid retaining unused assets unnecessarily |
| Story model | Native V1 | Save/reopen graph coordinates, choices, text, variables, localization; verify no dropped fields; do not replace native model without need |
| Runtime/preview/export | Native V1 | Same story behaves identically in preview and published HTML/ZIP; test original map and hidden-object plugins; isolate preview origin and player save namespace |
| Undo/redo | Starter | 100 edits; no-op; redo branch; restore; asset history and cross-tab race; native modal editing; crash mid-write |

## P1 — usability and extension

1. Responsive editor add-on: phone layout with project tree/graph/writing/preview tabs, 44px touch targets, accessible focus/keyboard, pointer events + pinch/pan. Test 360x800, 390x844, tablet and 1920x1080. Native V1 already has touch handling; fix actual regressions. Player responsive layout is separate.
2. Versioned plugin SDK: `id`, `apiVersion`, `version`, `requires`, `activate`, `dispose`, optional configuration schema and state migrations; separate authoring and runtime entry points. Registry starter only. Implement data-driven menu and inspector extension hooks in V1 adapter. Build one end-to-end proof: quiz with success/failure routes and save-state; then adapt maps/hidden objects.
3. Safe project switch and autosave scheduling: block switch until a durable checkpoint or user explicitly discards work; keep draft dialog text; prevent in-flight save races. Use stable project IDs, bounded revision retention and storage estimates. Asset dedup and reference counts. Add explicit storage health/recovery UI; keep exported archives independently.
4. Tests: real browser Playwright Chromium, Firefox, WebKit; mobile touch and actual Android device where possible. Run offline; reload while saving; test corrupted ZIP and large assets; XSS/unsafe HTML/JS preview isolation. Add CI for source lint and pinned upstream integration.

## Tuesday 2 port gate

Wait for a licensed working source release. Inspect documented lifecycle/serialization, stable story IDs and extension APIs; build `src/tuesday2.js` implementing the same host contract. Implement import mapping only after actual native schema and assets format are known; preserve native payload alongside converted data until a roundtrip is proven. Use shared fixture projects and the exact same behavioral tests for both adapters. Never claim a missing runtime/preview or disconnected DOM is fixed by installing a plugin into a prototype. Those are host implementation prerequisites.

## Reliability increment

- Serialized checkpoint queue and durable switch guard added. Blocks a switch on simulated quota failure; retries when the fingerprint changes mid-write; rejects stale queued work across session IDs. Five regression tests passed locally (11 total).
- Native folder/new-project interception is tied to the pinned Tuesday 1 browser editor and must be verified against real UI. Native load may still fail after checkpoint; recover the previous snapshot explicitly. No guarantee for pending modal drafts or crashes before a checkpoint commits.
- Native save is single-flight and epoch-aware. Active recovery set deletion blocked in UI.
- Real Chromium IndexedDB smoke fixture added; local browser policy blocked navigation. Still required: full upstream editor E2E, real archive roundtrip, quota and crash tests, safe handling of staged asset folder replacement, dedup, cross-tab tests and preview isolation. No production readiness claim.
