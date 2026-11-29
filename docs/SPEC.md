# Tuesday Studio — behavioral specification

Status: normative target, not a claim of implemented functionality. The same requirements apply to Tuesday 1 + independent extensions and to a future Tuesday 2 adapter. Priorities: P0 protects creative work and game correctness; P1 removes authoring friction; P2 extends the product. No permanent upstream fork. Creators should not need code, a terminal, or manual folder juggling for routine authoring.

## Golden workflow

Create or open a named project, import artwork/audio, write a scene, add character expressions and branching choices, test from any scene, close/reopen without losing progress, undo mistakes, preview portrait/landscape, publish a playable web game and download a complete independent backup. An artist should complete this flow without reading documentation. Each action must give a clear outcome or a useful recovery path. No background network services required to edit/play local projects.

## P0: Reliability contract

| ID | Expected behavior | Regression scenario |
|---|---|---|
| REL-01 | Committed edits and asset bytes become durable automatically; visible Saving/Saved/Failed status reflects the latest committed fingerprint; never report saved while pending. | Edit text, graph position, choice and image; wait for confirmed checkpoint; close tab/browser and restore identical JSON and asset hashes. Kill between writes: previous checkpoint remains valid. |
| REL-02 | Opening is transactional: stage, validate, choose explicitly if ambiguous, checkpoint current project, then replace atomically. Cancel/invalid JSON/missing assets/renderer failure must not destroy current project. | Open malformed/missing/multiple JSON, cancel selection, switch during slow write; compare previous story and assets. |
| REL-03 | Create and asset-folder selection are staged until confirmation. New projects have no old assets; cancel does not alter the open project. | Pick folder in new dialog then cancel; confirm another new project; verify no cross-project assets. |
| REL-04 | Serialize checkpoint writes; durable current fingerprint only after successful transaction. Never acknowledge old project or older state as saved. Changes while saving must trigger another checkpoint. Quota errors block destructive switch; retry is possible. | Slow/failing write, A→B edits, workspace change, continuous changes, repeated save clicks, competing tabs. |
| REL-05 | Manual save is single-flight, cancellation/failure leaves dirty, success only clears matching story and workspace. A download request is not a verified write. | Cancel picker, fail write/close, edit during write, switch to identical story in another workspace, download fallback. |
| REL-06 | Portable archive is self-contained: exact native story (including unknown fields and locales) plus all asset bytes and paths. Validate metadata, sizes and integrity; reject invalid/unsupported archives before replacing anything. Backward compatibility explicit. | Real ZIP round trip Unicode/binary/nested assets; reject corrupt same-size bytes, truncated/missing manifest/payload, path traversal, duplicate normalized path, size/quota limits. Old archives without hashes are legacy, not verified. |
| REL-07 | Assets have stable unique keys; collisions never silently overwrite. No dangling references after destructive operation. Asset URLs released only after safe commit. | Two same basenames in different folders, normalized MP3 collision, rename/delete/update referenced asset, invalid replacement; verify original bytes survive. |
| REL-08 | Recovery is discoverable at startup and explicit, with dates/names, three or more valid revisions, no cross-project mixups. Restore failure rolls back model/assets; active recovery set cannot be deleted. Exported backups remain independent of browser eviction. | Reload, list, restore, verify all fields; delete non-active set; fail render; simulate aborted IDB transaction and reopen. |
| REL-09 | Undo/redo is deterministic for all committed changes, including graph, text, choices and eventually assets. At least 100 actions; no-op does not discard redo; new edit branches history. | 100 edits, undo/redo, no-op, divergent edit, undo after save, asset rename/delete and reopen. |
| REL-10 | Drafts in open dialogs are either retained or explicitly discarded; close/switch never silently drops them. | Type without Apply, switch/close/cancel, restore draft. |
| REL-11 | Unsupported host, denied storage, failed plugin activation and offline operation are visible and safe; never silently fall back to a destructive native editor. | Missing API, denied IDB, version mismatch, unplug network; inspect clear error and preserved project. |
| REL-12 | Preview and export execute same story semantics; export does not modify creator project. Player saves are isolated per game. Imported scripts cannot execute in the editor origin. | Preview from middle, choices, variables, map/hidden-object plugin; compare exported game trace, verify two games' saves, malicious fixture isolated. |

## P1: Creator experience

| ID | Expected behavior | Regression scenario |
|---|---|---|
| UX-01 | Single project workspace with story tree, graph, writing and stage; views share one model. | Write 20 lines, rearrange scenes, change character and see same state in all views. |
| UX-02 | No-code scene composition, reusable characters/expressions/background/audio; inspector and asset picker searchable, drag/drop optional. | Create two-character scene, reuse assets and replace one with explicit reference update. |
| UX-03 | Graph supports pan/zoom, keyboard/touch, connect/disconnect choice ports, selection, fit and validation. | Branch and merge, detect unreachable scene/dangling link, navigate 500 blocks. |
| UX-04 | Authoring on phone/tablet/desktop without clipping essential controls; touch targets 44px; keyboard focus, accessible labels, no hover-only actions. | At 360x800, 390x844, 768x1024, 1920x1080, create/edit/preview, no inaccessible buttons or horizontal page overflow; keyboard-only. |
| UX-05 | Player truly adapts to portrait/landscape: readable text, safe areas, reachable choices, optional per-layout art framing. | Preview and export same scene at four viewport sizes, assert dialogue/choices within viewport, rotate mid-scene without reset. |
| UX-06 | Instant playtest at selected dialogue, clear errors and return to same editor selection. | Start from middle, branch, stop; preserve project, unsaved state and selection. |
| UX-07 | Localization is part of model; missing translations shown, fallback explicit; Unicode round trips. | Japanese/French/English, localized images, missing strings, export. |
| UX-08 | Large projects remain responsive; background checkpoint doesn't freeze authoring; clear progress/cancel for heavy work. | 500 scenes, 10k lines, 100 MB assets; profile p95 edit latency target <100ms on reference desktop; record device. |

## P2: Extensibility and distribution

| ID | Expected behavior | Regression scenario |
|---|---|---|
| EXT-01 | Versioned manifest, explicit capabilities, one activation per ID, clean disable, failures isolated; editor and runtime separate. | Concurrent activate, incompatible version, failure/retry, concurrent disable. |
| EXT-02 | Plugins provide no-code configuration, runtime UI, state schema/migration and named outcomes. No permanent edits to host. | Install quiz; configure choices/score/outcomes; preview/export; save/reload; disable with explicit dependency warning. |
| EXT-03 | Same shared modules and fixtures work with both host adapters. Native data lossless; unsupported plugin data preserved or explicit conversion error. | Tuesday 1→archive→Tuesday 2→archive roundtrip when licensed runtime exists; compare semantic trace. |
| EXT-04 | Installable offline editor, independent project backups and standalone export; upgrades never overwrite projects. | Offline reload, upgrade loader, recover older project, play exported web game without editor. |

## Test strategy and release gate

- Unit/contract: pure queue, registry, archives, folder staging, history; fault injection. Run `npm test`. No skipped tests allowed for release; install dev dependency JSZip or set JSZIP_PATH. Adapter tests simulate browser globals (not real UI).
- Browser storage: real Chromium IndexedDB transaction, close/reopen, Blob integrity, revision retention and delete (`python tests/browser_smoke.py`).
- Upstream integration: install against pinned upstream; run `python tests/editor_e2e.py`. Use real Chromium, actual editor, native folder input, save cancellation, recovery after reload, real ZIP download/restore. CI runs all three suites. Further P0 tests listed below remain required.
- Manual/device: run the golden workflow with a nontechnical creator on actual phone/tablet/desktop; record observed failures and time. No fake passing statuses for unimplemented behavior.
- Release criteria: all P0 scenarios implemented and passing on real browser + at least one recovery drill and actual mobile device; then P1/P2 separately. New failing tests reproduce every defect before fixes. No "production-ready" label until these gates are met.

## Current traceability (2026-11-29)

27 Node tests executed locally: 27 passed, 0 failed, 0 skipped, using actual JSZip 3.10.1 plus simulated ZIP/fault tests. Browser storage run blocked by environment administrator navigation policy. Upstream integration requires downloaded upstream source; network unavailable in this environment. Browser tests are not counted as passed. REL-01/08 real storage crash + quota, REL-02/03 real UI switching, REL-07 reference-aware asset updates, REL-09 asset history, REL-10 drafts, REL-11 failure-safe startup, REL-12 preview isolation/export and UX/EXT beyond the registry are not completed. The 512 MiB asset limit is a current implementation constraint, not a target.

Checkpoint status now separates pending, failed, saved and newer unsaved edits; the two added status regressions initially failed and now pass. Actual UI integration remains unverified.
