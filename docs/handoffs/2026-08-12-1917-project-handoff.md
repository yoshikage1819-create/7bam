# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-08-12 19:17:14 +09:00`
- Branch: `main`
- HEAD: `a0f70c4f3af8c68fc5ee9906528da9e8ddb7632a`
- Working directory: `C:\7bam`
- Reason: `PHASE 6 relation-foundation preview and pre-apply checkpoint; overall phase remains active`
- Source role: `Commander Chat`
- Successor role: `Commander Chat on the same current 7bam workspace`

## 2. Project Mission

Build an iOS closed beta where small private groups turn ordinary daily photos into a collaboratively edited ZINE. Photo is the beta core. The product remains private, non-competitive, consent-preserving, and quiet to read. Video and Public stay separately gated.

## 3. Current Objective

Preserve `DEC-035` through `DEC-040` while moving the first additive Group relation-foundation migration through separately approved gates. Migration history read and dry-run preview are reported complete, but apply remains `NO-GO`. The apply-prerequisite read-only preflight also completed with `NO-GO`: Dashboard evidence remained unavailable and the current-PC Docker engine was unreachable. Complete this handoff first. Then move future Docker-compatible DB verification away from the Windows C drive, using the existing Azure Ubuntu VM as the first candidate and another computer as fallback. Do not apply the migration or run Database tests until the High findings are resolved and the Product Owner gives separate command-level approvals.

## 4. Current Phase

PHASE 6 implementation remains active; this is a subphase checkpoint, not PHASE 6 completion. M2 is unpassed and actual RLS is `NOT READY`. M4-DS-04 remains HOLD/unpassed, M4-DS-05 is not started, M5 is unpassed, Video and Public are OFF, Solo Workspace is PROVISIONAL, and TST-034 has only the `DEC-035` minimum boundary approved.

## 5. Verified Current State

- Branch is `main`; checkpoint base HEAD is `a0f70c4f3af8c68fc5ee9906528da9e8ddb7632a`, subject `docs: close relation foundation artifact checkpoint`.
- No Git remote or upstream is configured. Stash is empty. One worktree exists at `C:/7bam`.
- Tracked worktree and index were clean before this handoff edit.
- `167b193f7863f733f63c66974d2dc593a2c6d1a6` contains exactly the additive migration, the 54-assertion structural pgTAP file, and the repository guard update.
- The migration creates only non-exposed `private` schema relation foundations: `domain_users`, `groups`, `current_memberships`, and one Group lookup index. It contains no RLS, helper, grant, DML, seed, destructive DDL, history/Audit relation, or other entity.
- Supabase CLI remains pinned to exact `2.111.0`. Ignored link metadata paths exist locally, including Project, linked metadata, and pooler metadata markers; their values were not read or recorded during this checkpoint.
- Product Owner operator evidence reports `migration list --linked` exit `0`, local version `20260810000000`, remote history empty, and no unknown or remote-only migration.
- Product Owner operator evidence reports `db push --linked --dry-run` exit `0`, only `20260810000000` planned, no credential prompt, and zero actual applies.
- A later read-only apply/recovery audit reported `Critical 0 / High 2 / NO-GO`: target Backup/rebuild/actual-empty evidence is missing, and linked pgTAP extension/Docker prerequisites are missing. Repository static findings from that audit agree with the independently inspected artifacts.
- The approved apply-prerequisite read-only preflight later stopped safely with `Critical 0 / High 2 / NO-GO`. Its CLI task had no Dashboard-capable browser, so target、schema/table、foundation objects、Auth、Storage、Backup/restore、pgTAP、and valuable-data absence are all `UNKNOWN`. Docker CLI `29.6.2` was detected, Docker server version remained unknown, engine reachability was `NO`, and no start、retry、image、container、or volume operation occurred.
- Commander read-only Azure Portal inspection verified the existing development VM is stopped/deallocated in Japan East, uses Ubuntu Server 24.04 LTS Gen2 on Standard B4as v2 (4 vCPU / 16 GiB), has a 128 GiB Standard SSD LRS OS disk, no public IP, Bastion Developer provisioned successfully, and 23:00 JST automatic shutdown enabled. VM-internal Docker state and filesystem free space remain unverified because the VM was not started.
- No migration apply, SQL execution, structural pgTAP execution, RLS, helper, grant, Database data mutation, or Project setting mutation is verified.
- Five long-running protected paths and the untracked `design/ui-bridge-v0.1/` tree were preserved. The design files were not read during this handoff.

## 6. Completed Work

- PHASE 0-5 documentation and audit baseline; PHASE 6 conditionally enabled.
- Expo / React Native / TypeScript shell and resilient Today, Group, Editor, and Reader local mocks.
- Page-local fixed-pen Doodle, shared Undo / Redo history, bundled Sticker placement, and local Page-lock state contracts.
- Apple Vision Photo-cutout source scaffold and measurement harness; M4 remains held pending Apple/device/native evidence.
- Video measurement, quarantine, two-object job, and production-handoff local contracts; M5 remains unpassed and Video OFF.
- Dependency-free Invite claim, Private visibility, Solo authorization, and Invite creation authorization local contracts.
- `DEC-035` through `DEC-040` Supabase, Group authorization, cloud fallback, and relation-foundation boundaries.
- Exact Supabase CLI `2.111.0` local scaffold, separately approved login, link checkpoint, static relation-foundation artifacts, remote migration-history read, and dry-run preview.
- `167b193` static artifact validation reported full `205/205`, typecheck, and lint passed; commander re-audits verified focused repository `33/33`.

## 7. Decisions and Rationale

- `DEC-021` — CONFIRMED: current `C:\7bam` is isolated from old Mewri / old 7bam and all legacy code, schema, package, prompt, skill, archive, and handoff inputs.
- `DEC-029` — CONFIRMED: commander writes one bounded instruction; Product Owner runs it in a visible local Codex CLI; commander performs a thin independent Repository audit.
- `DEC-032` through `DEC-034` — CONFIRMED / LOCAL CONTRACT BOUNDARIES: Private, Solo, and Invite authorization fail closed; these do not prove actual RLS.
- `DEC-035` — CONFIRMED / LOCAL PREPARATION ONLY: Git-managed migration, RLS for simple Private reads, authenticated Server transactions for atomic multi-row writes, and separately approved environments.
- `DEC-036` — CONFIRMED / IMPLEMENTATION DEFERRED: stable domain User/tombstone boundary, one current Membership per User/Group, separate history/Audit, and contradiction fail-closed.
- `DEC-037` — CONFIRMED / IMPLEMENTATION DEFERRED: nullable unique Auth mapping, multiple Group memberships, write plus read exact-one, private helper candidate, minimum grants, negative matrix, and additive migration.
- `DEC-038` — CONFIRMED / IMPLEMENTATION DEFERRED: UUID v4, Auth detach/`SET NULL`, Membership `RESTRICT`, minimal active marker, and CLI plus pgTAP candidate.
- `DEC-039` — CONFIRMED / CLOUD DEVELOPMENT FALLBACK: `7bam-dev` is disposable isolated development with synthetic data only. Cloud evidence is supplemental and does not pass M2 or actual RLS.
- `DEC-040` — CONFIRMED / IMPLEMENTATION SEPARATELY GATED: relation names, minimal columns, constraints/index, structural pgTAP scope, and separate file/preview/apply/test gates.
- Product Owner operational direction — APPROVED / NOT A NEW DECISION ID: future Docker-compatible DB verification should prefer the existing Azure Ubuntu VM, use another computer as fallback, and avoid consuming the current Windows C drive. VM start、Docker install、image download、container/volume creation、Repository transfer、and external connection remain separately gated.
- No new formal Decision ID was created or appended during this handoff; the Azure-first Docker runner priority is recorded as an approved operational direction under the existing DEC-039 cloud-fallback boundary.

## 8. Rejected or Superseded Approaches

- `DEC-025` is superseded by `DEC-029`; the commander does not directly run new code implementation.
- Do not treat remote migration history empty as proof that the Database, Auth, Storage, or target schema is empty.
- Do not treat dry-run success as SQL execution, apply success, Backup readiness, pgTAP readiness, actual RLS, or M2 completion.
- Do not retry an unknown-result migration apply, or automatically use `repair`, `pull`, `reset`, drop, cleanup, or Dashboard schema edits.
- Do not enable pgTAP during a read-only check. CLI `test db` may create/drop the extension outside the test SQL rollback boundary and therefore requires a separate mutation approval.
- Do not connect Video measurement output to Upload or quarantine runtime.

## 9. Files and Components Changed

This checkpoint changes documentation only:

- `docs/handoffs/2026-08-12-1917-project-handoff.md` — new verified checkpoint.
- `docs/project/PROJECT_STATE.md` — current preview/pre-apply state, blockers, next task, and latest handoff pointer.

No implementation, package, config, migration, pgTAP, protected, design, credential, Supabase metadata, Docker, or external Project file is changed by this checkpoint.

## 10. Git and Working Tree State

Verified before checkpoint edits:

- Branch: `main`
- HEAD: `a0f70c4f3af8c68fc5ee9906528da9e8ddb7632a`
- Upstream/remote: none
- Stash: empty
- Worktrees: one, `C:/7bam`
- Tracked staged/unstaged: none
- Untracked: five protected concurrent-work paths plus 13 files under `design/ui-bridge-v0.1/`

Expected after this checkpoint: only `docs/project/PROJECT_STATE.md` modified and this handoff untracked, in addition to the pre-existing protected and design paths. The skill prohibits staging or committing as part of handoff creation.

## 11. Commands and Tests Executed

Executed during this handoff:

- Read root `AGENTS.md`, `docs/INDEX.md`, routing files, complete `PROJECT_STATE.md`, latest tracked handoff, handoff template, generator script, and current Database/Security/Recovery/Acceptance/Delivery evidence.
- Checked branch, HEAD, recent commits, upstream, remote, staged, unstaged, untracked, stash, and worktree state.
- `node --test tests/repository.test.mjs` — exit `0`, `33/33` passed.
- `git show --check --stat --oneline 167b193...` — exit `0`.
- Statically inspected the 34-line migration and the pgTAP `begin` / `plan(54)` / `rollback` boundary.
- Ran the handoff generator with `-Preview`, then created the timestamped file using child PowerShell `-ExecutionPolicy Bypass`; system Execution Policy was not changed.

Reported by prior visible local CLI or Product Owner, not rerun during this handoff:

- `167b193` implementation validation: full unit suite `205/205`, typecheck, lint, and Git checks passed.
- `migration list --linked`: exit `0`, local `20260810000000`, remote empty.
- `db push --linked --dry-run`: exit `0`, only `20260810000000` planned, no prompt, zero apply.
- Apply/recovery audit: `Critical 0`, `High 2`, `NO-GO`.
- Apply-prerequisite preflight: `Critical 0`, `High 2`, `NO-GO`; Dashboard checks `UNKNOWN`; Docker client `29.6.2`; Docker engine unreachable; Repository unchanged.

Freshly executed by the commander during this handoff:

- Read-only Azure Portal inspection of the existing VM、OS、size、disk、network exposure、Bastion tier/provisioning、power state、and automatic shutdown. No Azure resource or setting was changed, and the VM was not started.

Not run during this handoff: full suite, typecheck, lint, build, native compile, migration apply, SQL, pgTAP Database test, Docker runtime action, Backup/restore, RLS, or external deployment.

## 12. Known Failures and Blockers

- Apply is `NO-GO` until target-specific Backup/rebuild/actual-empty evidence and pgTAP/Docker prerequisites are resolved.
- Remote migration history empty does not prove absence of same-name schema objects, Auth users, Storage objects, or valuable data.
- Backup availability, restore point, and explicit Product Owner acceptance of rebuilding the disposable target are unverified.
- pgTAP enabled state, extension permissions, and a usable Docker-compatible pg_prove runner are unverified.
- The current-PC Docker engine is unreachable. C-drive Docker data has not yet been inventoried or deleted.
- Azure is the preferred future runner, but VM-internal Docker installation、engine state、free space、and Supabase local-stack readiness are still unverified.
- Network failure during apply could leave commit result unknown; no automatic retry is allowed without separate history/object reads.
- Actual RLS, helper, grants, negative integration, restore rehearsal, and M2 completion remain unimplemented/unverified.
- Native Swift compile, Apple Vision/AVFoundation device execution, signing, and TestFlight remain separately gated.
- Final visual and accessibility acceptance remain human/designer work.

## 13. Open Questions

- Does `7bam-dev` contain any user-created schema/table, Auth user, Storage bucket/object, or other valuable data?
- Is a Backup/restore point available, or will the Product Owner explicitly accept full rebuild of this disposable development target?
- Is pgTAP already enabled without mutation?
- Which current-PC Docker data paths contain only disposable images/cache, and do any volumes contain data that must be preserved before deletion?
- Is Docker already installed and usable inside the Azure Ubuntu VM, and is its available disk space sufficient for the Supabase local stack?
- If pgTAP is not enabled, what separately approved test route will avoid an unreviewed extension mutation?
- Who owns local reproducibility, corruption fixture, rebuild/restore rehearsal, and the deadline for closing this verification debt?
- When will Apple/device/native and designer acceptance gates be funded and scheduled?

## 14. Assumptions and Unverified Information

- Supabase link, migration-history read, and dry-run results are based on Product Owner-visible terminal evidence. This handoff did not reconnect or independently reproduce external output.
- The apply/recovery audit report was supplied as a local Codex CLI result; static artifact findings were independently consistent, but target, Backup, pgTAP, and Docker facts were not reproduced.
- The apply-prerequisite result is supplied from the visible local CLI. Its Repository/Git assertions were consistent with the current checkpoint, but Dashboard and Docker-engine facts were not independently rerun by the commander.
- Existing ignored Supabase metadata values were not read. Presence alone does not prove the current browser/CLI credential session will carry to a successor chat.
- The untracked design tree belongs to separate visual work. This handoff did not inspect or validate its content.
- No claim is made that current mocks are visually final or that native Photo/Video sources compile or run on device.

## 15. Risks and Watchouts

- Never include Project ref, database password, URL, token, API key, SSH key, or pooler metadata content in Chat, handoff, logs, or Repository.
- New chats do not inherit browser sessions, terminal state, or external-operation approval. Request fresh direction before resuming Dashboard or credentialed reads.
- The five protected paths must not be edited, moved, deleted, staged, or committed. The two model documents may be read only when selecting a model under the Product Owner's explicit exception; the artifact and two CSV files remain unread.
- Preserve all untracked `design/ui-bridge-v0.1/` files; do not read, stage, move, delete, or commit them as part of Supabase work.
- Do not let beta urgency collapse prerequisite read, apply, post-apply history, Database test, RLS, and Production into one approval.
- Public/Video gates and M4/M5 states must not change because relation-foundation preparation advances.

## 16. Next Recommended Actions

1. Review this handoff and `PROJECT_STATE.md` as one docs-only checkpoint. The handoff skill itself does not stage or commit them.
2. In the successor chat, inventory exact current-PC Docker Desktop storage paths read-only. Confirm no needed container/volume data exists before requesting deletion; do not start the local engine merely to inspect it.
3. Prepare a separate bounded Azure Ubuntu VM runtime-readiness task. With explicit approval, start only that VM, inspect Docker installation/engine/free space, and deallocate it again without install、download、container/volume creation、or Repository transfer.
4. Re-run only the missing Supabase Dashboard prerequisite fields after fresh approval and a usable signed-in browser. Do not substitute CLI、API、or SQL.
5. Ask whether full rebuild of `7bam-dev` is acceptable if no valuable data is present. Only after all High findings are resolved should a separate migration-apply approval be prepared.
6. Keep apply、post-apply history、Database test、actual RLS、restore rehearsal、Apple/device validation、and designer acceptance as independent gates.

## 17. Do Not Do

- Do not apply `20260810000000` yet.
- Do not run `db push --linked`, `test db --linked`, `repair`, `pull`, `reset`, seed, drop, cleanup, or Dashboard SQL/schema edits without new explicit approval.
- Do not enable/disable pgTAP or start Docker during the read-only prerequisite check.
- Do not delete Docker Desktop data until exact paths and preservation needs are verified. Do not start the current-PC Docker engine for cleanup.
- Do not start the Azure VM、install Docker、download images、create containers/volumes、or transfer the Repository without a new explicit approval.
- Do not mark M2 or actual RLS passed.
- Do not mark M4-DS-04 passed/failed, start M4-DS-05, mark M5 passed, or enable Video/Public.
- Do not use old Mewri / old 7bam material, `mewri-ship-beta`, archive, reference, or legacy handoffs as implementation input.
- Do not read or touch protected artifact/CSV files or the untracked design tree. Model-routing documents are read-only and never staged.
- Do not stage, commit, push, merge, or amend this checkpoint without a later explicit instruction.

## 18. New Chat Startup Instructions

```text
あなたはC:\7bamプロジェクトの新しい指揮官チャットです。

作業開始前に次の順序で確認してください。

1. C:\7bam\AGENTS.mdと作業対象に近いAGENTS.mdを読む
2. C:\7bam\docs\INDEX.mdを読み、正本ルートを確認する
3. C:\7bam\docs\project\PROJECT_STATE.mdを読む
4. C:\7bam\docs\project\DECISIONS.mdとOPERATING_RULES.mdが示す正本を読む
5. C:\7bam\docs\handoffs\2026-08-12-1917-project-handoff.mdを読む
6. git status --short --branch --untracked-files=all、git log --oneline --decorate -10、upstream、staged、unstaged、stash、worktreeを確認する
7. handoffと実Repository、commit、migration、test evidenceの矛盾を確認する

Chat履歴、ブラウザ認証、CLI credential、過去の外部操作承認が継承されたと仮定しないでください。Secret、Project ref、Token、password、URL、API key、SSH keyをChatやRepositoryへ出さないでください。

現行C:\7bamと旧Mewri／旧7bamは別Projectです。旧code、schema、package、prompt、skill、reference、archive、legacy handoffを現行実装へ使用しないでください。

次の5件は編集・削除・移動・stage・commitしないでください。
- artifacts/7bam-project-guide.html
- data/gpt-5.6-benchmarks.csv
- data/gpt-5.6-source-index.csv
- docs/gpt-5.6-benchmark-report.md
- docs/gpt-5.6-routing-policy.md

モデル選定時だけ、Product Ownerの明示例外により後者2文書を読み取り専用で参照できます。artifactとCSVは読まないでください。また、untrackedのdesign/ui-bridge-v0.1/を読まず、変更・stage・commitしないでください。

確認後、Mission、Current phase、Completed、In progress、Blocked、Git state、Unverified、Approval gates、Next one small taskを簡潔に報告してください。

apply前prerequisite read-only preflightはCritical 0／High 2／NO-GOで完了しました。CLIタスクではDashboard-capable browserが利用できず、target object/data、Auth、Storage、Backup、pgTAPはUNKNOWNです。現在のPCではDocker CLI 29.6.2が存在しますがengineは到達不能です。Docker-compatible DB検証はAzure Ubuntu VMを第一候補、別PCを第二候補とし、Windows C driveを原則使用しない方針です。

最優先は、このhandoffとPROJECT_STATEの整合を確認した後、現在PCのDocker保存領域を読み取り専用でinventoryすることです。必要なvolume dataがないと確認するまで削除せず、local engineも起動しないでください。その後、Azure VM runtime-readinessを別の明示承認で確認します。Azure VM起動、Docker install、image download、container/volume作成、Repository転送、Supabase local stack起動は自動実行しないでください。

コード実装が必要になった場合はDEC-029に従い、指揮官が一つの小さな指示文を作り、Product Ownerが可視Local terminalのCodex CLIへ投入します。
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
