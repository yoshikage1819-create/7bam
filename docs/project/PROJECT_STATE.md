# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active. Work has advanced from M0/M1 local mocks into the M4 Editor-expression technical slices. The current subphase is the M4-DS-04 Photo cutout feasibility Gate; product implementation M4-DS-05 has not started.

## Current Objective

Perform `M4-DS-04p-02a`, a read-only native-build preflight for commit `a94239e`. Audit Swift compile readiness, Expo CNG/EAS requirements, measurement readiness, account/device prerequisites, external actions, and possible cost before any iOS development build is started.

## Definition of Done

- Classify the preflight as `READY FOR APPROVAL`, `SOURCE FIX REQUIRED`, `ACCOUNT / DEVICE BLOCKED`, or `HOLD`.
- Identify any source correction required before consuming an external iOS build.
- Separate locally decidable technical work from EAS, Apple credential, device, cost, and visual-quality gates.
- Produce a one-build device checklist without changing files or starting external actions.
- Continue to treat M4-DS-04 as unpassed and M4-DS-05 as not started.

## Completed

- PHASE 0–5 documentation and audit baseline; PHASE 6 conditionally enabled.
- Local Git repository and Expo / React Native / TypeScript shell.
- Today, Reader, Group, and Editor resilient local mock states.
- Page-local fixed-pen Doodle, shared 20-operation history, local revision/conflict mock, and SVG freehand slice.
- Provisional code-native bundled Sticker Placement sharing the Doodle history.
- `a94239e`: compile-ready Apple Vision cutout prototype scaffold with synthetic fixtures, cancel/late-result suppression, private temporary PNG, cleanup, optional-module fail-closed behavior, and isolated harness.
- Repository-local `project-handoff` Skill, routing files, current-state snapshot, and verified checkpoints are prepared in the current uncommitted change set.

## In Progress

- No implementation mutation is active. The next planned task is the read-only `M4-DS-04p-02a` preflight.
- The project-handoff infrastructure and checkpoints are uncommitted and require an isolated local review/commit before they are durable in Git history.

## Blocked

- Native Swift compile, Apple Vision execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- EAS Build, Apple account/credential operations, device registration, and any associated cost require explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.

## Next Actions

1. Review and create an isolated local commit for the project-handoff Skill and documentation changes; do not include the five protected parallel-work files.
2. Run the read-only `M4-DS-04p-02a` build preflight against `a94239e` and the committed handoff baseline.
3. If `SOURCE FIX REQUIRED`, implement only the minimum local technical correction and rerun local validation.
4. If `READY FOR APPROVAL`, request approval only for required external account/credential actions and possible build cost.
5. Run `M4-DS-04p-02b` on an iOS 17+ device, then obtain the human visual-quality decision before considering M4-DS-04 passed.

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

Freshly executed for the 09:46 handoff on 2026-07-23:

- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 98/98.
- `git diff --check` and `git diff --cached --check` — passed.

Previously executed during the 09:15 initial handoff on 2026-07-23:

- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed, iOS Metro export with 715 modules.
- `quick_validate.py` for `project-handoff` with UTF-8 mode — passed.
- Handoff template — 19 required numbered headings found.

The Metro export does not compile Swift or prove native iOS behavior. The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking and is not a reason to add `type: module` without a separate compatibility review.

## Last Updated

2026-07-23 JST

## Latest Handoff

[2026-07-23-0946-project-handoff.md](../handoffs/2026-07-23-0946-project-handoff.md)
