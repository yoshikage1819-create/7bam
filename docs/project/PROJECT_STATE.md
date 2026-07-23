# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active. M4-DS-04 Photo cutout feasibility is on HOLD without being passed or rejected, and M4-DS-05 remains not started. Active work is the independent M-005 Video Gate; `M5-VP-01` and `M5-VP-02a` are complete, and the next task is the read-only `M5-VP-02b` decision preflight.

## Current Objective

Prepare `M5-VP-02b`, a read-only decision preflight for the processed Video output contract. Compare viable iOS/Expo boundaries and identify the decisions required for codec/container, resolution, byte policy, metadata, thumbnail, cancellation, and cleanup before any native/media dependency or implementation is authorized.

## Definition of Done

- Produce a concise decision packet that separates confirmed M5 invariants from unresolved output-policy choices.
- Compare official iOS and Expo SDK 57 capabilities without treating picker, playback, thumbnail, or export APIs as proof of the complete product pipeline.
- Keep Video entry points and mutations OFF and preserve the invariant that original long Video never reaches the Server, logs, or crash reports.
- Do not start native/media implementation until the smallest output contract and measurement acceptance criteria are explicit.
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

## In Progress

- No implementation mutation is active at this snapshot.
- The next task is `M5-VP-02b`, a read-only output-profile and native-boundary decision preflight.
- The contract at `3803c01` is a local safety boundary only. It does not pass M5 or validate picking, trimming, compression, thumbnail, upload, inspection, promotion, cleanup, playback, accessibility, or device behavior.

## Blocked

- Native Swift compile, Apple Vision execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- The Product Owner has not created a paid Apple Developer account because of cost. EAS Build, Apple enrollment/account/credential operations, device registration, signing, and any associated cost require a later explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.
- M5 codec/container allowlist, resolution/byte limits, processing target, cleanup timing, and several failure/retry details remain TBD in canonical documents.
- M5 worker, cost, Privacy, processor, Secret, quarantine, and external-service choices are not approved. Server-side implementation and upload/runtime proof cannot start from local assumptions.

## Next Actions

1. Complete `M5-VP-02b` as a read-only comparison of processed output-profile options and native/Expo boundaries using current primary documentation.
2. Ask the Product Owner only for choices that materially change compatibility, quality, Privacy, cost, or implementation scope.
3. After an output contract is approved, select one dependency/native feasibility slice and run it through Codex CLI in a visible terminal.
4. Keep Video feature OFF and do not upload original or processed media, add a worker/service/dependency, use a Secret, or incur cost without the corresponding decisions and explicit approval.
5. Preserve the M4 HOLD and resume its approved native/device Gate only after future Apple Developer and cost approval.

## Active Decisions

- `DEC-021` — current 7bam is isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, and prompts.
- `DEC-023` — Page-direct fixed-pen Doodle, bundled Sticker baseline, and gated on-device Photo cutout scope.
- `DEC-024` — long-running chat handoffs use repository-verified checkpoints and a concise current-state snapshot without duplicating existing canonical decisions or operating rules.
- `DEC-025` — new code implementation runs through Codex CLI in a visible local terminal and is re-audited by the commander Chat.
- `DEC-026` — iOS identity is `com.kodaisaito.zine`; paid Apple Developer enrollment and Apple / EAS external setup are deferred.
- `DEC-027` — M4-DS-04 remains HOLD/unpassed and M4-DS-05 remains not started while active work moves to the independent M-005 read-only preflight; Video remains feature OFF.

## Open Questions

- Which M5 device-side codec/container, resolution, byte, and compression profile should become the accepted output contract?
- Which server/worker boundary will inspect duration, signature, bytes, codec, and malformed media, and what are its cost and Secret requirements?
- What cleanup deadlines and retry/offline behavior are approved for failed, discarded, and abandoned quarantine media?
- Which current local-only Video contract or state test can be implemented without prematurely deciding those TBDs?
- Should the first processed-output candidate target H.264/AAC in an MPEG-4 container at a fixed resolution, or another explicitly approved compatibility/quality profile?
- What thumbnail format/size and metadata-stripping evidence are required before local output can be considered ready for quarantine?
- M4 questions remain open: native Swift compile, eligible iOS 17+ device, paid Apple enrollment/build approval, device measurements, and human cutout-quality review.

## Verification Status

Freshly executed during commander takeover and governance audit on 2026-07-23:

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

2026-07-23 JST

## Latest Handoff

[2026-07-23-1638-project-handoff.md](../handoffs/2026-07-23-1638-project-handoff.md)
