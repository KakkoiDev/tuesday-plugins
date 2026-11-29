# Tuesday Plugins

Independent extension pack for Tuesday JS 1, with an adapter boundary for future Tuesday 2. No upstream fork, no copied upstream source, no modifications to the original checkout. This is an **experimental starter**, not a production-safe editor. Do not use as the sole copy of a real novel.

## Try locally (desktop browser)

Requires Git, Python 3, Node 22 (tests), and a browser supporting IndexedDB, Blob and ES modules. No npm dependencies. From this repo:

```sh
git clone https://github.com/Kirilllive/tuesday-js.git /tmp/tuesday-js
git -C /tmp/tuesday-js checkout fce9b24c20c5a9c124753cc8daa314f7af88ddc8
python3 tools/install.py /tmp/tuesday-js
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/upstream
```

Open http://127.0.0.1:8080/translate/en_tuesday_plugins.html. A Project safety panel should appear. The installer generates a separate copy of the original editor; it never modifies the original checkout. It copies upstream assets locally, so retain upstream license notices and do not commit `dist/`. Use a stable localhost port to access the same browser storage. Use a secure local origin, not file://. The pinned upstream commit was inspected but the generated editor has **not** been run against it in a real browser yet.

## Implemented starter features

- Registry with versioned plugin manifests, capability checks and lifecycle cleanup.
- Browser-only Tuesday 1 adapter for editor story, assets, changes and project events.
- Local recovery checkpoints using IndexedDB transactions; up to three revisions per workspace. Distinct workspace IDs for new/open/import/restore. Explicit restore only. Storage errors are visible. Checkpoint changes to the committed story (not un-applied text in editor dialogs).
- Portable `.tplugins.zip` archive: JSON manifest plus binary assets; unique archive entry IDs; duplicate path, missing payload and size checks. Open only trusted projects; Tuesday projects can contain executable JS and HTML. This format is **not** the Tuesday 2 `.tue` format.
- Existing undo/redo extended from 10 to 100 story snapshots; preserves redo on no-op, discards redo on a new edit; undo/redo marks project dirty.
- Native JSON save override: marks clean only after a successful File System Access API write, and only if story has not changed during write; browser download fallback conservatively keeps dirty status. Use the Project safety download button to include assets.

## Porting strategy

`src/project.js`, `storage.js`, `history.js`, `registry.js` and `safety-plugin.js` contain reusable logic; `src/tuesday1.js` is the sole integration layer for Tuesday 1. Tuesday 2 requires a new adapter and a story-format converter, not a wholesale rewrite of the plugins. The archive currently preserves the native Tuesday 1 JSON losslessly; schema and engine ID must be versioned when another engine is supported. No claim of Tuesday 2 compatibility until its public runtime and extension API exist. Do not copy Tuesday 2 source unless its license permits it.

## Known limitations

- Starter only; no real-browser or actual JSZip / IndexedDB integration tests yet. No native Android wrapper support. No automated crash-recovery proof, storage quota stress test, touch usability validation or safe untrusted archive sandbox. Do not use untrusted files or scripts. A compressed archive may expand before JSZip can enforce declared sizes.
- Snapshots store asset blobs for each revision, can consume substantial storage and are capped at 512 MiB of logical asset bytes per checkpoint. Browser storage can be evicted. Keep independent exported archives; storage is not a backup guarantee. No cloud sync. Native undo snapshots contain story only, not asset deletion or unsaved dialog contents.
- The adapter accesses internal globals and overrides functions. It is not an official editor plugin API. The loader must be tested after each upstream upgrade. A checkpoint-before-switch guard now intercepts the pinned browser editor’s native folder input and new-project confirmation, as well as plugin archive/restore. It blocks switches if storage fails, but actual upstream integration and un-applied dialog drafts remain unverified. Use explicit checkpoint and archive before switching. Native folder loading, import filename escaping, duplicate source path resolution, save dialogs on mobile, preview security and player save namespacing still need auditing.
- The plugin archive adds an alternative safe project workflow; it does not fix Tuesday 2's disconnected graph, broken .tue loader, missing runtime, or missing preview/export. Those are host features. Tuesday 1 already has preview/export, data-driven graph and native touch handling; audit them rather than reimplementing them.
- No custom gameplay plugin editor, responsive portrait authoring, mobile touch overhaul, runtime sandbox, or PWA yet. See [roadmap](docs/ROADMAP.md).
- License for this independent starter has not been selected. Upstream Tuesday JS 1 is MIT licensed; keep its notice when redistributing its code.

## Tests

```sh
npm test
```

Tests cover data model, validation, history, plugin registry and archive manifest contract with a fake ZIP adapter, not the real editor. See roadmap for required end-to-end tests.

## Reliability update

Checkpoint writes are serialized and project switches wait for a durable checkpoint of the current fingerprint. The native JSON save is single-flight and checks the project epoch before marking clean. Active recovery sets cannot be deleted from the panel. Eleven Node unit tests passed locally, including five new race/failure regression tests. Browser smoke fixture: `python -m pip install playwright`, `python -m playwright install chromium`, then `python tests/browser_smoke.py`. The browser run was blocked by local browser policy in the development environment; no browser pass claimed.

## Behavioral specification and regression gates

The normative [specification](docs/SPEC.md) defines 24 requirements independent of Tuesday version. The latest local Node run has 27 passes, no failures or skips, including real JSZip 3.10.1, simulated adapter integration and fault injection. Run `npm install` then `npm test`; the browser smoke test and actual editor E2E are separate release gates. See `.github/workflows/reliability.yml`. Browser tests were blocked locally by navigation policy and unavailable upstream checkout, not passed. The plugin is still experimental. Native folder opens now stage files before replacing the project, and save status tracks the current checkpoint fingerprint. Asset hashes detect accidental corruption in new archives; older archives without checksums remain legacy. No production-ready claim.
