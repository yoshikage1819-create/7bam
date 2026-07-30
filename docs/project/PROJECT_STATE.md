# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active. M4-DS-04 Photo cutout feasibility is on HOLD without being passed or rejected, and M4-DS-05 remains not started. Active work is the independent M-005 Video Gate. `M5-VP-01`, `M5-VP-02a`, and the `M5-VP-02b` output-profile decision preflight are complete. `M5-VP-03a` now has a commander-audited, source-ready, fixture-only local measurement harness pending later native/device validation.

## Current Objective

Preserve the audited `M5-VP-03a` measurement-only boundary until native/device validation is explicitly approved and available. The local module may process only an app-private fixture, records actual Clip/Thumbnail inspection evidence, suppresses late results after cancellation, and immediately removes all job output. Video UI, upload, promotion, Server work, and M5 passage remain prohibited.

## Definition of Done

- Keep the first Spike profile at H.264, source-audio-only AAC, MP4, display-oriented caps of 960 × 540 without upscaling, SDR BT.709, and an orientation-applied metadata-free JPEG Thumbnail capped at 512.
- Accept only a file URL strictly under an explicit app-private fixture root; do not add Photo Picker or user-library access.
- Return actual file inspection, timing, process-footprint, device-reference, cancellation, and coherent zero-residue cleanup evidence without returning the source path or filename.
- Treat output as measurement only. Keep upload, promotion, Post creation, M5 passage, and Video entry points OFF.
- Keep Video entry points and mutations OFF and preserve the invariant that original long Video never reaches the Server, logs, or crash reports.
- Do not infer a hard byte ceiling, frame-rate allowlist, audio channel/sample-rate allowlist, Server cleanup deadline, or Server implementation.
- Continue to treat M4-DS-04 as HOLD/unpassed and M4-DS-05 as not started.

## Completed

- PHASE 0–5 documentation and audit baseline; PHASE 6 conditionally enabled.
- Local Git repository and Expo / React Native / TypeScript shell.
- Today, Reader, Group, and Editor resilient local mock states.
- Page-local fixed-pen Doodle, shared 20-operation history, local revision/conflict mock, and SVG freehand slice.
- Provisional code-native bundled Sticker Placement sharing the Doodle history.
- `a94239e`: compile-ready Apple Vision cutout prototype scaffold with synthetic fixtures, cancel/late-result suppression, private temporary PNG, cleanup, optional-module fail-closed behavior, and isolated harness.
- `5644bd7`: repository-local `project-handoff` Skill, routing files, current-state snapshot, and verified checkpoints committed as an isolated 13-file governance change.
- `M4-DS-04p-02a`: read-only build preflight completed with result `SOURCE FIX REQUIRED`. Static Expo SDK 57 autolinking and module DSL checks passed; no definite Swift source compile blocker was found, but native compilation remains unverified.
- `18d7b33`: dependency-free one-build measurement harness added process-footprint sampling, true-alpha inspection, cancellation latency, cleanup/residue diagnostics, invalid/high-workload/orientation/P3-HDR synthetic fixtures, 10-run history, and device/lifecycle metadata.
- `7a33dab`: cancellation terminal results now derive cleanup absence and temp evidence from one diagnostics snapshot; fail-closed validation and negative tests reject contradictory cleanup metadata.
- `M4-DS-04p-02b` / `M4-DS-04p-02c`: local source-readiness implementation and commander audit completed. No Critical or High source finding remains from the current static audit.
- `0500ce9` / `M4-DS-04p-03a`: root `.easignore` now preserves the complete `.gitignore` boundary and adds exact root-anchored exclusions for the five protected concurrent-work files. A dependency-free static test guards the boundary.
- `f26c698` / `M4-DS-04p-03b`: `app.json` now resolves the approved iOS bundle identifier `com.kodaisaito.zine`; `eas.json` contains only the future `m4-device-measurement` internal physical-device profile, with a fail-closed static configuration test.
- `DEC-025`: future code implementation is run through Codex CLI in a visible local terminal and re-audited by the commander Chat instead of being delegated to the separate code Chat.
- `DEC-026`: the iOS bundle identifier is confirmed, while paid Apple Developer enrollment and all Apple / EAS external setup remain deferred.
- `60caf2c`: the verified iOS identity, future measurement profile boundary, validation state, and deferred external setup were recorded in governance.
- `DEC-027`: M4-DS-04 is held without changing its Gate result; active work moves to the independent M-005 Video read-only preflight while Video remains OFF.
- `7bfaa0a`: phase checkpoint records M4 HOLD and the independent M5 preflight boundary.
- `M5-VP-01`: read-only Repository and official-source feasibility preflight completed. The Repository had no Video implementation or media dependencies; local contract work was ready, while native output policy and server/external boundaries remained blocked by TBDs.
- `3803c01` / `M5-VP-02a`: dependency-free fail-closed Video Gate contract and tests now reject original-source provenance, invalid 1–5 second boundaries, missing local evidence/idempotency, and incomplete server-policy evidence. Video remains OFF and no runtime operation is implemented.
- `M5-VP-02b`: Product Owner approved the first local Spike output profile and measurement-only cancellation, metadata-inspection, and cleanup boundary while leaving byte and Server policy unapproved.
- `M5-VP-03a`: source-ready Expo iOS local module and dependency-free TypeScript contract/tests now trim an app-private fixture with AVFoundation, generate and inspect a saved JPEG Thumbnail, return actual output evidence, suppress late cancellation results, and immediately clean Clip/Thumbnail/partial files. No UI, picker, upload, Server, dependency, or external operation was added.

## In Progress

- No implementation mutation is active at this snapshot.
- `M5-VP-03a` passed the commander Chat's independent local Repository, Git, and validation audit at `8347f23`.
- The current code is source-ready evidence only. It does not pass M5 or validate Swift compilation, device execution, actual codec/color/metadata output, visual quality, playback, upload, Server inspection, promotion, or accessibility behavior.

## Blocked

- Native Swift compile, Apple Vision / AVFoundation execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- The Product Owner has not created a paid Apple Developer account because of cost. EAS Build, Apple enrollment/account/credential operations, device registration, signing, and any associated cost require a later explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.
- The first local Spike codec/container/resolution/color/Thumbnail target is approved, but a hard byte ceiling, frame-rate allowlist, audio channel/sample-rate allowlist, Server cleanup deadline, and several failure/retry details remain TBD.
- M5 worker, cost, Privacy, processor, Secret, quarantine, and external-service choices are not approved. Server-side implementation and upload/runtime proof cannot start from local assumptions.

## Next Actions

1. Validate Swift compilation and actual AVFoundation output only in a later explicitly approved Apple/iOS environment; do not treat Windows Metro/autolinking as native proof.
2. Record actual bytes for every approved private fixture before proposing a hard byte ceiling or any upload/promotion path.
3. Keep Video feature OFF and do not upload original or processed media, add a worker/service/dependency, use a Secret, or incur cost without the corresponding decisions and explicit approval.
4. Preserve the M4 HOLD and resume its approved native/device Gate only after future Apple Developer and cost approval.

## Active Decisions

- `DEC-021` — current 7bam is isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, and prompts.
- `DEC-023` — Page-direct fixed-pen Doodle, bundled Sticker baseline, and gated on-device Photo cutout scope.
- `DEC-024` — long-running chat handoffs use repository-verified checkpoints and a concise current-state snapshot without duplicating existing canonical decisions or operating rules.
- `DEC-025` — new code implementation runs through Codex CLI in a visible local terminal and is re-audited by the commander Chat.
- `DEC-026` — iOS identity is `com.kodaisaito.zine`; paid Apple Developer enrollment and Apple / EAS external setup are deferred.
- `DEC-027` — M4-DS-04 remains HOLD/unpassed and M4-DS-05 remains not started while active work moves to the independent M-005 read-only preflight; Video remains feature OFF.

## Open Questions

- What hard byte ceiling, if any, should be approved after device measurements?
- Are any frame-rate, audio channel, or audio sample-rate allowlists required after actual fixture evidence is available?
- Which server/worker boundary will inspect duration, signature, bytes, codec, and malformed media, and what are its cost and Secret requirements?
- What cleanup deadlines and retry/offline behavior are approved for failed, discarded, and abandoned quarantine media?
- M4 questions remain open: native Swift compile, eligible iOS 17+ device, paid Apple enrollment/build approval, device measurements, and human cutout-quality review.

## Verification Status

Freshly executed for `M5-VP-03a` on 2026-07-30:

- `node --test tests/video-measurement-harness.test.mjs` — passed, 11/11 for `M5-VP-03a` on Windows.
- `npm.cmd test` — passed, 122/122 after the final `M5-VP-03a` contract adjustment.
- `npm.cmd run typecheck` — passed after the final contract adjustment.
- `npm.cmd run lint` — passed after the final contract adjustment.
- Expo Modules Autolinking `resolve` and `verify` for Apple — passed and found `video-measurement` and `vision-cutout`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export; it did not compile Swift or run AVFoundation.
- Commander re-audit after `8347f23` repeated the focused 11/11 test, full 122/122 test, typecheck, lint, Apple autolinking resolve/verify, 715-module iOS Metro export, committed scope review, and Git checks successfully.

Previously executed during commander takeover and governance audit on 2026-07-23:

- `node --test tests/video-gate.test.mjs` — passed, 9/9 at `3803c01`.
- `npm.cmd test` — passed, 111/111 at `3803c01`.
- `npm.cmd run typecheck` — passed at `3803c01`.
- `npm.cmd run lint` — passed at `3803c01`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export at `3803c01`; this did not compile or run native Video code.
- `git show --check 3803c01`, `git diff --check`, and `git diff --cached --check` — passed.
- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 102/102 at `f26c698`.
- `node --test tests/vision-cutout-prototype.test.mjs` — passed, 14/14 at `7a33dab`.
- `node --test tests/eas-upload-boundary.test.mjs` — passed, 1/1 at `0500ce9`.
- `node --test tests/ios-measurement-build-config.test.mjs` — passed, 1/1 at `f26c698`.
- Expo public config — resolved `ios.bundleIdentifier` as `com.kodaisaito.zine` at `f26c698`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export at `f26c698`; this did not compile Swift or validate signing.
- Expo Modules Autolinking `resolve` and `verify` for Apple/iOS — passed and found `vision-cutout` at `7a33dab`.
- `git diff --check` and `git diff --cached --check` — passed.

Read-only `M4-DS-04p-02a` preflight on 2026-07-23:

- No application/config change exists between `a94239e` and the governance-only successor commit.
- Expo Modules Autolinking `resolve` and `verify` for Apple/iOS — passed and found `vision-cutout`.
- Expo prebuild config — found the local module but exposed missing explicit app identity as `com.placeholder.appid`.
- Expo Modules Core SDK 57 source — confirmed `AsyncFunction.runOnQueue` and `OnDestroy` availability.
- Swift/Xcode/CocoaPods/EAS CLI — unavailable in the current Windows environment; native compile was not run.
- The source now includes device/OS, sampled memory, cancellation-latency, cleanup-verification, synthetic orientation/P3-HDR, lifecycle, and repeated-run evidence. Real-fixture quality and native runtime behavior remain unverified.

Previously executed during the 09:15 initial handoff on 2026-07-23:

- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed, iOS Metro export with 715 modules.
- `quick_validate.py` for `project-handoff` with UTF-8 mode — passed.
- Handoff template — 19 required numbered headings found.

The Metro export does not compile Swift or prove native iOS behavior. The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking and is not a reason to add `type: module` without a separate compatibility review. M4-DS-04 remains unpassed and M4-DS-05 remains not started.

## Last Updated

2026-07-30 JST

## Latest Handoff

[2026-07-23-1638-project-handoff.md](../handoffs/2026-07-23-1638-project-handoff.md)
