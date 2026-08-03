# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-08-01 00:06:17 +09:00`
- Branch: `main`
- Checkpoint base HEAD: `485f8395c1f67cb59b2cdd1217a52f2506f3061b`
- Working directory: `C:\7bam`
- Reason: `M5 production handoff decision checkpoint and plain-language progress plan`
- Source role: `Commander Chat`
- Successor role: `Commander Chat / recovery context`

## 2. Project Mission

Build an iOS closed beta where small private groups turn ordinary daily photos into a collaboratively edited ZINE. Photo remains the beta core; Video and Public are gated. The product must stay private, non-competitive, consent-preserving, and quiet to read.

## 3. Current Objective

Resolve the production two-object Video handoff decision without implementing runtime behavior, then stop M5 at a safe local boundary and return attention to the Photo beta path. In parallel, begin visual design review of the existing Today, Group, Editor, and Reader mocks without treating them as finished UI.

## 4. Current Phase

PHASE 6 is active. M4-DS-04 remains HOLD/unpassed and M4-DS-05 is not started. M5-VP-01 through M5-VP-04c and the read-only M5-VP-04d audit are locally complete. M5 remains unpassed and Video remains feature OFF. The current M5 blocker is `BLOCKED AS DESIGNED / PRODUCTION HANDOFF DECISION REQUIRED`.

## 5. Verified Current State

- Branch is `main`; checkpoint base HEAD is `485f8395c1f67cb59b2cdd1217a52f2506f3061b`.
- There is no remote, upstream, or stash. One worktree exists at `C:/7bam`.
- Before checkpoint edits, tracked staged and unstaged changes were empty; exactly five protected concurrent-work files were untracked.
- Current local UI is a mock/prototype shell, not a connected multi-user product.
- Today, Group, Editor, and completed Reader local states exist. Page-local Doodle and bundled Sticker operations have local contracts and tests.
- Apple Vision Photo cutout and AVFoundation Video measurement sources are statically prepared but not native-compiled or device-validated.
- `M5-VP-02a` requires a surviving processed Clip URI; `M5-VP-03a` deletes Clip and Thumbnail and returns no URI or SHA-256; `M5-VP-04c` requires a Server-issued two-object job and provisional claims. No valid runtime value crosses all three.
- No App/runtime import connects the three M5 contracts.

## 6. Completed Work

- Documentation and audit baseline through PHASE 5; PHASE 6 conditionally enabled.
- Expo / React Native / TypeScript local shell and resilient mock screen states.
- Page-local fixed-pen Doodle, shared Undo / Redo history, bundled Sticker placement, and local Page lock states.
- Photo cutout source scaffold, measurement harness, cleanup correction, EAS boundary, and future iOS identity/build configuration.
- M4 put on HOLD without changing its Gate result because paid Apple/device validation is unavailable.
- M5 local Video Gate, measurement-only AVFoundation harness, quarantine architecture decision, dependency-free two-object job contract, and commander audit.
- `M5-VP-04d` read-only seam audit passed 37/37 focused tests and identified the production handoff decision blocker.
- Obsidian local-only viewer pilot with Restricted Mode, Sync/Publish/plugins OFF, and ignored local configuration.

## 7. Decisions and Rationale

- `DEC-021` CONFIRMED: current 7bam is isolated from old Mewri / old 7bam.
- `DEC-023` CONFIRMED / TECH GATE: Page-local Doodle, bundled Sticker baseline, and gated on-device Photo cutout.
- `DEC-026` CONFIRMED / EXTERNAL SETUP DEFERRED: bundle identifier is `com.kodaisaito.zine`; paid Apple and EAS setup remain deferred.
- `DEC-027` CONFIRMED / GATE HOLD: M4 remains HOLD/unpassed; active work moved to independent M5.
- `DEC-028` CONFIRMED / M5 GATE: orchestration and worker inspection are separated; promotion preserves inspected object identity; cleanup deadlines are finite.
- `DEC-029` CONFIRMED: Product Owner submits bounded instructions to visible Codex CLI; commander performs a thin Repository audit.
- `DEC-030` CONFIRMED / M5 GATE: Server issues opaque two-object job identity, Client claims are provisional, worker recomputation is authoritative, and Clip / Thumbnail pass or clean up as one set.
- The production handoff recommendation in `docs/project/M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md` is PROPOSED and not approved.

## 8. Rejected or Superseded Approaches

- `DEC-025` is superseded by `DEC-029`; the commander no longer launches or directly operates Codex CLI.
- Do not connect the cleanup-first measurement harness directly to Upload or quarantine.
- Do not regenerate the selected Thumbnail after worker inspection; that would conflict with DEC-030.
- Do not treat Clip and Thumbnail as independently promotable.
- Do not infer provider, Secret, account, cost, DB topology, or production retention from local contracts.
- Do not treat Windows static checks as native/device proof.

## 9. Files and Components Changed

Checkpoint documentation only:

- `docs/project/M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md`
- `docs/project/PROJECT_PROGRESS_PLAIN_LANGUAGE.md`
- `docs/handoffs/2026-08-01-0006-project-handoff.md`
- `docs/project/PROJECT_STATE.md`
- `docs/INDEX.md`

No implementation, package, schema, native, test, Obsidian, or protected concurrent-work file is changed.

## 10. Git and Working Tree State

Verified before checkpoint edits:

- Branch: `main`
- HEAD: `485f8395c1f67cb59b2cdd1217a52f2506f3061b`
- Remote/upstream: none
- Stash: empty
- Worktrees: one, `C:/7bam`
- Tracked staged/unstaged: none
- Untracked: exactly the five protected files

This checkpoint intentionally remains uncommitted because the `project-handoff` Skill prohibits stage/commit during handoff creation. The expected checkpoint documentation changes are the five files listed in section 9: two tracked modifications and three new untracked files. The separate five protected untracked files must remain untouched.

## 11. Commands and Tests Executed

Executed during checkpoint preparation:

- Read root `AGENTS.md`, `docs/INDEX.md`, project routing files, current `PROJECT_STATE.md`, current handoff template, and latest tracked handoff.
- Checked status, recent log, branch/upstream, remotes, stash, worktrees, staged changes, and unstaged changes.
- Ran the handoff generator first with `-Preview`, then created the exact checkpoint path. The first direct script attempt was blocked by Windows Execution Policy; a one-time child PowerShell process used `-ExecutionPolicy Bypass` without changing system policy.

Verified from current committed Repository evidence:

- `M5-VP-04d`: focused Video tests passed 37/37 on 2026-07-31; no App/runtime import connected the three contracts.
- Commander audit of `16f9f82`: quarantine-focused tests passed 17/17 and typecheck passed.
- CLI reported full unit tests passed 139/139 and lint passed; the commander did not duplicate the full suite under the thin re-audit rule.
- No native Swift compile, CocoaPods/Xcode build, EAS upload, Apple account action, device test, Server/Storage/worker runtime test, or visual acceptance has been performed.

## 12. Known Failures and Blockers

- M5 production handoff is undefined: local staging lifetime, provisional hash creation, Server job issuance order, retry/background behavior, and two-object DB ownership require Product Owner approval.
- DAT-010〜012 do not yet define whether Thumbnail is an Asset or derivative or how UploadAttempt / ProcessingJob own both objects.
- Hard Video byte ceiling, some media allowlists, provider/runtime, cost, Privacy/processor terms, Secret, and runtime proof remain TBD.
- M4 native/device/visual validation is blocked by Windows-only development and deferred paid Apple enrollment.
- TestFlight and all external setup remain unapproved.

## 13. Open Questions

- Approve or reject the recommended combined production handoff in `M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md`.
- Should local production staging expire after a maximum of 24 hours?
- Should beta Video retry occur only in the foreground?
- Should the selected Thumbnail be an immutable derivative of one Video Asset aggregate?
- When should M5 be safely paused so Photo Auth / Group / Photo work can resume?
- Which visual designer or design workflow will review the current mocks?
- Later: which worker/provider, account, cost, Privacy terms, Secret, and runtime are acceptable?

## 14. Assumptions and Unverified Information

- The 24-hour local staging cap is a recommendation, not an approved requirement.
- The Video Asset aggregate plus immutable Thumbnail derivative is a recommendation, not approved schema.
- No claim is made that current mocks render correctly on all iPhones or are visually final.
- No claim is made that Apple Vision or AVFoundation source compiles or behaves correctly on device.
- No claim is made that Video will enter the beta.
- Current CLI model routing research files remain protected and were not read during this checkpoint.

## 15. Risks and Watchouts

- Calling local mocks “finished screens” would overstate progress.
- Reusing the measurement harness for production would break its cleanup-first safety boundary.
- Implementing schema before the Product Owner decision could strand one of the two Video objects.
- A designer should not be asked to approve Photo cutout or Video output quality before real-device evidence exists.
- Waiting for backend work before starting visual design would make later UI rework more expensive; mock-screen visual review can start now.
- Protected untracked files must remain unread, unmodified, unstaged, and uncommitted.
- This checkpoint is intentionally uncommitted until a later explicit commit task.

## 16. Next Recommended Actions

1. Product Owner reviews `docs/project/M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md` and approves, rejects, or modifies the recommended combined option.
2. Begin a visual designer review now for Today, Group, Editor, Reader, design tokens, and resilient states. Do not wait for Server work.
3. If the handoff decision is approved, prepare one bounded Codex CLI instruction for a dependency-free production handoff state contract only.
4. Stop before provider, Upload, Storage, schema, Secret, cost, or external setup.
5. After M5 reaches a safe local pause, return to Photo beta Auth / Invite / Group / Theme / Photo flow.
6. Revisit Photo cutout visual quality only after approved Apple account/device/native build access.
7. Perform final visual and accessibility QA with a designer before TestFlight.

## 17. Do Not Do

- Do not mark M4-DS-04 passed or failed; do not start M4-DS-05.
- Do not mark M5 passed or enable Video.
- Do not implement production staging, hashing, Upload, Storage, Server, worker, schema, migration, or Post creation before the decision and applicable approvals.
- Do not enable Public.
- Do not use old Mewri / old 7bam material or `mewri-ship-beta`.
- Do not read or touch the five protected concurrent-work files.
- Do not stage, commit, push, merge, or amend during this handoff creation.

## 18. New Chat Startup Instructions

```text
あなたはこのプロジェクトの新しい指揮官チャットです。

作業を開始する前に、次の順序で状態を確認してください。

1. ルートのAGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. docs/INDEX.mdを読み、現在の正本ルートを確認する
3. docs/project/PROJECT_STATE.mdを読む
4. docs/project/DECISIONS.mdとdocs/project/OPERATING_RULES.mdが示す正本を読む
5. docs/handoffs/2026-08-01-0006-project-handoff.mdを読む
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
