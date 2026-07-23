# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active. Work has advanced from M0/M1 local mocks into the M4 Editor-expression technical slices. The current subphase is the M4-DS-04 Photo cutout feasibility Gate; product implementation M4-DS-05 has not started.

## Current Objective

Resolve the `SOURCE FIX REQUIRED` result from read-only preflight `M4-DS-04p-02a` without starting an external build. First delegate a bounded native measurement-metadata slice to the separate code task. Keep EAS configuration blocked until an explicit bundle identifier and account/device/cost approvals exist.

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

## In Progress

- No implementation mutation is active at this snapshot. The next bounded implementation is native measurement metadata for the existing M4-DS-04 prototype, delegated to the separate code task.
- EAS build configuration is not ready: `eas.json` and an approved explicit iOS bundle identifier are absent, and the current prebuild config resolves only a placeholder identifier.

## Blocked

- Native Swift compile, Apple Vision execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- EAS Build, Apple account/credential operations, device registration, and any associated cost require explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.

## Next Actions

1. Delegate `M4-DS-04p-02a-fix-01`: add the minimum native/TypeScript measurement metadata needed for device, OS, memory, cancellation, and cleanup evidence without new dependencies or external actions.
2. Review that isolated code result and local commit; keep real Photo Picker, formal Sticker Asset, Page Placement, EAS setup, and M4-DS-05 out of scope.
3. Obtain a Product Owner decision for the explicit iOS bundle identifier, then prepare a separate internal-device EAS profile only after that decision.
4. Confirm Expo account/quota, Apple Developer access, signing permission, iOS 17+ device, Developer Mode, registration, and possible cost before external action.
5. Run `M4-DS-04p-02b` on an iOS 17+ device only after source readiness, then obtain the human visual-quality decision before considering M4-DS-04 passed.

## Active Decisions

- `DEC-021` — current 7bam is isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, and prompts.
- `DEC-023` — Page-direct fixed-pen Doodle, bundled Sticker baseline, and gated on-device Photo cutout scope.
- `DEC-024` — long-running chat handoffs use repository-verified checkpoints and a concise current-state snapshot without duplicating existing canonical decisions or operating rules.

## Open Questions

- Does the current Swift module compile under Expo SDK 57 / RN 0.86 New Architecture in a real development build?
- Which available iPhone is the oldest supported iOS 17+ test device?
- Are EAS and Apple Developer accounts available, and would the required build incur cost?
- What processing-time, memory, output-size, orientation, HDR/color, and cancellation results occur on device?
- Does cutout quality for people, pets, hair, and general objects pass human visual review?
- What production pixel/byte limits and retention details should be accepted if the Gate passes?

## Verification Status

Freshly executed during commander takeover and governance audit on 2026-07-23:

- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 98/98.
- `git diff --check` and `git diff --cached --check` — passed.

Read-only `M4-DS-04p-02a` preflight on 2026-07-23:

- No application/config change exists between `a94239e` and the governance-only successor commit.
- Expo Modules Autolinking `resolve` and `verify` for Apple/iOS — passed and found `vision-cutout`.
- Expo prebuild config — found the local module but exposed missing explicit app identity as `com.placeholder.appid`.
- Expo Modules Core SDK 57 source — confirmed `AsyncFunction.runOnQueue` and `OnDestroy` availability.
- Swift/Xcode/CocoaPods/EAS CLI — unavailable in the current Windows environment; native compile was not run.
- Current harness records duration, dimensions, output bytes, MIME, and alpha, but not sufficient device/OS, memory, cancellation-latency, cleanup-verification, real-fixture, orientation, HDR/color, or repeated-run evidence for the first external build.

Previously executed during the 09:15 initial handoff on 2026-07-23:

- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed, iOS Metro export with 715 modules.
- `quick_validate.py` for `project-handoff` with UTF-8 mode — passed.
- Handoff template — 19 required numbered headings found.

The Metro export does not compile Swift or prove native iOS behavior. The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking and is not a reason to add `type: module` without a separate compatibility review. M4-DS-04 remains unpassed and M4-DS-05 remains not started.

## Last Updated

2026-07-23 JST

## Latest Handoff

[2026-07-23-0946-project-handoff.md](../handoffs/2026-07-23-0946-project-handoff.md)
