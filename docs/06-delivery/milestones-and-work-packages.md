# Milestones and Codex Work Packages

**Status:** DRAFT  
**Version:** 0.1.30
**Last updated:** 2026-08-30
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 実装Milestone、完了条件、Codex / 人間の役割、Task template  
**Related documents:** [Codex rules](../../AGENTS.md)、[Acceptance](../04-verification/acceptance-accessibility-traceability.md)、[Operations](../05-operations/beta-operations-admin-analytics.md)  
**Source references:** SRC-001、OpenAI Codex公式Best Practices  
**Decision references:** DEC-001〜DEC-023、DEC-028〜DEC-040、DEC-042〜DEC-043
**Requirement IDs:** M-000〜M-008

## Milestone overview

| ID | Milestone | Outcome |
|---|---|---|
| M-000 | 仕様・Repository・環境 | 安全に作業できる入口と検証command |
| M-001 | Mock UI骨格 | 主要画面を実Dataなしで比較可能 |
| M-002 | Auth・Invite・Group・Solo | Private membership境界 |
| M-003 | Photo・Theme・Other | 写真の中核Daily flow |
| M-004 | Editor・Final Review・Reader | Page lockとCompleted ZINE |
| M-005 | 最大5秒Video | 安全検証を通った限定Video |
| M-006 | Feed・Profile | 最小Discovery / Archive |
| M-007 | Platform Admin・Analytics | β運用と観測 |
| M-008 | QA・Security・TestFlight | β開始判定 |

## M-000 仕様・Repository・環境

Codex：

- 実Repository構造をread-only監査。
- package manager、実command、既存変更を確認。
- root AGENTSのTBD commandを実測結果で更新。
- mock / staging / production境界案を提示。
- docs link / ID checkerを追加候補として実装。

人間：

- Repository / GitHub access。
- Branch rule。
- Apple / Expo / Supabase等の外部作成承認。
- Design review端末一覧。

Done when：

- Critical / HighなRepository矛盾が整理済み。
- 実行成功したinstall / lint / typecheck / test / build commandが記録済み。
- SecretなしでMock appが起動。
- 外部書込みなし。

## M-001 Mock UI骨格

Scope：

- Today投稿前 / 後。
- Navigation骨格。
- Group。
- Reader。
- Editor lock表示。
- Loading / Empty / Error。

Done when：

- Mock dataだけでiOS preview。
- 小画面・標準画面・文字拡大Screenshot。
- 人間がDesign比較を承認。
- Auth / DB / Storageをまだ接続しない。

## M-002 Auth・Invite・Group・Solo

Local checkpoint status：

- `M2-AUTH-01a` is complete at `d52db44`, with `672c589` as the commander audit correction: dependency-free Invite claim / Membership local state contract and TST-001〜003 negative/idempotency tests only. It covers Invite expiry, revoked/invalid boundaries, redacted failure, duplicate Membership prevention, idempotency replay/conflict, mismatch-preserving later claim success, exact schemas, timestamps, immutability, and non-empty opaque identities without adding M4/M5 Gate state to Auth local state.
- The final focused test passed 13/13; the full suite passed 163/163; typecheck and lint passed. M2 remains unpassed. Actual Auth, Supabase, Email OTP, Resend, DB, RLS, UI, and external communication remain unimplemented and unverified.
- The read-only TST-004 preflight is complete. Its result was local authorization contract readiness `CANONICAL DECISION REQUIRED` for Group / object ownership resolution, Membership allow state, and denial-redaction semantics; actual Supabase RLS readiness was `NOT READY`.
- `DEC-032` completes that canonical clarification: Group / Post / ZINE / Private Asset resolve through authoritative Group ownership evidence, only the target Group's exactly `active` Membership permits read, and unauthorized / nonexistent resources produce the same metadata-free `NOT_FOUND`.
- `03f7c397de95914561f7e5d14b7e32eb8ec93bb6` completed the dependency-free DEC-032／PER-031／TST-004 Private visibility contract and negative tests for Group、Group Post、指定Private ZINE、Private Asset. Exactly `active` target-Group Membership permits read; unauthorized、nonexistent、不正入力 return the same metadata-free `NOT_FOUND`; Private Asset requires authoritative private parent reference evidence.
- Focused Private visibility test passed 12/12; Invite test passed 13/13; full suite passed 175/175; typecheck and lint passed. Commander independent re-audit repeated focused 12/12 and typecheck, with Critical / High findings 0.
- Actual Server evidence、Supabase、RLS、DB、Storage、schema、migration、UI、network remain excluded, unimplemented, and unverified. Actual RLS remains `NOT READY`.
- The read-only TST-033 Solo owner boundary preflight is complete. It separated a dependency-free local authorization contract from actual Supabase / RLS and returned local readiness `CANONICAL DECISION REQUIRED`; actual RLS readiness remains `NOT READY`.
- `DEC-033` completes that canonical clarification for TST-033 only: authoritative requested-context SoloWorkspace owner evidence, separate read / create / update / remove operations, a shared metadata-free `NOT_FOUND`, and exactly `active` SoloWorkspace access. Solo Workspace as a whole remains PROVISIONAL. TST-034 was outside DEC-033 and now has only the separate DEC-035 minimum boundary.
- `5268625` completed the dependency-free DEC-033／PER-019／TST-033 Solo authorization contract and negative tests in exactly two files: `src/auth/soloAuthorization.ts` and `tests/solo-authorization.test.mjs`. It covers Solo Workspace、Solo Post、Solo ZINE、Solo Asset、read、create、update、通常表示からのremove、requested-context owner evidence、private Asset parent context、exact `active` lifecycle、metadata-free `NOT_FOUND`、exact schema、fail-closed、input immutability、determinism、frozen results, and no dependency/runtime integration.
- Focused test passed 16/16; Invite／Private visibility／Solo regression passed 41/41; full suite passed 191/191; typecheck、lint、`git diff --check`、`git diff --cached --check` passed. Commander independent re-audit repeated focused 16/16 and typecheck with Critical / High findings 0.
- The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking and package configuration was not changed. Actual Supabase、RLS、DB、Storage、schema、migration、Server、UI、network remain unimplemented and unverified; actual RLS remains `NOT READY`.
- M2 remains unpassed. Solo Workspace remains PROVISIONAL, Public／Video remain OFF, M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, and M5 remains unpassed. At this DEC-033 checkpoint TST-034 was undecided; DEC-035 now approves only its minimum boundary, while details and implementation remain incomplete.
- The read-only TST-058 preflight is complete. It confirmed no canonical conflict in the all-active-Member Invite principle, returned local authorization contract readiness `CANONICAL DECISION REQUIRED`, and kept actual Supabase / RLS readiness `NOT READY`.
- `382ea819` created the Product Owner decision brief as a non-canonical proposed input. On 2026-08-03 the Product Owner responded `4件すべての承認`; `DEC-034` completes the canonical clarification for requested target Group / active Membership evidence, exactly `active` Group lifecycle, a TST-058-specific metadata-free `NOT_FOUND`, and separation of authorization from Invite issuance.
- `86d9331` completed the dependency-free Invite creation authorization contract and negative tests in exactly two files: `src/auth/inviteCreationAuthorization.ts` and `tests/invite-creation-authorization.test.mjs`.
- The completed contract requires authenticated actor, requested target Group, exactly `active` Group evidence, and exactly `active` Membership evidence. Role or creator attributes are not alternate evidence; all denials use the same metadata-free `NOT_FOUND`. Exact schema, fail-closed behavior, determinism, input immutability, and frozen results are verified.
- CLI validation passed focused 13/13, Auth regression 54/54, full suite 204/204, typecheck, lint, and diff checks. Commander independent re-audit passed Auth regression 54/54, confirmed commit/scope/hunks/Git state/DEC-034 boundaries, and found Critical / High 0.
- `MODULE_TYPELESS_PACKAGE_JSON` remains a known non-blocking warning and package configuration was not changed. Actual Supabase、RLS、DB、Email、Invite issuance、iOS build remain unimplemented and unverified.
- The M2 remaining-work read-only prioritization preflight is complete. It separated completed local contracts from missing schema / migration / RLS / Server / external setup and recommended a Product Owner decision brief before any Supabase connection.
- `40b6954` added only `M2_SUPABASE_BOUNDARY_DECISION_BRIEF.md` as proposed, non-canonical input. On 2026-08-04 the Product Owner responded `4件すべて推奨案を承認する`; `DEC-035` is the durable canonical record and the brief remains non-canonical approved input.
- `DEC-035` confirms four local-preparation boundaries: owner-explicit revision-fixed Private Solo Completion without Group Approval or Public; Group / active inviter evidence / Email recipient-bound one-time Invite lifecycle with hash-only token storage, expiry, revocation, creation idempotency, and minimal Audit; mandatory RLS for simple Private row read plus authenticated Server transaction for atomic multi-row mutation; and Git-managed migration progressing from external-connection-free local scaffold to synthetic-data isolated staging before any separately gated production action.
- DEC-035 does not implement or approve physical schema、SQL、migration、RLS policy、Server function、runtime dependency、Supabase / Resend connection、account、Project、Secret、cost、Backup、deploy. The separately approved `87cf2af` adds only the local Supabase CLI dev dependency and scaffold boundary; actual RLS remains `NOT READY`.
- The external-connection-free `local Supabase scaffold / RLS test-harness read-only preflight` and its CLI-only implementation are complete. `f539fff` then added the non-canonical Group membership Product decision brief without schema or runtime implementation.
- `87cf2af657de922333b585ab39d7ef2c2eb33e58` (`chore: scaffold local Supabase tooling`, parent `e58f3c2a7434f9eb72270743098c5122b8efac0d`) changed exactly six approved files: `.gitignore`、`.easignore`、`package.json`、`package-lock.json`、`supabase/config.toml`、`tests/repository.test.mjs`. Supabase CLI `2.111.0` is an exact dev dependency; `@supabase/supabase-js`、schema、SQL、migration、seed、RLS、Storage policy、Function、Docker、DB、account、Project、Secret、and external connection were not added or used.
- CLI validation passed repository test 33/33, EAS upload boundary test 1/1, full suite 205/205, typecheck、lint、and diff checks. Commander independently confirmed commit、parent、scope、Git state、dependency/version/registry boundaries, reran repository 33/33 and EAS 1/1, confirmed CLI 2.111.0, and found Critical / High 0; full suite、typecheck、and lint were not rerun by the commander.
- M2 remains unpassed. Actual RLS remains `NOT READY`; Public／Video remain OFF, M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Solo Workspace remains PROVISIONAL. TST-034 has only the DEC-035 minimum boundary approved; detailed Completion conditions and implementation remain incomplete. DEC-012 remains `PROVISIONAL / EXPERT REVIEW` and RSK-016 remains in force.

DEC-042 ordered separate Gates（formal Work packageではない）：

1. Docs-only Decision recording：helper identity / fail-closed behavior、`SECURITY DEFINER` conditional exception、empty `search_path`、schema qualification、ACL、owner verification boundaryだけを記録する。SQL、Database、RLS、grant、applyは承認しない。
2. Three-file static implementation Gate：`4d4d494655222fd992199a1e0bcbdb9b8741647b`で、一つのhelper migration、一つのfocused helper pgTAP、既存`tests/repository.test.mjs` guard更新の正確な3fileを実装済み。既存`20260810000000` migrationと54-test Relation Foundation pgTAPは不変。
3. Local static validation Gate：productionのunique / boolean constraintを弱めず、repository guardを含む3fileを静的検証する。duplicate / unknown corruption fixtureは作成せず、duplicate / unknown handlingは既存constraint確認とexact-one実装のstatic inspectionだけに限定する。corruption behaviorは未検証のままとする。
4. Prospective-owner read-only evidence Gate：migration `current_user` / `session_user`、`private.domain_users` / `private.groups` / `private.current_memberships`のexact owners、三ownerの一致、migration executorとの一致、prospective ownerのsuperuser / `BYPASSRLS` / `LOGIN` / API・Mobile-role状態を確認する。
5. Exact-owner Product Owner approval Gate：Gate 4のexact evidenceに対する承認を得る。read-only確認の完了をowner承認とみなさない。
6. Database apply approval and execution Gate：対象とartifactを再確認して別途Product Owner承認を得た後にだけ実行する。owner承認、implementation完了、local static validation完了をapply承認とみなさない。
7. Post-apply read-only owner verification Gate：承認済みapply後にactual helper ownerが承認roleと一致することを別途確認する。actual RLS negative integrationだけを後続の別Database Gateとして残し、M2合格はさらに別の未完了検証とする。

2026-08-26 docs-only checkpointはGate 1だけを完了した履歴として残す。2026-08-27 local-only execution checkpointでGate 2〜7は完了した。static validationはfocused 46/46、typecheck、targeted lint、diff checks PASS、full lintはscope外`.tmp/ui-bridge-plugin/UI-Bridge-v0.1/code.js`の既存49 errorsでFAIL。isolated Codespaceのprospective owner `postgres`をProduct Ownerが別承認し、local apply exit `0`、version `20260827000000` recorded、helper exactly one、actual owner一致、focused pgTAP 27/27 PASSを確認した。RLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integration、corruption behaviorは未実施・未検証である。linked / remote Supabase、Production、formal staging、real dataは未適用・不変で、M2は未合格、actual RLSは`NOT READY`のままである。新Decision、Requirement、Test ID、formal Work package、handoffは作成しない。

DEC-043 minimum Group identity read RLS separate Gates（formal Work packageではない）：

1. Docs-only Decision recording：最初のactual RLS対象を、`private.groups(id)`を参照するid-only `public.groups`のSELECT-only readへ限定する。policy conditionは`private.is_active_group_member(id)`だけとし、future policy migrationの`authenticated`権限はtable `SELECT`とhelper `EXECUTE`だけとする。
2. Static implementation Gate：`705fc5f2bbafe2cedf0813c68853d5dccdba05c5`で、新規Group identity RLS migration、新規focused pgTAP、既存helper pgTAPのauthenticated EXECUTE assertion更新、既存repository guard更新の正確な4fileを実装済み。private relation直接privilege、write、Group settings / content、corruption fixture、HTTP mappingを含めない。
3. Local static validation Gate：SQL構造、policy expression、ACL、forbidden scope、既存artifact不変を確認済み。focused Node tests 47/47、typecheck、targeted lint、diff checksがPASSした。完了をDatabase applyまたはactual RLS全体の合格とみなさない。
4. Local Database apply / negative integration Gate：target、history、artifact、owner、stop conditionsをread-only確認し、Product Ownerの別承認後に実行済み。migration apply exit 0、version `20260828000000` recorded、actual owner `postgres`一致、focused RLS pgTAP 31/31 PASSを確認した。helper pgTAPの初回2/27 failureはtest assertion反転で、Database ACL変更なしに`ef48983f9964df0c07b8ace6a5c556505dfe0afa`がtest / guardだけを修正し、corrected 27/27 PASSとなった。
5. Linked / remote Gate：linked target、Backup / rebuild、real-data absence、artifact、preview、apply、testをさらに別承認とし、local evidenceを昇格させない。

この2026-08-28 checkpointはGate 1だけを完了する。新しいRequirement、Test ID、formal Work package、handoffを作成せず、SQL、Database、test、linked / remote操作を承認しない。M2は未合格、actual RLSは未実装・未検証・`NOT READY`のままである。

2026-08-30 local-only execution checkpointでGate 2〜4は完了した。migration / focused RLS pgTAP / corrected helper pgTAP SHA-256は`4b715cd51a2f39f27cbbbf0900330fc3df8230683f186797d6da97fd321de057`、`c9dcb2cf5af6ca2b8917a1974feafff10b809a19ca5f4529f38ac0e3f4556c04`、`67c0e4ffe1f5fed7c94ac9888be97a3609af662cc3ec70540b5ab3fa85e729be`である。post-test inventoryはPostgres一件running / healthy、temporary `pg_prove` container 0、承認済みimage三件だけで、Codespaceは`Shutdown`となった。Gate 5のlinked / remote Supabase、Production、formal staging、real data、corruption fixture / behavior、broader Group content RLS、HTTP mappingは未実施である。M2は未合格、actual RLS全体は`NOT READY`のままで、新しいDecision、Requirement、Test ID、formal Work package、handoffは作成しない。

Scope：

- Supabase AuthのEmail OTP。
- one-time Invite。
- Membership。
- Private Group RLS。
- Solo owner boundary。
- LOCKED / MEMBER_EDITABLE Group settings。
- 本人退出、他Member除外承認、Group削除承認。

Done when：

- TST-001〜004、TST-033〜034、TST-039〜041、TST-055〜058、TST-062〜067。
- 非Member negative tests。
- service roleがMobileにない。
- Resend account、Domain / DNS、SMTP secretが人間承認済みで、OTP limit / session失効Testが成功。
- RSK-016が解決するまでMember除外 / Group削除をfeature OFFにし、Codexが既存contentの扱いを推測しない。

DEC-036 canonical checkpoint：

- `f539fff8667c411ed49b5b102669ef0462185f71` added only `M2_GROUP_RLS_PRODUCT_DECISION_BRIEF.md` as `PROPOSED DECISION INPUT / NOT SOURCE OF TRUTH / NOT APPROVED`. On 2026-08-08 the Product Owner responded exactly `4件すべての推奨案を承認する`; the brief is now `APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH`.
- `DEC-036` confirms four Product boundaries only: immediate Login / Session revocation with a minimized domain User tombstone and no unconditional Auth cascade; one current Membership per User / Group with history / Audit separated from authorization evidence; no automatic priority for duplicate / contradictory current Membership and fail-closed read / create / update with an auditable repair entry; and exactly `active` current Membership as the only allow evidence while nonactive records are not immediately physically deleted.
- Concrete retention、tombstone content、complete deletion、Backup erasure、legal / Privacy conditions、physical table / field / constraint、event schema、status enum、rejoin transition、repair actor / UI / notice / deadline / automation、complete lifecycle、retention、recovery deadline / procedure remain TBD. DEC-012 remains `PROVISIONAL / EXPERT REVIEW`; RSK-016 and Member removal / Group deletion feature OFF remain unchanged, and existing Post / Asset handling is not inferred.
- DEC-036 does not implement or approve schema、SQL、migration、RLS policy、Server function、pgTAP、dependency、DB、or external connection. The external-connection-free, no-change `physical schema / minimum Group-read RLS technical decision read-only preflight` is complete; its approved technical boundary is now recorded by DEC-037.

DEC-037 canonical checkpoint：

- `2775c32a58f1a71b0cc8337d24b02c0bcef21a1e` added only `M2_GROUP_RLS_TECHNICAL_DECISION_BRIEF.md` as proposed non-canonical input, and `3be80d096f5a96a073de0210466fdd4e488d1473` aligned its Auth mapping recommendation with the completed preflight. On 2026-08-08 the Product Owner responded exactly `8件すべての推奨案を承認する`; the brief is now `APPROVED INPUT / RECORDED AS DEC-037 / NOT SOURCE OF TRUTH`.
- `DEC-037` confirms eight implementation-deferred technical boundaries: stable domain User plus nullable unique Auth mapping; one current Membership per User / Group pair plus separate history / Audit without limiting a User to one Group; write duplicate prevention plus read exact-one; a non-exposed boolean helper as the first Group-read RLS candidate; explicit minimum grants and internal boundaries; DB 0-row plus App / Server metadata-free `NOT_FOUND` without privileged existence fallback; the minimum negative-test matrix using existing Test IDs; and an additive first migration with synthetic local verification, separately approved isolated staging, environment-specific human approval, and forward-fix for data-loss Risk.
- Auth ID direct use is not adopted. An independent mapping relation is a future candidate only if multi-identity, multiple providers, or mapping history becomes necessary. Physical field / relation / FK, `SECURITY INVOKER` / `DEFINER`, owner, `search_path`, schema、constraint、index、SQL、migration file、RLS policy、function、pgTAP、fixture / harness remain unconfirmed and unimplemented. `SECURITY DEFINER` would require a separate Security Review.
- DEC-037 does not create a formal Work package or authorize implementation, Docker、Database、Supabase connection、Secret、staging / Production operation、dependency、deploy. M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video / Public remain OFF; M4-DS-04 remains HOLD / unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL; TST-034 still has only the DEC-035 minimum boundary; DEC-012 remains `PROVISIONAL / EXPERT REVIEW`; RSK-016 and Member removal / Group deletion feature OFF remain in force.

DEC-038 canonical checkpoint：

- `48510bb6fa2ac8c3e298e99629a1b88d2a6b8036` added only `M2_GROUP_RELATION_FOUNDATION_DECISION_BRIEF.md` as proposed non-canonical input. On 2026-08-08 the Product Owner responded exactly `判断1〜6の推奨案を承認する。`; the brief is now `PARTIALLY APPROVED INPUT / DECISIONS 1-6 RECORDED AS DEC-038 / DOCKER OPERATIONS SEPARATELY GATED / NOT SOURCE OF TRUTH`.
- `DEC-038` confirms six implementation-deferred technical boundaries: Database-generated random UUID v4 separate from Auth identity; domain User nullable unique Auth mapping with a future independent relation only for multi-identity / provider / history need; authenticated Server detach plus `SET NULL` equivalent; Membership→domain User / Group `RESTRICT` equivalent, Auth mapping→Auth `SET NULL` equivalent, and no domain-data `CASCADE`; a minimal active / nonactive marker with exact-active authorization; and existing Supabase CLI plus pgTAP as first local DB test candidates with a mandatory local-only guard and no initial `@supabase/supabase-js`.
- User / Group pair current uniqueness, multiple Group membership, no User-only unique, no status in the unique key, and the distinction between local contracts and actual RLS remain unchanged. Physical names、schema、SQL、migration、RLS、function、pgTAP file、command、runtime dependency are not implemented or approved.
- Docker installed-state read-only confirmation is complete: Docker CLI, Docker Desktop executable, bundled CLI, Docker service / process / registered app were not detected; the WSL command exists but its detailed state was not checked because of permission restriction. This makes Docker not installed likely, but does not prove it. Privilege elevation、install、start、image download、container / volume creation、cleanup remain unapproved and unexecuted.
- Docker-compatible runtime availability is a prerequisite before relation-foundation implementation can start. The next decision is whether to approve Docker install; install, start, image download, and container creation remain separate approvals. M2 remains unpassed; actual RLS remains `NOT READY`; all other Gates remain unchanged.

DEC-039 canonical checkpoint：

- `0992d5f7cf8a4782b5b22436d0506c78ee3e5425` added only `M2_CLOUD_DEV_FALLBACK_DECISION_BRIEF.md` as proposed non-canonical input. On 2026-08-09 the Product Owner responded exactly `5件すべての推奨案を承認する。`; the brief is now `APPROVED INPUT / RECORDED AS DEC-039 / NOT SOURCE OF TRUTH`.
- `DEC-039` classifies Product Owner-reported `7bam-dev` as disposable isolated development only, separate from Production、formal staging、and friend beta, with synthetic data only. It creates a narrow exception to DEC-038's Docker-compatible runtime prerequisite for additive relation-foundation structural verification only.
- RLS、helper、grant、history / Audit、Invite、Post、ZINE、Asset、Solo、Public、Video are outside the exception. CLI login and link are separately approved operations; connection never implies Database-change approval. Migration creation、static audit、target confirmation、preview、and apply are separated, and each cloud apply needs explicit Product Owner approval.
- Destructive operations、automatic seed、cloud corruption fixtures、Dashboard schema edits、real friend data are prohibited. Cloud results are supplemental evidence only; local reproducibility、corruption、rollback / rebuild、restore remain verification debt, and M2 / actual RLS remain unpassed / `NOT READY`.
- The read-only cloud connection preflight is complete. It confirmed exact CLI `2.111.0`、expected metadata and exclusion boundaries、Secret risks、target identity checks、stop conditions、and separate login / link / migration preview / migration apply approvals without contacting a Supabase account or Project.

Supabase CLI login checkpoint：

- Based on a separate Product Owner approval, login alone was executed. The initially created PAT named `7bam-local-cli-2026-08` was confirmed `Never used` and revoked. No PAT value、prefix、suffix、Database password、API key、connection string、or other Secret information is recorded.
- CLI agent auto-detection selected JSON non-interactive mode. Login ultimately succeeded through browser authentication with `--agent no`; success is based on the Product Owner's visible Terminal confirmation.
- No plaintext `~/.supabase/access-token` or newly created trace file was detected. Existing trace contents were not read. `telemetry.json` had a timestamp update, but its contents were not read. `cmdkey` / `vaultcmd` did not detect a Supabase-named credential target, so native credential location and login persistence remain independently unverified.
- Login did not list Projects、link、retrieve Secrets、or perform schema、SQL、migration、RLS、Database / Project changes. The Repository was unchanged by login and remains unlinked. Actual RLS remains `NOT READY`; M2 remains unpassed; M4 / M5 / Video / Public / Solo and all other existing Gates remain unchanged.
- The post-login go / no-go and official-source-only blocker-resolution preflights are complete. Human Dashboard confirmation fixed the exact development target without recording its reference; Supabase CLI v2.110.0 official release evidence fixed the earlier trace-redaction and Windows stale-credential findings, and installed v2.111.0 inherits those fixes.

Supabase CLI link-only checkpoint：

- After separate Product Owner approval and the isolated `7c534c5` handoff commit, exact CLI `2.111.0` link-only execution completed in a visible local Terminal using a masked, human-supplied Project reference. Project listing、login rerun、Secret display、DB password input、schema、SQL、migration、RLS、Database / Project mutation were not requested or recorded.
- Commander verification found expected non-empty `supabase/.temp` link metadata, confirmed `project-ref` is ignored, and found tracked worktree / index clean. Metadata values and Secret / trace contents were not displayed or read.
- The Repository is linked, but connection does not authorize implementation. M2 remains unpassed and actual RLS remains `NOT READY`; migration creation / static audit、preview、apply、Project mutation、real data、Backup、and deploy remain separately gated.

DEC-040 canonical checkpoint：

- `de4ae2a7075985c8a02331419eef1d336fa4efe1` added only `M2_GROUP_RELATION_FOUNDATION_MIGRATION_DECISION_BRIEF.md` as proposed non-canonical input. On 2026-08-10 the Product Owner responded exactly `6件すべての推奨案を承認する。`; the brief is now `APPROVED INPUT / RECORDED AS DEC-040 / NOT SOURCE OF TRUTH`.
- `DEC-040` confirms six implementation-separately-gated technical boundaries: non-exposed `private` schema with `domain_users`、`groups`、`current_memberships`; the minimal UUID / nullable Auth mapping / User・Group reference / fail-closed marker column set; nullable unique mapping、User／Group pair unique、non-cascade FK、one Group lookup index; safe structural pgTAP scope; explicit local／linked target selection; and separate file creation、static audit、target / history confirmation、preview、apply approval、apply、test、closeout Gates.
- No formal Work package or Test ID is created. `167b193f7863f733f63c66974d2dc593a2c6d1a6` implemented only one additive migration artifact、one 54-assertion structural pgTAP artifact、and the bounded repository guard update in the approved three-file scope.
- CLI validation reported focused `33/33`、full `205/205`、typecheck、lint、and diff checks passed. Commander re-audit confirmed the exact parent / scope、approved DDL、54 planned assertions、transaction rollback、forbidden-DDL absence、and focused `33/33`; it did not redundantly rerun full suite、typecheck、or lint.
- The migration and pgTAP remain unexecuted. No preview、apply、Database test、RLS、function、grant、Project change、Secret、Backup／restore occurred. Static artifacts are not actual RLS evidence; M2 remains unpassed, actual RLS remains `NOT READY`, and all other Gates remain unchanged.
- The next candidate is a read-only migration preview / apply execution-boundary preflight. It may define the exact command、target / history checks、stop conditions、and later approval evidence, but must not execute Supabase CLI、contact the Project、preview、apply、or run Database tests.

2026-08-26 local-only Relation Foundation execution checkpoint：

- Product Owner-provided external Codespace evidence records Personal Codespaces product budget visually confirmed `$0` with `Stop usage` `Yes`; the same isolated blank-template Codespace used for an empty local-only Postgres is now stopped. Migration `20260810000000` was reported `recorded=true`; corrected canonical test SHA-256 `cf964377311d45d4a212617ae8bc3de9afecda4c5fc45ef7ea71541255c5fd8c`; local pgTAP exit `0`、`Files=1`、`Tests=54`、`Result=PASS`.
- Post-test inventory was exactly one running healthy Postgres container, zero temporary `pg_prove` containers, and only `supabase/gotrue:v2.194.0`、`supabase/postgres:17.6.1.156`、`supabase/pg_prove:3.36` images. The commander did not reconnect or independently rerun the Database operation.
- This external evidence passes only the local Relation Foundation execution checkpoint. It is not linked/remote Supabase apply evidence; linked/remote Supabase、Production、formal staging、and real data were not accessed or changed. M2 remains unpassed; actual RLS remains unimplemented、unverified、and `NOT READY`; unfinished TST、Auth / OTP、Server enforcement、RSK-016、and all other existing boundaries remain unchanged. No Decision、Requirement、Test ID、Work package、or handoff is created.

## M-003 Photo・Theme・Other

Scope：

- Today Theme。
- Photo upload。
- 本人Theme Post後のOther。
- Post hide / Asset reference。
- Group作成時に固定するIANA timezoneとServer算出group local date。

Done when：

- TST-005〜013、TST-042、TST-045〜046。
- Retryで一Post。
- Timezone rule承認済み。
- Retention / deletionのHigh gapが解決。

## M-004 Editor・Final Review・Reader

Scope：

- Page-level lock。
- non-destructive Placement。
- Page上へ直接描く固定pen Doodle、Undo / Redo、layer全消去。
- 固定同梱Stickerの非破壊Placement。
- 自己所有Photoの被写体切り抜きSticker。TECH GATE通過時だけβへ追加。
- 他作者Stickerの同一Private Group内reuse grant。REV-004とnegative test通過前はOFF。
- revision / conflict。
- Proposal作成時のeligible member snapshot全員によるApproval。
- Proposal前のPrimary Theme必須選択と、最後の承認による即時Completion。
- Completed lock。
- Private Reader。

Done when：

- M4 baselineはTST-014〜021、TST-035、TST-043、TST-047〜051、TST-070〜074、TST-080。
- Photo切り抜きStickerを有効化する場合はTST-075、TST-078〜080を追加で通過する。Gate不合格なら理由を記録し、固定同梱Stickerのままdeferする。
- 他作者Sticker再利用を有効化する場合はREV-004とTST-076〜077、TST-079〜080を追加で通過する。それまではfeature OFFを検証する。
- Timeout / disconnect / recovery / undoの仕様承認。
- Review revision変更時のApproval invalidation。
- Visual acceptance。

### M-004 Doodle / Sticker work packages

1. `M4-DS-01`：Page直接DoodleのUI / state mock。固定pen、Undo / Redo、Undo可能なlayer全消去だけを表示し、brush / palette / eraserを追加しない。
2. `M4-DS-02`：Doodle layerをPage lock、expected revision、直近20操作、保存・conflict・復旧へ接続する。白紙Doodle Asset / Placementを作らない。
3. `M4-DS-03`：人間がvisualとREV-007の権利・licenseを承認した固定同梱Sticker setで、tray、Move / Scale / Rotate、z-order、gesture代替、Page revision保存を実装する。購入・license費用が発生する場合は人間承認前に停止する。
4. `M4-DS-04`：自己所有Photoの被写体切り抜きを端末内で行えるか技術検証する。対象iPhone、処理時間、edge品質、memory、offline、temporary cleanup、Expo互換性、Accessibilityを測定し、人間がcutout品質を判定する。新規Dependency・外部Service・課金は承認前に導入しない。
5. `M4-DS-05`：`M4-DS-04`合格時だけ、Photo選択、processing / preview / unsupported / failed、Private Sticker保存、参照保持を実装する。不合格時は理由を記録してdeferし、固定同梱Stickerを維持する。
6. `M4-DS-06`：他作者Stickerの同一Private Group reuse grant、username Credit、Group不一致を含むnegative test、取消し後の既存Placement方針を実装する。REV-004通過前はfeature OFF。
7. `M4-DS-07`：小画面、Dynamic Type、VoiceOver、touch / stylus、gesture代替、Doodle全消去、Photo処理状態、復旧を実機acceptanceする。

`M4-DS-01`〜`03`はM4 baselineとして進められる。`M4-DS-04`はDependencyを追加しないfeasibility task、`M4-DS-05`は技術・Privacy・人間visual Gate通過後だけ開始する。`M4-DS-06`はREV-004を越えるまで有効化せず、`M4-DS-07`の視覚判断は人間が行う。

## M-005 最大5秒Video

M-005は写真β開始の前提ではなく、独立Gate。

Scope：

- iOS trim / compression Spike。
- thumbnail。
- quarantine。
- Server duration / MIME / bytes inspection。
- promotion / cleanup。
- playback / Data Saver / Reduced Motion。
- measurement harnessとproduction preparationの責務分離。
- job-private local staging、provisional SHA-256 / bytes、foreground retry、24時間local cleanup。
- 一つのVideo Asset aggregate、二object ProcessingJob、UploadAttempt idempotency scope。

Local checkpoint status：

- `M5-VP-04e` is complete at `cab1f12`: dependency-free production handoff state contract and TST-081〜085 negative tests only. `458c003` removed the unapproved 32-attempt / 64-replay-receipt limits without replacing them with another fixed cap, and the commander focused audit passed 11/11 including 65 sequential explicit foreground User retries.
- This local checkpoint does not pass M5 or enable Video. Upload、Storage、DB、Server、worker、provider、Secret、account、cost、deploy、measurement harness wiring remain unimplemented and unapproved.

Done when：

- TST-025〜029、TST-052〜054、TST-081〜085。
- Original long VideoがServerへ送られない。
- Worker、cost、privacy、secretが承認済み。
- 失敗時はfeature flag OFFのままM-006へ進める。

## M-006 Feed・Profile

Scope：

- Private Completed Readerへの入口。
- Public snapshot / Public Feed、route、mutation、derivative生成、Public featureを現在OFFに維持。
- 友人10〜20人へのβ配布前に、Public implementation preparationを独立Work packageの必須Gateとして扱う。準備はActivation承認ではない。
- Activationには別の明示Decision、Completed ZINEに対するMemberの公開承認、Private制作データと分離したPublic Snapshot / derivative、取消し / takedown、法務・Privacy・Security・visual・Accessibilityの人間Reviewを必要とする。
- 最小Profile。

Done when：

- 現在はTST-044によりPublic UI / Server mutation / route / derivative生成が無効。
- 配布前の独立Work packageで実装準備scopeを確定する。具体的な承認者、取消し、takedown、UI、schema、providerは推測しない。
- Activation時はPublic approval / takedown / 法務・Privacy・Security・visual・Accessibility ReviewとTST-022〜024を追加Gateにし、Private Assetや元写真をPublic Readerへ直接公開しない。
- Private最小Profileのvisual acceptance。
- 個人Rankingなし。

## M-007 Platform Admin・Analytics

Scope：

- 緊急Invite取消 / member monitoring。
- Platform Admin / Researcherの2Roleと最小権限。
- Incident単位の期限付きPrivate Media Access。
- Core funnel。
- Audit。
- Observation Note。

Done when：

- DEC-020のRole MatrixがServerで実装されている。
- TST-030〜031、TST-036、TST-038、TST-068〜069。
- Analytics content allowlist。
- RetentionとTest Group除外。

## M-008 QA・Security・TestFlight

Scope：

- 全Acceptance。
- Security review。
- Backup / Restore / Rollback。
- Monitoring / cost alert。
- TestFlight。

Done when：

- Critical = 0、High = 0。
- TST-032、TST-037、TST-059〜061を含む全rehearsal成功。
- Database毎日Backup、Storage日次copy連続3回、月次restore scheduleを確認。
- Privacy / Terms / Expert Review完了。
- Product Ownerが主要画面を承認。
- TestFlight配布を人間が明示承認。

## Codex task template

~~~text
Task ID:
M-xxx / TASK-xxx

Goal:
一つの検証可能な結果

Context:
読む正本文書、Requirement ID、Test ID

Constraints:
変更禁止範囲、外部操作、Dependency、Design判断

Files in scope:
変更可能Path

Done when:
Test、render、Screenshot、diff、report

Permissions:
自動実行可能な操作

Stop when:
失敗回数、仕様衝突、Critical / High、承認が必要な操作
~~~

## Model / reasoning recommendation

現行OpenAI公式ガイダンスに基づく初期値。実測で調整する。

| Work | Model | Reasoning | Why |
|---|---|---|---|
| Product / Architecture / Security横断 | GPT-5.6 Sol | high〜xhigh | 複数正本とRiskを統合 |
| 重要実装 / debug | GPT-5.6 Sol | high | 変更と検証を一貫 |
| 小さく明確なUI / unit task | GPT-5.6 Sol | medium | 速度と品質 |
| 大量read-only scan | GPT-5.6 Terra候補 | medium | 費用・速度。ただし導入は任意 |
| 機械的link / format確認 | 利用可能な低コストmodel | low | 判断を含めない |

reasoningを高くする前に、Goal、Done when、対象文書、Testが不足していないか確認する。maxを標準にしない。

## Codexが担当

- 承認済み範囲のlocal code / docs。
- unit / integration / E2E test。
- Mock fixture。
- Screenshotとdiff。
- RLS policy候補とnegative test。
- migration案とdry run。
- 影響分析。

## 人間が担当

- Product / Scope / Design最終判断。
- 外部Service、契約、課金、Secret。
- Production / migration / deploy / distribution。
- Privacy / Terms / public approval。
- AcceptanceとGo / No-Go。

## Design checkpoints

- M1：Today、Navigation、Reader。
- M3：Capture、Today投稿後、Group progress。
- M4：Editor lock、Doodle / Sticker、Final Review、Reader。
- M6：Feed、Profile。
- M7：Platform Admin。

1回最大3問、同じcontent / stateでA/B/C比較する。

## External review checkpoints

- M2：Auth / Invite / RLS。
- M3：Privacy / retention / Photo rights。
- M4：Completion、Sticker再利用・Credit、Bundled Sticker license、public consent。
- M5：Video privacy / processor。
- M7：Platform Admin / Researcher。
- M8：Security / legal / recovery。

## First five implementation tasks after PHASE 6

1. Repository read-only auditと実command確認。
2. Docs link / Requirement ID validationのlocal script。
3. Mock Expo shellとToday投稿前screen。
4. Today投稿後 / Group progressのmock state。
5. Reader / Page navigationのmock state。

外部Service、Auth、DB作成は最初の5Taskへ入れない。

## Stop conditions

- Goalが二つ以上に広がる。
- 正本間の重大矛盾。
- 承認されていないDependency / Serviceが必要。
- Production / external writeが必要。
- 同じ失敗が2回、同じ修正loopが3回。
- Testなしで重要stateを変更しようとする。

## TBD

- Repository確認後のTask size、command、branch rule。
- β期間と最終schedule。

## Risks

- Milestone名を理由に、一度に大きな変更をCodexへ依頼すること。
- Model能力を権限・Test・Reviewの代替にすること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | M0〜M8とCodex Task template初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でAcceptance追跡とRequirement ID正本を補正 |
| 0.1.2 | 2026-07-21 | DEC-008〜010をM2〜M4のScopeとDone条件へ反映 |
| 0.1.3 | 2026-07-21 | DEC-011〜013をM3 / M4 / M6のGateへ反映 |
| 0.1.4 | 2026-07-21 | DEC-014〜017のEditor lock、Video profile、Auth、Group内同権限をM2 / M4 / M5へ反映 |
| 0.1.5 | 2026-07-21 | DEC-018〜020のRecovery Gate、Group governance、Platform RoleをM2 / M7 / M8へ反映 |
| 0.1.6 | 2026-07-22 | DEC-022のDoodle / StickerをM4 Scope、Work package、Acceptance Gateへ追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜きfeasibility、同一Group再利用へM4を再分割 |
| 0.1.8 | 2026-08-03 | DEC-028〜031とM5-VP-04eの二object production handoff local contract Gateを反映 |
| 0.1.9 | 2026-08-03 | `cab1f12` / `458c003`によるM5-VP-04e完了、未承認retry上限除去、11/11 commander audit、次の`M2-AUTH-01a` local contract候補を同期 |
| 0.1.10 | 2026-08-03 | `d52db44` / `672c589`によるM2-AUTH-01a Invite claim local checkpoint完了と、TST-004読み取り専用preflight候補を同期 |
| 0.1.11 | 2026-08-03 | TST-004読み取り専用preflightとDEC-032のcanonical clarification完了、次のbounded local contract候補、Public配布前準備 / Activation別Gateを同期 |
| 0.1.12 | 2026-08-03 | `03f7c397`によるTST-004 Private visibility local contract完了、12/12 focused test、175/175 full suite、commander再監査、次のTST-033読み取り専用preflight候補を同期 |
| 0.1.13 | 2026-08-03 | TST-033読み取り専用preflightとDEC-033のcanonical clarification完了、次のdependency-free local authorization contract / negative tests候補を同期 |
| 0.1.14 | 2026-08-03 | `5268625`によるTST-033 Solo authorization contract / negative tests完了、16/16 focused、41/41 regression、191/191 full suite、commander再監査、次のTST-058 read-only preflight候補を同期 |
| 0.1.15 | 2026-08-03 | TST-058 read-only preflight、`382ea819` brief、Product Owner承認、DEC-034 canonical clarification、次のdependency-free local authorization contract / negative tests候補を同期 |
| 0.1.16 | 2026-08-03 | `86d9331`によるTST-058 Invite creation authorization local contract / negative tests完了、13/13 focused、54/54 Auth regression、204/204 full suite、typecheck、lint、diff checks、commander再監査54/54、Critical / High 0、次のM2残作業read-only優先順位preflightを同期 |
| 0.1.17 | 2026-08-04 | M2残作業read-only preflight、`40b6954` decision brief、Product Ownerの4件承認、DEC-035正本化、次の外部接続なしlocal Supabase scaffold / RLS test-harness read-only preflight候補を同期 |
| 0.1.18 | 2026-08-04 | `87cf2af`の外部接続なしSupabase CLI local scaffold完了、CLI検証と指揮官独立再監査を記録し、次のphysical schema / minimum Group-read RLS design read-only preflightへ更新 |
| 0.1.19 | 2026-08-08 | `f539fff` brief、Product Owner承認原文、DEC-036のGroup Membership safety boundary、未実装範囲、次のtechnical decision read-only preflightを同期 |
| 0.1.20 | 2026-08-08 | `2775c32` / `3be80d0` technical brief、Product Ownerの8件承認原文、DEC-037 Group RLS technical boundary、次のimplementation-boundary read-only preflightを同期 |
| 0.1.21 | 2026-08-08 | `48510bb` brief、Product Ownerの判断1〜6承認原文、DEC-038 Group relation foundation技術境界、Docker読み取り確認とinstall別Gateを同期 |
| 0.1.22 | 2026-08-09 | `0992d5f` brief、Product Ownerの5件承認原文、DEC-039 cloud development fallback、接続・migration別Gate、検証負債を同期 |
| 0.1.23 | 2026-08-09 | read-only cloud connection preflight完了、個別承認されたSupabase CLI login結果、未確認credential永続性、Repository unlinked、次のpost-login link go / no-go read-only preflight候補を同期 |
| 0.1.24 | 2026-08-10 | post-login / blocker-resolution preflight、個別承認されたexact CLI 2.111.0 link-only完了、ignored metadataとclean Git検証、M2 / actual RLS Gate維持、次のadditive relation-foundation migration design read-only preflight候補を同期 |
| 0.1.25 | 2026-08-10 | `de4ae2a` brief、Product Ownerの6件承認原文、DEC-040 relation foundation migration技術境界、次のstatic-only implementation package別Gateを同期 |
| 0.1.26 | 2026-08-10 | `167b193` static-only migration／pgTAP／repository guard完了、CLI検証と指揮官再監査、Database未適用、次のpreview／apply execution-boundary read-only preflightを同期 |
| 0.1.27 | 2026-08-26 | DEC-042のdocs-only記録からfuture 3-file static implementation、local static validation、prospective-owner evidence、exact-owner承認、Database apply承認・実行、post-apply owner確認までの分離GateをM-002へ追加 |
| 0.1.28 | 2026-08-28 | 2026-08-27 DEC-042 local helper checkpointで3file実装、owner承認、local apply、27-test PASSと未実施RLS / remote境界を同期 |
| 0.1.29 | 2026-08-28 | DEC-043のdocs-only記録からid-only public Group readのstatic実装、local検証、Database、linked / remoteまでの分離GateをM-002へ追加 |
| 0.1.30 | 2026-08-30 | DEC-043 static実装、local apply / owner一致、31-test / corrected 27-test PASS、assertion repair、Shutdownと未実施linked / broader RLS境界を同期 |
