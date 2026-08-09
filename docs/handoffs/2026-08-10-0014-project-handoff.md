# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-08-10 00:14 +09:00`
- Branch: `main`
- HEAD: `1d86fa98a3ce0ff61cf4009e7ead7f052dfdb76c`
- Working directory: `C:\7bam`
- Reason: `Emergency account-switch readiness checkpoint; the current account remains active`
- Source role: `Commander Chat / current ChatGPT Plus account`
- Successor role: `Commander Chat / alternate ChatGPT Plus account on the same Windows workspace`

## 2. Project Mission

Build an iOS closed beta where small private groups turn ordinary daily photos into a collaboratively edited ZINE. Photo is the beta core. The product stays private, non-competitive, consent-preserving, and quiet to read. Video and Public remain separately gated.

## 3. Current Objective

Keep `DEC-035` through `DEC-039` as the approved Supabase, Membership, Group RLS, relation-foundation, and limited cloud-development boundaries. The official-source-only blocker-resolution preflight now rates exact CLI `2.111.0` hosted link as `READY WITH APPROVAL`, but link remains unexecuted and separately gated. First obtain approval to make this emergency handoff checkpoint an isolated clean Git commit, then obtain a new link-only approval. Do not let link or cloud evidence imply actual RLS or M2 completion.

## 4. Current Phase

PHASE 6 implementation is active. M2 remains unpassed and actual RLS remains `NOT READY`. M4-DS-04 remains HOLD/unpassed, M4-DS-05 is not started, M5 remains unpassed, Video and Public remain OFF, Solo Workspace remains PROVISIONAL, and TST-034 has only the DEC-035 minimum Private Solo Completion boundary. No implementation mutation is active.

## 5. Verified Current State

- Branch is `main`; checkpoint base HEAD is `1d86fa98a3ce0ff61cf4009e7ead7f052dfdb76c` with subject `docs: record Supabase CLI login checkpoint`.
- There is no configured remote or upstream, no stash, and one worktree at `C:/7bam`.
- Before this handoff edit, tracked staged and unstaged changes were empty. Exactly five protected concurrent-work files were untracked.
- Supabase CLI is pinned as dev dependency `2.111.0`. `supabase/.temp`, `supabase/.branches`, and root `.supabase` do not exist.
- The Repository remains unlinked. No Project list, link, Management API probe, Secret retrieval, schema, SQL, migration, RLS, function, pgTAP, Database mutation, or Project mutation has been performed.
- An individually approved browser-authentication CLI login completed according to the Product Owner's visible Terminal confirmation. The initial unused PAT was confirmed unused and revoked. No plaintext `~/.supabase/access-token` or new trace file was detected. Native credential location and login persistence remain independently unverified.
- The earlier post-login link go/no-go preflight returned `NOT READY`. A later official-source-only blocker-resolution preflight resolved its technical High findings: Supabase CLI PR `#5891` redacts API keys at the tracing boundary, PR `#5913` fixes stale Windows credentials surviving logout and closes issue `#5890`, and both fixes are included in release `v2.110.0`; installed `v2.111.0` is the direct successor release. The current link verdict is `READY WITH APPROVAL`, not executed.
- Read-only Dashboard inspection and Product Owner confirmation established the intended target without recording its reference: exact display name `7bam-dev`, intended account/Organization, Free plan, Tokyo region, Healthy status, PostgreSQL 17, paid add-ons disabled, development-only use, and synthetic data only.
- Supabase displays the primary branch as `main / Production`; the Product Owner explicitly confirmed this Project is not used as real Production, formal staging, or friend beta.
- The five protected files remain unread, unmodified, unstaged, and uncommitted.

## 6. Completed Work

- PHASE 0-5 documentation and audit baseline; PHASE 6 conditionally enabled.
- Expo / React Native / TypeScript shell and resilient Today, Group, Editor, and Reader local mocks.
- Page-local fixed-pen Doodle, shared Undo / Redo history, bundled Sticker placement, and local Page-lock state contracts.
- Apple Vision Photo-cutout source scaffold and measurement harness; M4 is held pending Apple/device/native evidence.
- Video local measurement, quarantine, two-object job, and production-handoff contracts; M5 remains unpassed and Video OFF.
- Dependency-free Invite claim, Private visibility, Solo authorization, and Invite creation authorization local contracts.
- `DEC-035` through `DEC-038` Supabase/Group relation technical boundaries and exact local Supabase CLI `2.111.0` scaffold.
- `DEC-039` disposable cloud-development fallback with synthetic-data-only and relation-foundation-only limits.
- Cloud connection preflight, separately approved CLI login checkpoint, post-login link go/no-go preflight, and human Dashboard target confirmation.
- `1d86fa9` synchronized login facts without elevating login to Project connection or Database readiness.

## 7. Decisions and Rationale

- `DEC-021` CONFIRMED: current `C:\7bam` is isolated from old Mewri / old 7bam; never use legacy code, schema, package, prompt, skill, or handoff as current implementation input.
- `DEC-029` CONFIRMED: commander writes bounded instructions; Product Owner submits them to a visible Codex CLI; concise results return for thin Repository audit.
- `DEC-032` through `DEC-034` CONFIRMED / LOCAL CONTRACT BOUNDARIES: private reads, Solo ownership, and Invite-creation authorization fail closed with metadata-free denial; they do not prove actual RLS.
- `DEC-035` CONFIRMED / LOCAL PREPARATION ONLY: simple Private reads require RLS, atomic multi-row writes require authenticated Server transactions, and migrations are Git-managed and separately approved per environment.
- `DEC-036` CONFIRMED / IMPLEMENTATION DEFERRED: domain User tombstone, one current Membership per User/Group, history separation, and contradiction fail-closed.
- `DEC-037` CONFIRMED / IMPLEMENTATION DEFERRED: nullable unique Auth mapping, multiple Group memberships, write plus read exact-one defense, non-exposed helper candidate, minimum grants, negative matrix, additive migration.
- `DEC-038` CONFIRMED / IMPLEMENTATION DEFERRED: UUID v4 candidate, detach/SET NULL and RESTRICT candidates, minimal active marker, and Supabase CLI plus pgTAP first test candidate.
- `DEC-039` CONFIRMED / CONNECTION SEPARATELY GATED: `7bam-dev` is disposable isolated development with synthetic data only. Login, link, migration creation, preview, apply, and Project changes are separate approvals. Cloud structural evidence does not pass actual RLS or M2.

## 8. Rejected or Superseded Approaches

- `DEC-025` is superseded by `DEC-029`; the commander does not directly run new code implementation.
- Do not use current CLI `2.111.0` link merely to save a Project reference without the separate link-only approval and stop conditions. Its link path can obtain service-role/secret material internally even though official trace-redaction fixes are present.
- Do not treat absence of plaintext `access-token` as proof of native credential persistence or account identity.
- Do not use Project listing as an implicit persistence check without a separate approval.
- Do not create schema manually in Dashboard or treat login/link approval as migration approval.
- Do not treat the Supabase UI label `main / Production` as authorization to use `7bam-dev` for real Production data.
- Do not connect the cleanup-first Video measurement harness directly to Upload or quarantine.

## 9. Files and Components Changed

This emergency readiness checkpoint changes documentation only and intentionally remains uncommitted:

- `docs/handoffs/2026-08-10-0014-project-handoff.md` — new emergency successor handoff.
- `docs/project/PROJECT_STATE.md` — current objective, link blockers, target confirmation, next action, and latest handoff pointer.

No implementation, package, schema, native, test, Obsidian, protected, credential, Supabase, Azure, or Docker file is changed by this handoff.

## 10. Git and Working Tree State

Verified before checkpoint edits:

- Branch: `main`
- HEAD: `1d86fa98a3ce0ff61cf4009e7ead7f052dfdb76c`
- Upstream/remote: none
- Stash: empty
- Worktrees: one, `C:/7bam`
- Tracked staged/unstaged: none
- Untracked: exactly the five protected files

After this checkpoint, the expected additional working-tree changes are one tracked modification (`PROJECT_STATE.md`) and one new untracked handoff file. The handoff skill prohibits staging or committing these changes. The five protected untracked files must remain untouched.

## 11. Commands and Tests Executed

Executed during the immediate pre-handoff audit:

- Read root `AGENTS.md`, `docs/INDEX.md`, `docs/project/PROJECT_STATE.md`, routing files, latest tracked handoff, handoff template, and generator script.
- Checked branch, HEAD, status, staged, unstaged, untracked, upstream, remotes, stash, worktrees, and ten recent commits.
- Ran `node --test tests/repository.test.mjs` during commander re-audit of the link preflight: passed `33/33`, exit `0`.
- Confirmed package and installed scaffold boundary at exact Supabase CLI `2.111.0`; confirmed `.temp`, `.branches`, and root `.supabase` absent.
- Performed read-only Dashboard confirmation of target name, internal reference consistency, region, plan, health, PostgreSQL major version, member role, and add-on state. No setting was changed and no Secret page was opened.
- Ran the handoff generator with `-Preview`, then created the exact handoff path using a child PowerShell `-ExecutionPolicy Bypass` without changing system policy.

Not rerun during this handoff: full unit suite, typecheck, lint, Metro build, native build, Docker, Database, migration, RLS, Supabase link, Azure operation, or external deployment.

## 12. Known Failures and Blockers

- Supabase link is technically `READY WITH APPROVAL` through route A (exact CLI `2.111.0` hosted link), but it is not authorized or executed. The immediate operational stop is the intentional uncommitted emergency handoff and `PROJECT_STATE.md` update; link requires a clean, reviewed Git boundary and a later link-only approval.
- The link target is human-confirmed. Official Supabase release evidence resolves the earlier trace-redaction and stale-Windows-credential findings, but a successful link would only prove that the saved credential can access the exact human-supplied Project reference; it does not prove an account display name and does not authorize Database changes.
- Actual schema, migration, RLS, helper, grants, pgTAP, DB fixtures, rollback/rebuild, and restore rehearsal remain unimplemented.
- Stable local Supabase Database execution was not established on the Windows PC due resource constraints.
- Native Swift compile, Apple Vision / AVFoundation device execution, paid Apple enrollment, signing, and TestFlight remain unavailable or separately gated.
- Visual design and accessibility acceptance remain human/designer work.

## 13. Open Questions

- After the isolated handoff commit, will the Product Owner approve the exact CLI `2.111.0` link-only checkpoint with the documented stop conditions?
- After link, who will own the separate migration-design, preview, apply, and rollback approvals?
- Should the next structural proof use the existing Azure Ubuntu VM with Docker-compatible local Supabase instead of hosted link?
- Can migration design and static audit proceed before any link or Database apply?
- Who owns and by when closes local reproducibility, corruption-fixture, rollback/rebuild, and restore debt?
- Which visual designer/workflow will review the existing mocks before they harden?
- When will Apple account/device/native validation become affordable and approved?

## 14. Assumptions and Unverified Information

- The read-only `Supabase link blocker resolution` task completed after this emergency checkpoint was first created. Commander verification confirmed the cited official Supabase issue, merged PRs, and v2.110.0 release notes; route A is now `READY WITH APPROVAL` after Git drift is resolved.
- CLI login success is based on the Product Owner's visible Terminal confirmation. Native credential persistence and actual CLI account identity are not independently verified.
- Dashboard target facts were verified read-only in this chat and confirmed by the Product Owner; browser authentication/session state must not be assumed to carry to another ChatGPT account.
- The Product Owner previously reported creation of an Azure Ubuntu development VM with no public IP and Bastion access. This handoff did not revalidate VM runtime, cost, power state, Docker state, or data.
- No claim is made that current mocks are visually final or that native Photo/Video sources compile or run on device.

## 15. Risks and Watchouts

- A new account may have different Codex model availability or usage limits. For architecture/security work, current canonical routing uses GPT-5.6 Sol with high reasoning when available.
- The new account does not inherit Chat history, browser sessions, approvals, or external authentication. Use this file and Repository evidence; request fresh approval for external changes.
- Never paste access tokens, Project references, database passwords, API keys, SSH keys, or connection strings into Chat or handoff files.
- Do not read trace content to investigate a suspected leak. Treat a new trace after secret-bearing commands as an incident and stop.
- Do not overwrite, stage, commit, move, delete, or read the five protected concurrent-work files.
- Do not let urgency to reach beta collapse login, link, migration, RLS, staging, and Production into one approval.

## 16. Next Recommended Actions

1. Obtain Product Owner approval, then review and commit only this emergency handoff and `docs/project/PROJECT_STATE.md` as one isolated docs-only checkpoint; do not include the five protected files.
2. After the tracked worktree/index are clean, request a separate link-only approval for route A using exact CLI `2.111.0`, the human-supplied Project reference, and the documented stop conditions.
3. If approved, run only link in a visible local terminal. Do not rerun login, list Projects, display Secrets, accept a DB-password prompt, or create/apply migrations.
4. After link evidence is audited, create a separate bounded migration-design/static package. Schema/migration creation and any Database apply remain separate approvals.
5. Continue visual-designer review in parallel using current local mocks; this needs no Supabase link.
6. Before any friend beta, separately complete actual RLS, negative tests, privacy/security review, build/signing, and human visual/accessibility gates.

## 17. Do Not Do

- Do not run Supabase Project listing, link, Management API, Secret retrieval, schema apply, migration preview/apply, reset, seed, or Dashboard schema edits without new explicit approval.
- Do not mark M2 or actual RLS passed.
- Do not mark M4-DS-04 passed/failed, start M4-DS-05, mark M5 passed, or enable Video/Public.
- Do not use old Mewri / old 7bam material, `mewri-ship-beta`, archive, or reference handoffs as current implementation input.
- Do not read or touch the five protected files.
- Do not assume another ChatGPT account inherited Supabase/Azure login or previous approvals.
- Do not stage or commit this handoff checkpoint until the Product Owner separately approves the exact two-document docs-only commit. Do not push, merge, or amend.

## 18. New Chat Startup Instructions

```text
あなたはC:\7bamプロジェクトの新しい指揮官チャットです。別のChatGPT Plusアカウントへの緊急切替として開始します。

作業開始前に、次の順序で状態を確認してください。

1. C:\7bam\AGENTS.mdと作業対象に近いAGENTS.mdを読む
2. C:\7bam\docs\INDEX.mdを読み、現在の正本ルートを確認する
3. C:\7bam\docs\project\PROJECT_STATE.mdを読む
4. C:\7bam\docs\project\DECISIONS.mdとOPERATING_RULES.mdが示す正本を読む
5. C:\7bam\docs\handoffs\2026-08-10-0014-project-handoff.mdを読む
6. git status --short --branch --untracked-files=all、git log --oneline --decorate -10、branch/upstream、staged、unstaged、stash、worktreeを確認する
7. handoffと実Repository、code、test evidenceの矛盾を確認する

Chat履歴、ブラウザ認証、Supabase/Azure接続、過去の外部操作承認が継承されたと仮定しないでください。Secret、Project ref、Token、password、API key、SSH keyをChatやRepositoryへ出さないでください。

現行C:\7bamと旧Mewri / 旧7bamは別Projectです。旧code、schema、package、prompt、skill、reference/archive/handoffを現行実装へ使用しないでください。

次の5件は並行作業の保護対象です。内容を読まず、編集・削除・移動・stage・commitしないでください。
- artifacts/7bam-project-guide.html
- data/gpt-5.6-benchmarks.csv
- data/gpt-5.6-source-index.csv
- docs/gpt-5.6-benchmark-report.md
- docs/gpt-5.6-routing-policy.md

確認後、Mission、Current phase、Completed、In progress、Blocked、Git state、Unverified、Approval gates、Next one small taskを簡潔に報告してください。

最優先は、このhandoffとPROJECT_STATEの2文書だけを独立docs-only commitにしてGit境界をcleanにすることです。公式Supabase資料の再監査により、exact CLI 2.111.0のhosted linkはREADY WITH APPROVALですが、まだ承認・実行されていません。commit後も、login再実行、Project一覧、link、Secret/trace内容読取、Docker/Azure操作、schema/SQL/migration/RLS作成は行わず、link-onlyの新しい明示承認を待ってください。

重大な矛盾がなければ確認だけで停止せず、このread-only preflightへ進んでください。コード実装が必要になった場合は、指揮官が小さな指示文を作り、Product Ownerが可視Local terminalのCodex CLIへ投入するDEC-029運用を守ってください。
```

## 19. Acceptance Checklist

- [x] Repository authority and project-isolation rules were followed.
- [x] Branch, HEAD, staged, unstaged, untracked, upstream, remote, and stash were checked.
- [x] Verified facts are separated from chat reports and unverified assumptions.
- [x] Test and build results identify when and how they were obtained.
- [x] Decisions use explicit status labels and preserve superseded history.
- [x] Protected or parallel changes were not modified.
- [x] No secret or personal value is included.
- [x] `PROJECT_STATE.md` points to this handoff.
- [x] The successor prompt contains this handoff's exact path.
