# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-08-18 18:46:35 +09:00`
- Branch: `main`
- HEAD: `8dc5aa02c9af610355068250591deda2e8b81ce4`
- Working directory: `C:\7bam`
- Reason: `Rate limit exhaustion; transfer commander work to a separate account`
- Source role: `Commander Chat on the current account`
- Successor role: `Commander Chat on a separate account using the same current 7bam workspace`

## 2. Project Mission

Build an iOS closed beta where small private groups turn ordinary daily photos into a collaboratively edited ZINE. Photo is the beta core. The product remains private, non-competitive, consent-preserving, and quiet to read. Video and Public remain separately gated.

## 3. Current Objective

Transfer command safely to a separate account without assuming that Chat context, approvals, browser authentication, CLI credentials, or external-service sessions carry over. Preserve the approved `DEC-035`〜`DEC-041` boundaries and the current Repository state.

The active technical objective remains resolving the two High migration-apply prerequisites without applying anything: target Backup/rebuild/actual-empty evidence and a usable pgTAP/Docker verification route. The current Windows C drive is not the preferred Docker runner; the existing Azure Ubuntu VM is the first candidate and another computer is the fallback. The approved UI objective is the `DEC-041` Editor Asset tray boundary, but Figma writes and Repository implementation remain separately gated.

## 4. Current Phase

PHASE 6 implementation remains active; this is an account-transfer checkpoint, not PHASE 6 completion. M2 is unpassed and actual RLS is `NOT READY`. M4-DS-04 remains HOLD/unpassed, M4-DS-05 is not started, M5 is unpassed, Video and Public are OFF, Solo Workspace is PROVISIONAL, TST-034 has only the `DEC-035` minimum boundary approved, and `RSK-016` keeps Member removal / Group deletion OFF.

## 5. Verified Current State

- Branch is `main`; HEAD is `8dc5aa02c9af610355068250591deda2e8b81ce4`, subject `docs: record editor asset tray decision`.
- No Git remote or upstream is configured. Stash is empty. One worktree exists at `C:/7bam`.
- Before this handoff, tracked index and worktree were clean. There were 22 pre-existing untracked paths: five protected artifact/data/model-routing files, one repository-local UI review Skill, and 16 files under `design/ui-bridge-v0.1/`.
- The pre-existing untracked files were not read, edited, staged, moved, or deleted during this handoff.
- `35d7809` committed the 2026-08-12 Azure/Docker handoff and corresponding `PROJECT_STATE.md` update.
- `8dc5aa0` is a documentation-only seven-file commit that records `DEC-041`: Group Home enters `SCR-EDT-001`, Group-scoped Photo selection stays inside the Editor Asset tray, and no standalone Asset Library screen, route, Product scope, Screen ID, Test ID, or Work package ID is added.
- `167b193` remains the only static relation-foundation artifact package: one unapplied additive migration, one unexecuted 54-assertion structural pgTAP file, and the repository guard.
- Committed evidence reports remote migration history empty and a dry-run preview planning only `20260810000000`, with zero apply. This handoff did not reconnect or reproduce those external results.
- Committed evidence reports the apply-prerequisite audit as `Critical 0 / High 2 / NO-GO`: target Backup/rebuild/actual-empty evidence and pgTAP/Docker prerequisites remain unresolved.
- Committed evidence reports Docker CLI `29.6.2` on the current PC with an unreachable engine. The existing Azure Ubuntu VM is recorded as the preferred future runner, but VM-internal Docker and free space remain unverified because the VM was not started.
- No migration apply, SQL, pgTAP Database execution, RLS/helper/grant work, Docker runtime operation, Azure mutation, Figma write, implementation edit, external write, or credentialed action occurred during this handoff.

## 6. Completed Work

- PHASE 0〜5 documentation/audit baseline and the conditionally enabled PHASE 6 baseline.
- Expo / React Native / TypeScript shell and resilient local Today, Group, Editor, and Reader mocks.
- Page-local fixed-pen Doodle, shared Undo / Redo history, bundled Sticker placement, and local Page-lock state contracts.
- Apple Vision Photo-cutout source scaffold and measurement harness; M4 remains held pending native/device/human evidence.
- Video measurement, quarantine, two-object job, and production-handoff local contracts; M5 remains unpassed and Video OFF.
- Dependency-free Invite claim, Private visibility, Solo authorization, and Invite creation authorization local contracts.
- `DEC-035`〜`DEC-040` Supabase, Group authorization, cloud fallback, and relation-foundation boundaries.
- Exact Supabase CLI `2.111.0` local scaffold, individually approved login/link checkpoints, static relation-foundation artifacts, migration-history read, and dry-run preview.
- `DEC-041` canonical documentation alignment for the Editor Asset tray across Decisions, Flow, Screens, Design, Acceptance, Index, and Project State.
- `node --test tests/repository.test.mjs` was freshly executed for this handoff and passed `33/33`.

## 7. Decisions and Rationale

- `DEC-021` — CONFIRMED: current `C:\7bam` is isolated from old Mewri / old 7bam and legacy code, schema, package, prompt, skill, archive, and handoff inputs.
- `DEC-029` — CONFIRMED: the commander prepares one bounded instruction; the Product Owner submits it to a visible local Codex CLI; the commander performs a thin independent Repository audit.
- `DEC-032`〜`DEC-034` — CONFIRMED / LOCAL CONTRACT BOUNDARIES: Private, Solo, and Invite authorization fail closed; these contracts do not prove actual RLS.
- `DEC-035` — CONFIRMED / LOCAL PREPARATION ONLY: Git-managed migration, RLS for simple Private reads, authenticated Server transactions for atomic multi-row writes, and separately approved environments.
- `DEC-036`〜`DEC-038` — CONFIRMED / IMPLEMENTATION-DEFERRED: domain User, current Membership, fail-closed exact-one evidence, Auth detach, relation constraints, and pgTAP/local-only boundaries.
- `DEC-039` — CONFIRMED / CLOUD DEVELOPMENT FALLBACK: `7bam-dev` is disposable isolated development with synthetic data only. Cloud evidence is supplemental and does not pass M2 or actual RLS.
- `DEC-040` — CONFIRMED / IMPLEMENTATION SEPARATELY GATED: relation names, minimal columns, constraints/index, structural pgTAP scope, and separate file/preview/apply/test gates.
- `DEC-041` — CONFIRMED / EDITOR ASSET TRAY / NO NEW SCREEN OR ROUTE: Group-scoped Photo selection stays in `SCR-EDT-001`; Figma and implementation are separate approvals and gated features remain disabled.
- No durable Product decision was newly approved during this handoff, so the canonical Decision log was not changed.

## 8. Rejected or Superseded Approaches

- `DEC-025` is superseded by `DEC-029`; the commander does not directly run new code implementation.
- Do not treat empty remote migration history as proof that the Database, Auth, Storage, target schema, or valuable data is empty.
- Do not treat dry-run success or static SQL/pgTAP files as apply success, Database verification, Backup readiness, actual RLS, or M2 completion.
- Do not retry an unknown-result apply or automatically use `repair`, `pull`, `reset`, drop, cleanup, or Dashboard schema editing.
- Do not enable pgTAP as part of a read-only check; extension mutation requires a separate approval.
- Do not create a standalone Asset Library screen/route or new IDs to implement `DEC-041`.
- Do not connect the cleanup-first Video measurement harness to Upload or production runtime.

## 9. Files and Components Changed

This account-transfer checkpoint changes documentation only:

- `docs/handoffs/2026-08-18-1846-project-handoff.md` — new verified account-transfer checkpoint and successor prompt.
- `docs/project/PROJECT_STATE.md` — latest handoff pointer, date, and account-transfer status/next action.

No implementation, package, config, migration, pgTAP, canonical Decision, protected, design, credential, Supabase metadata, Docker, Azure, Figma, or external Project file is changed by this checkpoint.

## 10. Git and Working Tree State

Verified before checkpoint edits:

- Branch: `main`
- HEAD: `8dc5aa02c9af610355068250591deda2e8b81ce4`
- Upstream/remote: none
- Stash: empty
- Worktrees: one, `C:/7bam`
- Tracked staged/unstaged: none
- Untracked: 22 pre-existing paths

Expected after this checkpoint: `docs/project/PROJECT_STATE.md` is the only tracked unstaged file and this handoff is the only newly untracked file, in addition to the 22 pre-existing untracked paths. Nothing is staged or committed by the handoff Skill.

## 11. Commands and Tests Executed

Executed during this handoff:

- Read root `AGENTS.md`, `docs/INDEX.md`, routing files, complete `PROJECT_STATE.md`, latest tracked handoff, handoff template, generator script, and relevant Decisions/Risks/Recovery/Acceptance/Delivery evidence.
- Checked branch, HEAD, recent commits, remote/upstream, staged, unstaged, untracked, stash, and worktree state.
- Inspected commit scopes for `35d7809` and `8dc5aa0`; `git show --check` passed for both.
- `node --test tests/repository.test.mjs` — exit `0`, `33/33` passed.
- Ran the handoff generator with `-Preview`, then created the timestamped file using child PowerShell `-ExecutionPolicy Bypass`; system Execution Policy was not changed.

Not run during this handoff: full suite, typecheck, lint, build, native compile, migration apply, SQL, pgTAP Database test, Docker runtime action, Azure VM action, Backup/restore, RLS, Figma write, or deployment.

## 12. Known Failures and Blockers

- Migration apply is `NO-GO` until target-specific Backup/rebuild/actual-empty evidence and pgTAP/Docker prerequisites are resolved.
- Dashboard evidence for schema/table/foundation objects, Auth, Storage, Backup/restore, pgTAP, and absence of valuable data remains unavailable/unknown in the committed checkpoint.
- The current-PC Docker engine is unreachable. Azure is the preferred future runner, but its Docker installation, engine state, and free space remain unverified.
- Actual RLS, authorization helper, minimum grants, negative DB integration, restore rehearsal, and M2 completion remain unimplemented/unverified.
- Native Swift compile, Apple Vision/AVFoundation device execution, signing, and TestFlight remain separately gated.
- Human review remains required for Photo cutout quality and final visual/accessibility acceptance.
- The untracked design bridge and repository-local UI review Skill have not been reconciled into tracked Repository state; their ownership/scope must be preserved and verified before any stage/commit.

## 13. Open Questions

- Does `7bam-dev` contain any user-created schema/table, Auth user, Storage bucket/object, or valuable data?
- Is a Backup/restore point available, or will the Product Owner explicitly accept full rebuild of the disposable development target?
- Is pgTAP already enabled without mutation, and what approved runner will execute the structural test?
- Is Docker installed and usable inside the Azure Ubuntu VM, and is free space sufficient for the Supabase local stack?
- Who owns the 22 pre-existing untracked paths, especially `.agents/skills/7bam-ui-state-a11y-review/` and `design/ui-bridge-v0.1/`, and which may eventually be staged?
- Should the successor prioritize the read-only Docker/Azure prerequisite route or a separately approved `DEC-041` UI review next?
- When will Apple/device/native and human designer/accessibility gates be funded and scheduled?

## 14. Assumptions and Unverified Information

- Supabase login/link/history/dry-run, apply audit, Docker state, and Azure Portal details are committed Repository evidence or prior operator reports; this handoff did not independently reconnect to external systems.
- No browser, CLI credential, Secret, approval, rate limit, or external session is assumed to transfer to the separate account.
- Presence of ignored Supabase metadata does not prove that a successor account can authenticate or operate the linked Project.
- The untracked protected files, UI review Skill, and design bridge were deliberately not inspected. Their content and readiness are unverified.
- No claim is made that current local mocks are visually final or that native Photo/Video sources compile or run on device.

## 15. Risks and Watchouts

- Never place Project reference, database password, URL, token, API key, SSH key, pooler metadata, or credential values in Chat, handoff, logs, or Repository.
- A separate account does not inherit browser sessions, terminal state, external-operation approval, or user identity. Request fresh approval at each external/mutation gate.
- Preserve the five protected paths: `artifacts/7bam-project-guide.html`, `data/gpt-5.6-benchmarks.csv`, `data/gpt-5.6-source-index.csv`, `docs/gpt-5.6-benchmark-report.md`, and `docs/gpt-5.6-routing-policy.md`. The model-routing documents may be read only under the Product Owner's explicit model-selection exception; do not read the artifact/CSV files.
- Preserve `.agents/skills/7bam-ui-state-a11y-review/` and all `design/ui-bridge-v0.1/` files. Do not edit, move, delete, stage, or commit them until ownership and the next task are confirmed. If the UI review Skill is triggered, follow its own instructions without treating the untracked design files as canonical.
- Do not let beta urgency collapse prerequisite read, apply, post-apply history, Database test, RLS, recovery, and Production into one approval.
- Public/Video gates and M4/M5 states must not change because relation-foundation or Editor design preparation advances.

## 16. Next Recommended Actions

1. In the separate-account successor Chat, read the exact files in section 18 and verify current Git state before doing any work.
2. Report Mission, phase, completed/in-progress/blocked work, unverified external facts, approval gates, and the one next small task. Stop if Repository state differs materially from this checkpoint.
3. Unless the Product Owner chooses the UI track, continue the current highest-priority safe task: read-only inventory of current-PC Docker Desktop storage paths. Do not start the local engine and do not delete anything.
4. Prepare a separate Azure Ubuntu VM runtime-readiness task. Starting/deallocating the VM requires explicit approval; do not install Docker, download images, create containers/volumes, transfer the Repository, or start Supabase local services under that approval.
5. Re-run missing Supabase Dashboard prerequisite reads only after fresh approval and with a signed-in browser. Do not substitute CLI/API/SQL for unavailable Dashboard evidence.
6. If the Product Owner chooses the UI track, use the existing `DEC-041` IDs and boundary; review before Figma or implementation, and obtain separate approval for each write path.
7. Any new code implementation must follow `DEC-029`: prepare one small CLI instruction for the Product Owner to run in a visible local terminal, then thinly re-audit its commit/diff/tests.

## 17. Do Not Do

- Do not apply `20260810000000` or run linked Database tests yet.
- Do not run `db push --linked`, `test db --linked`, `repair`, `pull`, `reset`, seed, drop, cleanup, Dashboard SQL, or schema edits without a new exact approval.
- Do not enable/disable pgTAP, start Docker, delete Docker data, or start the Azure VM during a read-only prerequisite check.
- Do not install Docker, download images, create containers/volumes, transfer the Repository, or start Supabase local services without separate approval.
- Do not create a standalone Asset Library screen/route or new Screen/Test/Work package IDs; do not write Figma or implementation code without separate approval.
- Do not mark M2 or actual RLS passed; do not change M4-DS-04, M4-DS-05, M5, Video, Public, Solo Workspace, TST-034, DEC-012, or RSK-016 Gate states.
- Do not use old Mewri / old 7bam material, `mewri-ship-beta`, archive, reference, or legacy handoffs as current implementation input.
- Do not read or touch protected artifact/CSV files; do not modify, stage, or commit the untracked Skill/design tree as part of this handoff.
- Do not stage, commit, push, merge, amend, deploy, or perform any external write merely to complete this checkpoint.

## 18. New Chat Startup Instructions

```text
あなたはC:\7bamプロジェクトの別アカウント側・新しい指揮官Chatです。

作業開始前に次の順序で確認してください。

1. C:\7bam\AGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. C:\7bam\docs\INDEX.mdを読み、正本ルートを確認する
3. C:\7bam\docs\project\PROJECT_STATE.mdを読む
4. C:\7bam\docs\project\DECISIONS.mdとOPERATING_RULES.mdが示す正本を読む
5. C:\7bam\docs\handoffs\2026-08-18-1846-project-handoff.mdを読む
6. git status --short --branch --untracked-files=all、git log --oneline --decorate -10、remote/upstream、staged、unstaged、stash、worktreeを確認する
7. handoffと実Repository、HEAD、変更scope、test evidenceの矛盾を確認する

Chat履歴、レート、ブラウザ認証、CLI credential、Secret、外部session、過去の外部操作承認が別アカウントへ継承されたと仮定しないでください。Secret、Project ref、Token、password、URL、API key、SSH keyをChatやRepositoryへ出さないでください。

現行C:\7bamと旧Mewri／旧7bamは別Projectです。旧code、schema、package、prompt、skill、reference、archive、legacy handoffを現行実装へ使用しないでください。

次の5件は編集・削除・移動・stage・commitしないでください。
- artifacts/7bam-project-guide.html
- data/gpt-5.6-benchmarks.csv
- data/gpt-5.6-source-index.csv
- docs/gpt-5.6-benchmark-report.md
- docs/gpt-5.6-routing-policy.md

モデル選定時だけ、Product Ownerの明示例外により後者2文書を読み取り専用で参照できます。artifactとCSVは読まないでください。

また、未追跡の .agents/skills/7bam-ui-state-a11y-review/ と design/ui-bridge-v0.1/ を所有者確認なしに変更・移動・削除・stage・commitしないでください。UI review Skillが作業に該当する場合はSkill指示に従いますが、未追跡design fileを正本扱いしないでください。

確認後、Mission、Current phase、Completed、In progress、Blocked、Git state、Unverified、Approval gates、Next one small taskを簡潔に報告してください。重大な矛盾や承認Gateがなければ、Product Ownerが選んだ最優先の安全な小タスクへ進んでください。

現時点の技術優先はmigration apply前のHigh 2件解消です。applyはNO-GOです。現在PCのDocker engineは到達不能との記録があり、Docker-compatible DB検証はAzure Ubuntu VMを第一候補、別PCを第二候補とし、Windows C driveを原則使いません。最初は現在PCのDocker保存領域を読み取り専用でinventoryし、engineを起動せず、削除しないでください。Azure VM起動、Docker install、image download、container/volume作成、Repository転送、Supabase local stack起動はそれぞれ新しい明示承認なしに行わないでください。

UI trackをProduct Ownerが選んだ場合はDEC-041を維持してください。Group HomeからSCR-EDT-001へ入り、Group-scoped PhotoをEditor内Asset trayで選択します。独立Asset Library画面・route・新規Screen/Test/Work package IDを追加せず、Figma書込みとRepository実装は別承認にします。

新規コード実装が必要ならDEC-029に従い、指揮官ChatはGoal、Context、Constraints、Done when、変更範囲、検証、報告形式を含む小さな指示文だけを作成します。Product OwnerがC:\7bamをRootとする可視Local terminalのCodex CLIへ投入し、完了後に指揮官がRepository、Git、対象Testを薄く独立再監査します。
```

## 19. Acceptance Checklist

- [x] Repository authority and project-isolation rules were followed.
- [x] Branch, HEAD, staged, unstaged, untracked, upstream, and stash were checked.
- [x] Verified facts are separated from prior operator reports and unverified assumptions.
- [x] Test and build results identify when and how they were obtained.
- [x] Decisions use explicit status labels and preserve superseded history.
- [x] Protected and untracked parallel/user changes were not modified.
- [x] No secret or personal value is included.
- [x] `PROJECT_STATE.md` points to this handoff.
- [x] The successor prompt contains this handoff's exact path.
