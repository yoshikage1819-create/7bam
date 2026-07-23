# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active. Work has advanced from M0/M1 local mocks into the M4 Editor-expression technical slices. The current subphase is the M4-DS-04 Photo cutout feasibility Gate; product implementation M4-DS-05 has not started.

## Current Objective

Hold the locally configured M4-DS-04 Photo cutout measurement prototype at `f26c698` without starting external setup. The iOS identity is fixed as `com.kodaisaito.zine`, but Apple Developer enrollment, EAS / Apple account operations, credentials, device registration, signing, native build, upload, and cost remain deferred until a later explicit approval.

## Definition of Done

- Add only the measurement evidence needed to avoid wasting the first external iOS build; do not add product Photo selection or M4-DS-05 behavior.
- Preserve local-module isolation, optional-module fail-closed behavior, cancellation/late-result suppression, and temporary cleanup.
- Keep EAS, Apple credential, device registration, cost, and visual-quality decisions behind explicit approval.
- Re-run local validation and static autolinking checks before any build request.
- Continue to treat M4-DS-04 as unpassed and M4-DS-05 as not started.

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

## In Progress

- No implementation mutation is active at this snapshot. The next Gate requires an approved native build and iOS 17+ device measurement; source readiness does not itself pass M4-DS-04.
- Local iOS identity and the minimal future internal-device EAS profile are present and statically tested. EAS CLI is unavailable locally, and no Expo / Apple account, credential, signing, or profile behavior has been validated.
- The local `.easignore` upload boundary is present and statically tested, but no EAS upload or runtime exclusion behavior has been validated.

## Blocked

- Native Swift compile, Apple Vision execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- The Product Owner has not created a paid Apple Developer account because of cost. EAS Build, Apple enrollment/account/credential operations, device registration, signing, and any associated cost require a later explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.

## Next Actions

1. Keep M4-DS-04 blocked without creating an Apple Developer account or invoking EAS until the Product Owner later approves enrollment and possible cost.
2. After that approval, confirm Expo account/quota, Apple Developer access, signing permission, iOS 17+ device, Developer Mode, and registration without exposing credentials.
3. Install or use EAS CLI only after explicit approval, validate the committed internal-device profile and `.easignore`, then stop again before any billable build or upload if cost is possible.
4. Run one approved native compile/build, then execute the dependency-free harness on the approved iOS 17+ device and collect the 10-run, cancellation, memory, cleanup, orientation, and P3/HDR evidence.
5. Obtain the human visual-quality decision with real person, pet, hair, and general-object fixtures before considering M4-DS-04 passed. Keep real Photo Picker, formal Sticker Asset, Page Placement, and M4-DS-05 out of scope until the Gate passes.

## Active Decisions

- `DEC-021` — current 7bam is isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, and prompts.
- `DEC-023` — Page-direct fixed-pen Doodle, bundled Sticker baseline, and gated on-device Photo cutout scope.
- `DEC-024` — long-running chat handoffs use repository-verified checkpoints and a concise current-state snapshot without duplicating existing canonical decisions or operating rules.
- `DEC-025` — new code implementation runs through Codex CLI in a visible local terminal and is re-audited by the commander Chat.
- `DEC-026` — iOS identity is `com.kodaisaito.zine`; paid Apple Developer enrollment and Apple / EAS external setup are deferred.

## Open Questions

- Does the current Swift module compile under Expo SDK 57 / RN 0.86 New Architecture in a real development build?
- Which available iPhone is the oldest supported iOS 17+ test device?
- When budget permits, will the Product Owner approve paid Apple Developer enrollment and the first EAS/native build cost?
- What processing-time, memory, output-size, orientation, HDR/color, and cancellation results occur on device?
- Does cutout quality for people, pets, hair, and general objects pass human visual review?
- What production pixel/byte limits and retention details should be accepted if the Gate passes?

## Verification Status

Freshly executed during commander takeover and governance audit on 2026-07-23:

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

[2026-07-23-0946-project-handoff.md](../handoffs/2026-07-23-0946-project-handoff.md)
