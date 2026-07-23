# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-07-23 09:46:29 +09:00`
- Branch: `main`
- HEAD: `a94239ee28038e67122b939625878124e970f1c0` (`a94239e chore: scaffold Apple Vision cutout prototype`)
- Working directory: `C:\7bam`
- Reason: `新しい指揮官Chatへ移行するためのverified checkpoint`
- Source role: Long-running commander / project coordinator chat
- Successor role: New commander / project coordinator chat; implementation remains delegated to the separate code chat when appropriate

## 2. Project Mission

7bam is an iOS closed-beta product for private groups of 3–5 close members to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video, Public, destructive Group operations, and production integrations remain gated.

## 3. Current Objective

Move the project to a new commander chat without losing verified state. After the handoff-only change set is reviewed and locally committed, perform the read-only `M4-DS-04p-02a` preflight for `a94239e`: audit Swift compile readiness, Expo CNG/EAS requirements, measurement readiness, account/device prerequisites, external actions, and possible cost before any iOS development build. Do not start M4-DS-05.

## 4. Current Phase

PHASE 6 implementation is active. M0/M1 local shell and resilient screen mocks have progressed into M4 Editor-expression slices. Page-direct Doodle and provisional bundled Sticker Placement exist. Photo cutout remains at the M4-DS-04 feasibility Gate; its source-only Apple Vision prototype is committed but has not been compiled, executed on device, or accepted.

## 5. Verified Current State

- Repository root: `C:\7bam`; branch: `main`; `HEAD`: `a94239e`.
- Expo `57.0.7`, React Native `0.86.0`, React `19.2.3`, TypeScript `6.0.3`, and `react-native-svg` `15.15.4` remain the recorded baseline.
- `a94239e` contains the isolated `modules/vision-cutout` local Expo module, TypeScript state machine, synthetic-fixture harness, cancel/late-result suppression, temp PNG cleanup boundaries, and 12 prototype tests.
- No Git remote or upstream is configured. Stash is empty and only `C:/7bam` is listed as a worktree.
- Fresh lint, typecheck, and 98/98 tests passed during this handoff. Tracked and staged diff checks passed.
- The handoff Skill/governance infrastructure remains uncommitted. Five parallel-work files remain untracked and untouched.
- No application, package, lockfile, native prototype source, asset, or protected file changed during this handoff execution.

## 6. Completed Work

- `e1a3a76` through `343d096`: Expo shell and resilient Today, Reader, Group, and Editor local mock slices.
- `2ec7066`: canonical Page-direct Doodle, bundled Sticker, Photo-cutout Gate, and reuse boundaries.
- `895723a`, `63f1caa`, `4ecf316`: Doodle local state, shared revision/history, and SVG freehand slice.
- `b499901`: approved `react-native-svg@15.15.4` dependency.
- `71c1e50`: provisional bundled Sticker Placement sharing the 20-operation Page history with Doodle.
- `a94239e`: compile-ready Apple Vision cutout prototype scaffold; not a native-build or M4-DS-04 Gate pass.
- Uncommitted: repository-local `project-handoff` Skill, `DEC-024`, routing files, current project state, and the 09:15 and 09:46 verified checkpoints.

## 7. Decisions and Rationale

- **Accepted — DEC-021:** current 7bam remains isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, packages, and prompts.
- **Accepted — DEC-023:** Doodle is Page-direct with a fixed beta pen; bundled Sticker Placement is the baseline; self-owned Photo cutout remains behind an on-device technical and human visual Gate.
- **Accepted — DEC-024:** long-running chat transfer uses repository-verified timestamped handoffs plus concise project state without duplicating existing Decision or operating-rule canon.
- **Prototype only:** Apple Vision `VNGenerateForegroundInstanceMaskRequest` through a small local Expo module is the first technical candidate. It is not an accepted product feature.
- **Proposed next action:** commit the handoff-only files locally, then perform `M4-DS-04p-02a` before any external build or cost.
- **Undecided:** device floor, cutout quality threshold, memory/performance limits, output limits, HDR/color behavior, and whether M4-DS-04 passes.
- No new durable product or architecture decision was added during this handoff execution.

## 8. Rejected or Superseded Approaches

- Do not use `mewri-ship-beta`, old Mewri / old 7bam material, legacy handoffs, archives, schemas, packages, or prompts as current implementation input.
- Third-party background-removal wrappers and Server/remove.bg-style processing are not selected for this prototype because of compatibility, cancellation/cleanup, Privacy, external fallback, and cost surfaces.
- Photo Picker, formal cutout Sticker Asset, Page Placement, and M4-DS-05 must not start before the feasibility Gate passes.
- Doodle must not become a white-background reusable Asset; brush, palette, eraser, and stroke selection remain outside beta.
- `docs/project/DECISIONS.md` and `OPERATING_RULES.md` route to existing canon rather than creating duplicate sources of truth.

## 9. Files and Components Changed

This handoff execution changed only:

- `docs/project/PROJECT_STATE.md`
- `docs/handoffs/2026-07-23-0946-project-handoff.md`

The complete uncommitted handoff/governance set now contains:

- `.agents/skills/project-handoff/SKILL.md`
- `.agents/skills/project-handoff/agents/openai.yaml`
- `.agents/skills/project-handoff/references/handoff-template.md`
- `.agents/skills/project-handoff/scripts/create-handoff.ps1`
- `AGENTS.md`
- `docs/INDEX.md`
- `docs/00-governance/decisions-and-changes.md`
- `docs/project/PROJECT_STATE.md`
- `docs/project/DECISIONS.md`
- `docs/project/OPERATING_RULES.md`
- `docs/handoffs/README.md`
- `docs/handoffs/2026-07-23-0915-project-handoff.md`
- `docs/handoffs/2026-07-23-0946-project-handoff.md`

## 10. Git and Working Tree State

- Branch: `main`
- HEAD: `a94239ee28038e67122b939625878124e970f1c0`
- Upstream/remotes: none configured
- Worktrees: only `C:/7bam`
- Stash: empty
- Staged: none
- Tracked unstaged: `AGENTS.md`, `docs/INDEX.md`, `docs/00-governance/decisions-and-changes.md`
- Untracked handoff work: `.agents/skills/project-handoff/`, `docs/project/`, `docs/handoffs/`
- Protected parallel work: `artifacts/7bam-project-guide.html`, `data/gpt-5.6-benchmarks.csv`, `data/gpt-5.6-source-index.csv`, `docs/gpt-5.6-benchmark-report.md`, `docs/gpt-5.6-routing-policy.md`
- Do not discard any uncommitted change. Do not read, edit, delete, move, stage, or commit the protected five files.
- No extra Git worktree was found, but multiple chats may share this filesystem; recheck ownership before editing.

## 11. Commands and Tests Executed

Executed fresh during this 09:46 handoff:

- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 98/98.
- `git diff --check` — passed.
- `git diff --cached --check` — passed; staging is empty.
- Git status, recent commits, upstream, remotes, stash, worktrees, untracked files, canonical M4 routing, and active risks — inspected.
- `create-handoff.ps1 -Preview` and Write mode — produced this timestamped checkpoint.

Not rerun during this execution:

- iOS Metro export. It passed with 715 modules during the 09:15 handoff and no application source changed afterward.
- Swift compile/native iOS build. These have never been validated in the Windows environment.

The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking. Do not change package module type merely to silence it.

## 12. Known Failures and Blockers

- No current lint, typecheck, JavaScript/TypeScript test, or diff-check failure is known.
- Swift compile, CocoaPods integration, native iOS build, Apple Vision execution, and device installation remain unverified because the current environment is Windows without Xcode.
- An EAS or separate-Mac route may be required. EAS project/account writes, Apple signing/credentials, device registration, and possible cost require approval.
- Real cutout quality requires human visual review; synthetic fixtures do not prove people, pet, hair, or general-object quality.
- The handoff infrastructure is not durable in Git until its isolated local commit is created.

## 13. Open Questions

- Does `VisionCutoutModule.swift` compile under Expo SDK 57 / RN 0.86 New Architecture?
- Is a usable Mac/Xcode route available, or is EAS required?
- Are EAS and Apple Developer accounts available, and would the build incur cost?
- Which iOS 17+ devices are available for oldest/small/standard-device measurement?
- Do cancellation, cleanup, repeated processing, memory, orientation, alpha, HDR, and color handling work on device?
- Does human review accept representative rights-cleared cutout fixtures?
- What production output and retention limits should be accepted if the Gate passes?

## 14. Assumptions and Unverified Information

- `compile-ready` describes static source preparation only; Swift compile success is unverified.
- Expo autolinking has been structurally checked, but CocoaPods/native linkage is unverified.
- Apple Vision behavior in Simulator and across supported chipsets is unverified.
- EAS login, plan/quota, Apple membership, credentials, registered devices, and build cost are unconfirmed.
- No real-device VoiceOver, Dynamic Type, Safe Area, memory, battery, thermal, orientation, alpha, HDR, or Display-P3 evidence exists.
- The technical conclusion remains `C. PROTOTYPE REQUIRED`; it is not an M4-DS-04 Gate pass.

## 15. Risks and Watchouts

- A Metro export may stay green while Swift fails to compile.
- Spending an external build before static preflight and instrumentation readiness may create avoidable cost and rework.
- Vision cancellation may not be immediate; stale-result suppression and temp cleanup require device verification.
- Large raster buffers can cause high peak memory even when PNG output is small.
- Expo's iOS 16.4 baseline is lower than the chosen Vision API's iOS 17 requirement; unsupported devices must fail closed.
- Source/string structure tests do not guarantee native behavior, rendering, touch, focus, or VoiceOver behavior.
- No remote/upstream means local Git history has no configured remote backup.
- Parallel untracked files must not be mixed into the handoff commit.

## 16. Next Recommended Actions

1. **Create an isolated local handoff commit.** Reinspect the 13 handoff/governance files listed above, rerun Skill/document checks, stage exactly those paths, and commit without the protected five files. Completion: no tracked/staged handoff difference remains; protected files stay untracked; no push.
2. **Run `M4-DS-04p-02a` in read-only mode.** Audit Swift/API compile readiness, CNG/EAS requirements, harness reachability, measurement gaps, official pricing, account/device prerequisites, and a one-build checklist. Completion: classify `READY FOR APPROVAL`, `SOURCE FIX REQUIRED`, `ACCOUNT / DEVICE BLOCKED`, or `HOLD`; no files or external systems changed.
3. **Apply only required local corrections.** If preflight finds source issues, implement the smallest prototype-only fix and rerun local validation before any paid/external build.
4. **Request external/cost approval only when ready.** Present exact account, credential, device, build, and current official cost implications.
5. **Run `M4-DS-04p-02b` on iOS 17+.** Measure behavior, cancellation, cleanup, metadata, repeated-run memory, and accessibility. Human decides visual quality. M4-DS-05 remains blocked until Gate passage.

## 17. Do Not Do

- Do not use old Mewri / old 7bam material or `mewri-ship-beta`.
- Do not read, edit, delete, move, stage, or commit the five protected parallel-work files.
- Do not discard uncommitted files or run destructive Git commands.
- Do not push, merge, amend, deploy, use EAS, register devices, upload credentials, or start TestFlight without authorization.
- Do not add `expo-image-picker`, new segmentation dependencies, external image processing, Server storage, formal Sticker Asset, or Page Placement during preflight.
- Do not claim Metro export proves Swift compile, Vision behavior, device performance, accessibility, or M4-DS-04 acceptance.
- Do not add `type: module` solely to remove the Node warning.
- Do not automate visual, rights, license, or paid-service decisions that require human review.

## 18. New Chat Startup Instructions

```text
あなたはこのプロジェクトの新しい指揮官チャットです。

作業を開始する前に、次の順序で状態を確認してください。

1. ルートのAGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. docs/INDEX.mdを読み、現在の正本ルートを確認する
3. docs/project/PROJECT_STATE.mdを読む
4. docs/project/DECISIONS.mdとdocs/project/OPERATING_RULES.mdが示す正本を読む
5. C:\7bam\docs\handoffs\2026-07-23-0946-project-handoff.mdを読む
6. git statusと最近のコミットを確認する
7. 引き継ぎ内容と実際のリポジトリ状態の矛盾を確認する

引き継ぎ文書を無条件に信用せず、コード、Git状態、テスト結果で検証してください。

確認後、現在のプロジェクト目的、工程、完了済み作業、未完了作業、ブロッカー、未確認事項、次に実行する作業を簡潔に報告してください。

重大な矛盾や不可逆な判断がなければ、確認だけで停止せず、最優先の次タスクへ着手してください。
```

## 19. Acceptance Checklist

- [x] Repository authority and project-isolation rules were followed.
- [x] Branch, HEAD, staged, unstaged, untracked, upstream, and stash were checked.
- [x] Verified facts are separated from chat reports and unverified assumptions.
- [x] Test and build results identify when and how they were obtained.
- [x] Decisions use explicit status labels and preserve superseded history.
- [x] Protected or parallel changes were not modified.
- [x] No secret or personal value is included.
- [x] `PROJECT_STATE.md` points to this handoff.
- [x] The successor prompt contains this handoff's exact path.
