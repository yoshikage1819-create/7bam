# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-07-23 09:15:52 +09:00`
- Branch: `main`
- HEAD: `a94239ee28038e67122b939625878124e970f1c0` (`a94239e chore: scaffold Apple Vision cutout prototype`)
- Working directory: `C:\7bam`
- Reason: `長期化した指揮官Chatを新しいChatへ安全に移行する初回checkpoint`
- Source role: Long-running commander / project coordinator chat
- Successor role: New commander / project coordinator chat; implementation remains delegated to the separate code chat when appropriate

## 2. Project Mission

7bam is an iOS closed-beta product for private groups of 3–5 close members to contribute ordinary daily photos and turn them into a jointly edited ZINE. It avoids individual popularity and contribution ranking, keeps groups and unfinished ZINEs private, and treats the completed ZINE as the reward. Photo is the beta core. Video, Public, destructive Group operations, and external production systems remain behind explicit gates.

## 3. Current Objective

Make the Apple Vision Photo-cutout prototype ready for one efficient iOS 17+ device Gate without spending build resources prematurely. The immediate task is the read-only `M4-DS-04p-02a` preflight: audit Swift compile readiness, Expo/EAS configuration, measurement coverage, account/device requirements, possible cost, and the exact one-build test checklist. Do not start M4-DS-05.

## 4. Current Phase

PHASE 6 implementation is active. M0/M1 local-shell and resilient mock slices are complete enough to continue, and work is now in M4 Editor expression. Doodle and provisional bundled Sticker local slices exist. Photo cutout is at `M4-DS-04` feasibility, with a source-only native prototype scaffold committed but not compiled or accepted.

## 5. Verified Current State

- Repository root is `C:\7bam`; branch is `main`; `HEAD` is `a94239e`.
- Expo `57.0.7`, React Native `0.86.0`, React `19.2.3`, TypeScript `6.0.3`, and `react-native-svg` `15.15.4` are the verified baseline.
- Latest commit contains a local Expo module under `modules/vision-cutout`, a pure TypeScript prototype state machine, an isolated prototype screen, synthetic-fixture boundaries, and 12 prototype tests.
- The native module exposes capability, start, cancel, and cleanup boundaries. It has not been compiled as Swift or run through Vision.
- `package.json`, `package-lock.json`, and `app.json` were not changed by the prototype commit.
- No Git remote or upstream is configured. Only the main worktree exists. Stash is empty.
- Fresh local validation during this handoff passed: lint, typecheck, 98/98 tests, and iOS Metro export.
- The current handoff infrastructure changes are uncommitted. The five existing parallel-work files remain untracked and untouched.

## 6. Completed Work

- `e1a3a76` initial Expo shell and Today happy-path mock.
- `1bf3fcb` timezone fail-closed state and `2778bc4` Camera permission states.
- `9ff0954` Today completed/group progress, `a9f66f2` Reader, `95226df` Group overview, and `00ce7f4` Editor lock mocks.
- `343d096` resilient Reader/Group/Editor loading/error/retry states.
- `2ec7066` canonical Doodle/Sticker scope and gates.
- `895723a`, `63f1caa`, `4ecf316`: Page-direct Doodle state, shared revision/history, and SVG freehand slice.
- `b499901`: approved `react-native-svg@15.15.4` dependency.
- `71c1e50`: provisional bundled Sticker Placement with Doodle-shared 20-operation history.
- `a94239e`: compile-ready Apple Vision cutout prototype scaffold; not a native-build or product Gate pass.
- Current uncommitted work: repository-local `project-handoff` Skill, `DEC-024`, project-state routing, initial checkpoint, and root operating-rule update.

## 7. Decisions and Rationale

- **Accepted — DEC-021:** current 7bam is separate from old Mewri / old 7bam. Old skills, handoffs, code, schemas, packages, and prompts are not implementation input.
- **Accepted — DEC-023:** Doodle is drawn directly on the Page with a fixed beta pen and no reusable Doodle Asset. Bundled Sticker Placement is the baseline. Self-owned Photo cutout remains behind an on-device technical and human visual Gate.
- **Accepted — DEC-024:** long-running chat transfer uses a repository-verified timestamped checkpoint plus concise current state. Existing Decision and operating-rule canon remains single-source and is referenced through routing files.
- **Prototype only:** Apple Vision `VNGenerateForegroundInstanceMaskRequest` through a small local Expo module is the current first technical candidate. This is not an accepted product implementation and has not passed M4-DS-04.
- **Proposed next action:** perform a read-only build preflight before any EAS, Apple credential, device-registration, or paid action.
- **Undecided:** device floor, quality threshold, performance/memory limits, output limits, color/HDR handling, final Sticker artwork, and whether M4-DS-04 passes.

## 8. Rejected or Superseded Approaches

- Do not use `mewri-ship-beta`, old Mewri / old 7bam handoffs, archives, code, schemas, or package configuration for current implementation.
- Third-party background-removal wrappers and Server/remove.bg-style processing were not selected for the prototype because of compatibility, cancellation/cleanup, Privacy, external fallback, or cost surfaces.
- Do not implement Photo Picker, formal derived Sticker Asset, Page Placement, or M4-DS-05 before the feasibility Gate passes.
- Do not convert Doodle into a white-background reusable Asset. Brush, palette, eraser, and stroke selection remain outside beta.
- Do not create duplicate canonical Decision or operating-rule documents under `docs/project`; the new files route to the existing canon.

## 9. Files and Components Changed

The committed baseline at `a94239e` changed the Apple Vision prototype files listed by `git show --stat a94239e`.

The current uncommitted handoff-only change set contains:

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

No application source, package, lockfile, asset, native prototype source, or protected parallel-work file was changed for handoff creation.

## 10. Git and Working Tree State

- Branch: `main`
- HEAD: `a94239ee28038e67122b939625878124e970f1c0`
- Upstream: none configured
- Remotes: none configured
- Worktrees: only `C:/7bam`
- Stash: empty
- Staged: none
- Tracked unstaged: `AGENTS.md`, `docs/INDEX.md`, `docs/00-governance/decisions-and-changes.md`
- New untracked handoff work: `.agents/skills/project-handoff/`, `docs/project/`, `docs/handoffs/`
- Preserved untracked parallel work: `artifacts/7bam-project-guide.html`, `data/gpt-5.6-benchmarks.csv`, `data/gpt-5.6-source-index.csv`, `docs/gpt-5.6-benchmark-report.md`, `docs/gpt-5.6-routing-policy.md`
- No uncommitted change may be discarded automatically. The protected five files must not be read, edited, deleted, moved, staged, or committed with the handoff change set.
- No additional Git worktree was found. Multiple chats may still share this filesystem, so ownership must be rechecked before edits.

## 11. Commands and Tests Executed

Executed fresh on 2026-07-23:

- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 98/98.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed; iOS Metro export bundled 715 modules.
- `quick_validate.py` with `PYTHONUTF8=1` — `project-handoff` is valid.
- `create-handoff.ps1 -Preview` — produced the expected timestamped path without writing.
- Handoff template heading check — all 19 required numbered headings found.
- `git status`, recent log, stash, upstream, remotes, worktree, staged, unstaged, and untracked inspections — completed.

The Node tests emitted the existing `MODULE_TYPELESS_PACKAGE_JSON` warning. It is non-blocking and was not changed. Metro export does not compile Swift.

## 12. Known Failures and Blockers

- No lint, typecheck, JavaScript/TypeScript test, or Metro export failure is currently known.
- Swift compile, CocoaPods integration, native iOS build, Vision execution, and device installation are unverified because the current environment is Windows without Xcode.
- A real iOS development build may require EAS or a separate Mac. EAS project/account changes, Apple signing/credentials, device registration, and possible cost require explicit approval.
- Human visual review is required for real cutout edge quality. Synthetic fixtures do not establish people, pet, hair, or general-object quality.

## 13. Open Questions

- Does `VisionCutoutModule.swift` compile under Expo SDK 57 / RN 0.86 New Architecture?
- Is a usable Mac/Xcode path available, or is EAS required?
- Are the required EAS and Apple Developer accounts available, and what would one development build cost?
- Which iOS 17+ iPhone models are available for oldest/small/standard-device testing?
- Can cancellation prevent late promotion, and does repeated processing avoid persistent memory growth?
- What output pixel/byte limits, downsampling, color/HDR conversion, and retention rules are acceptable if the Gate passes?
- Does human review accept edge quality for representative rights-cleared fixtures?

## 14. Assumptions and Unverified Information

- The current Swift implementation is described as compile-ready, but this is based on static review only; compile success is unverified.
- Expo autolinking was reported and structurally checked, but CocoaPods/native linkage is unverified.
- Apple Vision behavior in Simulator and on each supported chipset is unverified.
- No EAS login, plan, free quota, Apple membership, signing credential, registered device, or build cost has been confirmed.
- No real-device VoiceOver, Dynamic Type, Safe Area, memory, battery, thermal, orientation, alpha, HDR, or Display-P3 result exists.
- The latest technical Gate conclusion `C. PROTOTYPE REQUIRED` came from the current chat's official-source audit; it has not been promoted into a product Gate pass.

## 15. Risks and Watchouts

- Spending an EAS build before static compile/readiness and measurement gaps are corrected may create avoidable cost and rework.
- A Metro export can remain green while Swift fails to compile.
- Cancel may not terminate Vision immediately; stale-result suppression and temp cleanup must be verified on device.
- Large raster buffers can cause high peak memory even when output PNG size is small.
- iOS 16.4 is supported by the Expo baseline, while the chosen Vision API requires iOS 17; unsupported devices must fail closed.
- Current source/string structure tests do not guarantee render, tap, gesture, focus, VoiceOver, or native behavior.
- No remote/upstream means local Git history is not backed up through this repository configuration.
- Do not accidentally stage or overwrite the five protected parallel-work files.

## 16. Next Recommended Actions

1. **Persist the handoff infrastructure.** Review only the 12 handoff/governance files listed above, rerun Skill and repository validation, stage exactly those files, and create an isolated local commit. Do not include the protected five files. Completion: clean tracked state with protected files still untracked; no push.
2. **Run `M4-DS-04p-02a` read-only preflight.** Inspect the current Swift/API shape, Expo CNG/EAS requirements, harness reachability, measurable metrics, account/device prerequisites, official pricing, and one-build checklist. Completion: classify `READY FOR APPROVAL`, `SOURCE FIX REQUIRED`, `ACCOUNT / DEVICE BLOCKED`, or `HOLD`; no files or external systems changed.
3. **Correct source only if required.** If the preflight finds a compile/readiness issue, implement the smallest local fix, preserve prototype isolation, and rerun lint, typecheck, 98+ tests, export, autolinking, and diff checks before spending a build.
4. **Obtain external/cost approval only when ready.** If EAS or Apple account operations are required, present exact changes, credential interactions, and current official cost before acting.
5. **Run `M4-DS-04p-02b` device Gate.** Compile and install on iOS 17+, measure success, duration, cancellation, output metadata, cleanup, repeated-run memory behavior, and accessibility. Human decides visual cutout quality. Do not start M4-DS-05 unless the Gate passes.

## 17. Do Not Do

- Do not use old Mewri / old 7bam material or `mewri-ship-beta`.
- Do not read, edit, delete, move, stage, or commit the five protected parallel-work files.
- Do not discard any uncommitted file or run destructive Git commands.
- Do not push, merge, amend, deploy, use EAS, register a device, upload credentials, or start TestFlight without explicit authorization.
- Do not add `expo-image-picker`, another segmentation dependency, external processing, Server storage, formal Sticker Asset, or Page Placement in the preflight.
- Do not claim that Metro export proves Swift compilation, Vision behavior, device performance, accessibility, or M4-DS-04 acceptance.
- Do not add `type: module` merely to suppress the existing Node warning without a separate compatibility review.
- Do not let visual, licensing, rights, or paid-service decisions be silently made by code automation.

## 18. New Chat Startup Instructions

```text
あなたはこのプロジェクトの新しい指揮官チャットです。

作業を開始する前に、次の順序で状態を確認してください。

1. ルートのAGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. docs/INDEX.mdを読み、現在の正本ルートを確認する
3. docs/project/PROJECT_STATE.mdを読む
4. docs/project/DECISIONS.mdとdocs/project/OPERATING_RULES.mdが示す正本を読む
5. C:\7bam\docs\handoffs\2026-07-23-0915-project-handoff.mdを読む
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
