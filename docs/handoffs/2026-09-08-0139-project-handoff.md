# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-09-08 01:39:40 +09:00`
- Branch: `main`
- HEAD: `550fcc1946a2d2c898df5ae8fffd8c24b9194eb8`
- Working directory: `C:\7bam`
- Reason: `Transfer current progress, execution policy, and detailed next-step plan to a normal ChatGPT conversation`
- Source role: `Codex commander chat with direct local Repository access`
- Successor role: `Normal ChatGPT commander / planning partner; local access must be re-established or evidence supplied by the Product Owner`

## 2. Project Mission

7bamは、小さなPrivate Groupが日常のPhotoを持ち寄り、共同編集したZINEとして完成させるiOS closed betaである。軽い投稿、非公開の共同制作、非競争的な参加、静かなCompleted Reader体験を優先する。Photoがβのcoreであり、VideoとPublicは独立Gateを通過するまでOFFとする。

実装基盤はExpo / React Native / TypeScript + Supabase。現在はlocal mockとdependency-freeなauthorization contractを保持しながら、actual Database / RLSを小さなresource slice単位で段階的に実装・検証している。

## 3. Current Objective

最優先の小さな成果は、未commitの`DEC-044` Group Post physical foundationを安全に閉じることである。現在のstatic artifactは、Group Post専用の三column `public.posts`、SELECT-only RLS、最小ACL、focused pgTAP、repository guardまで作成済みだが、local DatabaseへのapplyとpgTAP実行は未承認・未実行である。

直近の推奨順序は次のとおり。

1. 現在の未commit `DEC-044`変更9ファイルを、既存User作業として保持したまま薄く独立再監査する。
2. 文書6件とstatic implementation 3件を混同せず、必要ならそれぞれ別の明示承認でlocal commitする。
3. disposableなlocal-only Postgresを対象に、target、migration history、artifact SHA、prospective owner、stop条件をread-only確認する。
4. Product Ownerの別承認後だけ、`20260907000000` migrationをlocal-onlyでapplyする。
5. post-apply owner / ACL / historyをread-only確認し、別承認されたfocused pgTAPを実行する。
6. local checkpointを正本文書へ同期し、さらに別承認でcommitする。

`DEC-043` linked / remote applyはこのhandoffの最優先ではない。再開する場合は、過去のlink identity不一致を解消するread-only確認からやり直し、local `DEC-044`作業と混ぜない。

## 4. Current Phase

- PHASE 6 implementationは進行中。
- M2は未合格。actual RLS全体は不完全で`NOT READY`。
- `DEC-040` Relation Foundation、`DEC-042` Membership helper、`DEC-043` minimum Group identity read RLSはlocal-only checkpointまで完了。
- `DEC-044` Group Post physical foundationはDecision / static artifact作成済みの未commit作業で、local Database apply / pgTAPは未実行。
- `DEC-045`により、可視Local terminalのCodex CLIに加え、Product Ownerが内容を確認できるCodex appもApproved Local Implementation Executorとして使用可能。
- M4-DS-04 Photo cutout feasibilityはHOLD / unpassed、M4-DS-05は未開始。
- M5は未合格、VideoはOFF。
- PublicはOFF。
- Solo WorkspaceはPROVISIONAL。
- `DEC-012`は`PROVISIONAL / EXPERT REVIEW`。
- `RSK-016`が未解決で、Member removal / Group deletionはfeature OFF。

## 5. Verified Current State

このhandoff作成時にRepositoryから直接確認した事実：

- Branchは`main`。
- HEADは`550fcc1946a2d2c898df5ae8fffd8c24b9194eb8`、subjectは`docs(governance): approve Codex app implementation path`。
- Git remote / upstreamは設定されていない。
- Stashは空。
- Worktreeは`C:/7bam`の1件。
- staged変更は0。
- tracked unstagedは次の7件。
  - `docs/00-governance/decisions-and-changes.md`
  - `docs/03-architecture/access-privacy-security.md`
  - `docs/03-architecture/data-model.md`
  - `docs/04-verification/acceptance-accessibility-traceability.md`
  - `docs/INDEX.md`
  - `docs/project/PROJECT_STATE.md`
  - `tests/repository.test.mjs`
- handoff作成前のuntrackedは、collapsed status上の次の8 entry、展開時24 files。内容・所有権を一括して推測せず、既存User作業として保持する。
  - `.agents/skills/7bam-ui-state-a11y-review/`
  - `artifacts/`
  - `data/`
  - `design/`
  - `docs/gpt-5.6-benchmark-report.md`
  - `docs/gpt-5.6-routing-policy.md`
  - `supabase/migrations/20260907000000_create_group_post_foundation_rls.sql`
  - `supabase/tests/group_post_foundation_rls.test.sql`
- `DEC-044`のuntracked migrationは24行、SHA-256は`b8b7833aa81e4ed84d0aa114256adcf956b5535108622f6bc0d112f2bb82308f`。
- `DEC-044`のuntracked focused pgTAPは361行、`plan(33)`、SHA-256は`f9c6f8dd2a654ca74938ef91bcac6ab9b9417014bc7dd7af41150ed70ed76bdb`。
- `tests/repository.test.mjs`には`DEC-044 Group Post foundation RLS remains a bounded static-only artifact`のguardが追加されている。
- Fresh local static validationはrepository + Private visibilityの48/48 PASS、targeted ESLint PASS、`git diff --check` / `git diff --cached --check` PASS。
- 最初のsandbox内Node testはWindows sandboxの`spawn EPERM`でtest body開始前に失敗した。同じread-only commandをsandbox外で再実行して48/48 PASSしたため、code failureとしては扱わない。
- このhandoffではDatabase、Supabase、Docker、Codespace、network、migration apply、pgTAP Database test、stage、commit、pushを実行していない。

Chat / operator報告としてのみ保持し、このhandoffでは再検証していない事実：

- `DEC-043`のisolated local Postgres checkpointは、local apply exit 0、RLS pgTAP 31/31 PASS、修正版helper pgTAP 27/27 PASSとして正本文書へ記録済み。
- development-only `7bam-dev`について、remote history空、application/Auth/Storageのvaluable data 0、3 migration dry-run、prospective owner `postgres`承認が過去に報告されたが、linked applyは実行されていない。
- 直近のCodespace link identityのsecret-safe SHA比較は`LINK_TARGET_MATCH=false`で停止した。Project refを表示しない比較経路自体に不確実性があり、target一致は現在未確認。remote applyへ進んではならない。
- Codespace environment値が内部tool outputへ露出し得る誤ったmultiline remote invocationが一度発生した。Codespaceを停止・再起動してsession tokenを更新したが、secret値はhandoffへ記録しない。今後はremoteで`set`、`env`、`printenv`、multiline `bash -lc`を実行しない。
- Codespaceの現在のRunning / Shutdown状態は、このhandoffでは確認していない。

## 6. Completed Work

主要な完了済み成果：

- PHASE 0〜5のdocumentation / audit baselineと、条件付きPHASE 6開始。
- Expo / React Native / TypeScript shell。
- Today、Group、Editor、Readerのresilient local mock states。
- Page-local fixed-pen Doodle、shared Undo / Redo history、bundled Sticker placement、Page lock local contracts。
- Photo cutoutのApple Vision source scaffold / measurement harness。ただしnative device / human quality Gateは未完了。
- Video measurement、quarantine、two-object job、production handoff local contracts。ただしVideoはOFF。
- Invite claim、Private visibility、Solo authorization、Invite creation authorizationのdependency-free local contracts。
- `DEC-035`〜`DEC-040`のSupabase / Group Membership / RLS / recovery / migration boundary。
- Commit `4d4d494655222fd992199a1e0bcbdb9b8741647b`：Group Membership helper static implementation。
- `DEC-042` isolated local checkpoint：prospective owner承認、local apply、actual owner一致、focused helper pgTAP 27/27 PASS。
- Commit `705fc5f2bbafe2cedf0813c68853d5dccdba05c5`：minimum Group identity read RLS static implementation。
- Commit `ef48983f9964df0c07b8ace6a5c556505dfe0afa`：helper pgTAP ACL assertionとrepository guardの修正。
- `DEC-043` isolated local checkpoint：local apply、actual owner一致、focused RLS pgTAP 31/31、corrected helper pgTAP 27/27 PASS。
- Commit `ee9e3aac8878f24e69bd49e8b248d2318b0f84e5`：`DEC-043` local checkpoint文書同期。
- Commit `550fcc1946a2d2c898df5ae8fffd8c24b9194eb8`：`DEC-045` Codex app implementation path承認。
- `DEC-044` Decision本文、Data / Security / Acceptance / Index / Project State同期、migration、focused pgTAP、repository guardのlocal static作成。まだcommitもDatabase実行もされていない。

## 7. Decisions and Rationale

- `DEC-021` — **CONFIRMED**：現行`C:\7bam`を旧Mewri / 旧7bamから隔離する。旧code、schema、package、prompt、skill、archive、legacy handoffを現行実装入力にしない。
- `DEC-029` — **CONFIRMED**：指揮官が小さな指示を作り、Product OwnerがApproved Local Implementation Executorへ投入し、別passで薄く独立再監査する。
- `DEC-032`〜`DEC-034` — **CONFIRMED / LOCAL CONTRACT**：Private、Solo、Invite authorizationはfail-closed。ただしlocal contractはactual RLSの代替証拠ではない。
- `DEC-035`〜`DEC-040` — **CONFIRMED / SEPARATELY GATED**：Git-managed migration、Private read RLS、Server transaction、domain User / current Membership、exact-one evidence、cloud fallback、relation foundation、file / preview / apply / test分離。
- `DEC-041` — **CONFIRMED**：Group-scoped Photo選択は`SCR-EDT-001` Editor内Asset tray。独立Asset Library画面 / route / IDを作らない。
- `DEC-042` — **CONFIRMED / LOCAL HELPER CHECKPOINT COMPLETE**：non-exposed `SECURITY DEFINER` helper、empty `search_path`、完全修飾、最小ACL、owner Gateを確定。broader / remote RLSは未完了。
- `DEC-043` — **CONFIRMED / LOCAL-ONLY MINIMUM GROUP IDENTITY READ RLS COMPLETE**：id-only `public.groups`、authenticated SELECT、helper EXECUTEだけをlocal検証。actual RLS全体とremoteは未完了。
- `DEC-044` — **CONFIRMED IN CURRENT UNCOMMITTED DOCS / LOCAL EXECUTION GATED**：Group Postの最初のphysical sliceを三column `public.posts`とSELECT-only RLSに限定する。完全Post / Solo / write modelを確定しない。
- `DEC-045` — **CONFIRMED / COMMITTED**：Codex CLIとCodex appを同等のApproved Local Implementation Executorとして許可。ただしcommit / push / remote / productionは別承認。
- このhandoff作成では新しいProduct Decisionを承認・追加していないため、Decision logへの新規Decision追記は行わない。

## 8. Rejected or Superseded Approaches

- `DEC-025`の運用は`DEC-029` / `DEC-045`へ更新済み。Codex app利用を理由に可視性、small task、independent review、外部操作別承認を省略しない。
- Local contract、static SQL、dry-run、empty historyをactual RLS、M2合格、remote apply成功の証拠にしない。
- `LINK_TARGET_MATCH=false`後に同一前提でremote applyへ進まない。targetを推測しない。
- migration applyとpgTAP、post-apply owner確認、docs closeoutを一つの包括承認へまとめない。
- Database failure後に`repair`、`pull`、`reset`、drop、cleanup、rebuildを自動実行しない。
- production constraintを弱めるcorruption fixtureを作らない。
- `public.posts`へauthor、content、Asset、Theme、status、timestamp、Solo、write semanticsを先回りで追加しない。
- Windows/Codespace診断でenvironment全列挙やSecret表示をしない。
- `MODULE_TYPELESS_PACKAGE_JSON` warningだけを理由に`package.json`へ`type: module`を追加しない。

## 9. Files and Components Changed

このhandoff開始前から存在する、未commitの`DEC-044`作業：

- `docs/00-governance/decisions-and-changes.md` — `DEC-044`正本行とchange history。
- `docs/INDEX.md` — current important decisionとversion同期。
- `docs/project/PROJECT_STATE.md` — current phase / objectiveへ`DEC-044`追加。
- `docs/03-architecture/data-model.md` — Group Post三column physical boundary。
- `docs/03-architecture/access-privacy-security.md` — SELECT-only RLS / ACL boundary。
- `docs/04-verification/acceptance-accessibility-traceability.md` — TST-004 / TST-061追跡。
- `tests/repository.test.mjs` — `DEC-044` static guard。
- `supabase/migrations/20260907000000_create_group_post_foundation_rls.sql` — 新規migration。
- `supabase/tests/group_post_foundation_rls.test.sql` — 新規focused `plan(33)` pgTAP。

このhandoff作成が追加・更新するもの：

- `docs/handoffs/2026-09-08-0139-project-handoff.md` — 本handoff。
- `docs/project/PROJECT_STATE.md` — Last UpdatedとLatest Handoffの参照のみを追加同期。既存`DEC-044`内容は保持。

実装、SQL artifact、test、Decision本文、package、config、untracked protected contentはhandoff作成で変更しない。

## 10. Git and Working Tree State

Handoff作成前のverified state：

- Branch: `main`
- HEAD: `550fcc1946a2d2c898df5ae8fffd8c24b9194eb8`
- Remote / upstream: none
- Worktree: `C:/7bam` 1件
- Stash: empty
- Staged: 0
- Tracked unstaged: 7 files
- Untracked before handoff: 8 collapsed entries / 24 files

Handoff作成後の期待状態：

- staged / commit / pushは0。
- tracked unstaged 7 filesは保持され、`docs/project/PROJECT_STATE.md`にはhandoff pointer更新が加わる。
- 新しいhandoffがuntrackedとして1件増え、合計25 filesになる。
- 既存のuntracked 8 entriesは削除・移動・stageしない。

## 11. Commands and Tests Executed

このhandoffでfreshに実行：

- `git branch --show-current`、`git rev-parse HEAD`、status、staged / unstaged、remote / upstream、stash、worktree、recent log。
- root `AGENTS.md`、`docs/INDEX.md`、routing files、`PROJECT_STATE.md`、最新tracked handoff、handoff template / generator、関連Decision / Risk / Recovery / Acceptance / Delivery文書のread-only確認。
- `git diff --check` — PASS。
- `git diff --cached --check` — PASS。
- `node --test tests/repository.test.mjs tests/private-visibility.test.mjs` — sandbox内は`spawn EPERM`で開始不能。sandbox外の同一read-only commandはexit 0、48/48 PASS。
- `.\node_modules\.bin\eslint.cmd tests\repository.test.mjs` — exit 0、PASS。
- `DEC-044` migration / pgTAPのSHA-256確認。
- pgTAPは`plan(33)`であることをstatic確認。

このhandoffで未実行：

- full `npm.cmd test`
- `npm.cmd run typecheck`
- full `npm.cmd run lint`
- build / native compile / device test
- Supabase CLI / Database / Docker / Codespace / network
- migration apply / pgTAP Database execution
- linked / remote / Production / formal staging

過去のpass結果は正本文書またはcommit evidenceとして参照し、このhandoffで再実行したとは扱わない。

## 12. Known Failures and Blockers

- `DEC-044` local Database apply / pgTAPはProduct Ownerの明示承認待ち。
- `DEC-044` docs / static implementationは未commit。既存User変更とhandoff変更を誤って一括stageしないこと。
- Actual RLS全体は`NOT READY`、M2未合格。
- `DEC-043` linked target identityは直近比較で不一致。remote historyやvaluable-data evidenceもhandoff時点ではfreshでないため、linked applyはNO-GO。
- Backup / rebuild / restoreはpolicy候補があっても実行未承認。
- Codespaceの現在状態、Supabase CLI profile / link metadata、remote target stateは未確認。
- Current machineのelevated Windows sandboxは過去にstructured failure。`unelevated`運用はoperator報告であり、このhandoffでは設定を再確認していない。
- Native Swift / Apple Vision / AVFoundation / TestFlight evidenceが不足。
- Photo cutoutの人間によるquality / accessibility判断が未完了。
- `RSK-016`のGroup lifecycle後処理が未決定。

## 13. Open Questions

- `DEC-044`はdocs-only commitとstatic implementation commitをどの順序・subjectで閉じるか。
- local Database Gateで使う隔離target、既存migration history、prospective owner、exact apply / test command、stop条件は何か。
- `DEC-044` local pgTAP 33件が実Databaseで全件passするか。
- apply後の`public.posts` actual owner、policy、ACLが承認境界と一致するか。
- `DEC-043` remote trackをいつ再開し、link identity mismatchをどのread-only経路で解消するか。
- `7bam-dev`のempty / recovery evidenceがremote apply直前にも有効か。
- M2を合格にするため残るactual integration sliceの正確な順序。
- Auth / OTP / Invite issuance / Server transaction / Storageをどの小taskから接続するか。
- Photo cutout実機Gateとvisual designer reviewをいつ実施するか。
- `RSK-016`、Solo詳細、Public / Video activationをいつDecision化するか。
- 既存untrackedのSkill、design、artifact、data、routing docsの所有者と将来のtracking方針。

## 14. Assumptions and Unverified Information

- Chat内のCodespace / Supabase / local Database結果は、正本文書へ記録済みのもの以外はoperator reportであり、このhandoffでは再接続していない。
- Normal ChatGPTは`C:\7bam`を直接読めない可能性が高い。その場合、本handoffを添付し、必要なGit / file evidenceをProduct OwnerまたはCodex appへread-only取得させる。
- 過去のbrowser session、CLI credential、Codespace token、Supabase profile、external-operation approvalがNormal ChatGPTへ継承されるとは仮定しない。
- `DEC-044` static artifactsはfresh Node guardをpassしたが、Database behaviorは未検証。
- Untracked directoryの中身は、関連する新規migration / pgTAPを除き、このhandoffでは読んでいない。
- `docs/project/PROJECT_PROGRESS_PLAIN_LANGUAGE.md`はderived snapshotであり、最新の正本`PROJECT_STATE.md`より古い可能性がある。

## 15. Risks and Watchouts

- Secret、Project ref、Database password、connection string、access token、SSH key、host / IPをChat、handoff、Repository、tool outputへ出さない。
- Remote shellでは`set`、`env`、`printenv`、multiline `bash -lc`を使わない。単純な1行commandを一つずつ実行し、出力を必要最小限に正規化する。
- Handoff作成時点の未commit `DEC-044`変更はUser作業である。別目的のrefactorやline-ending正規化を混ぜない。
- `core.autocrlf`由来のLF→CRLF warningはerrorではないが、永続Git設定を変更しない。
- Local / linked / Productionを同じ証拠で扱わない。target、history、owner、apply、post-apply、test、closeoutを分離する。
- `SECURITY DEFINER` helperはempty `search_path`、schema qualification、最小ACLを維持する。
- `authenticated`へprivate schema / relationの直接権限を付与しない。
- Public / Video / destructive Group lifecycleを、M2進行を理由に有効化しない。
- protected / ownership不明のuntracked filesを読取・変更・削除・stageしない。
- Normal ChatGPTがlocal事実を確認できない場合、推測で`PASS`や`clean`と報告しない。

## 16. Next Recommended Actions

### A. Immediate: close the DEC-044 local static checkpoint

1. `AGENTS.md`、`docs/INDEX.md`、本handoffを読み、branch / HEAD / statusを再確認する。
2. 未commit 9ファイルの範囲が上記section 9と一致することを確認する。増減があれば停止して差分所有者を確認する。
3. `DEC-044`のDecision、Data、Security、Acceptance、Index、Project Stateと、migration / pgTAP / repository guardの整合を薄く再監査する。
4. fresh static evidenceとして、最低限repository + Private visibility test、targeted repository lint、diff checks、artifact SHAを再確認する。full suite等はriskに応じて追加する。
5. Commitする場合はProduct Ownerの明示承認を得る。docs 6件とimplementation 3件を別commitにする案を第一候補とし、既存untrackedをstageしない。commit subjectは承認時に確定する。

### B. DEC-044 local Database execution Gate

1. disposable local-only targetを一意に指定する。linked / remoteでないことを証明する。
2. migration directory、history、既存`DEC-040`〜`DEC-043`状態、artifact SHA、Postgres healthをread-only確認する。
3. `current_user` / `session_user`と既存private relation / helper / `public.groups` ownerを確認する。
4. exact prospective owner evidenceに対するProduct Owner承認を得る。
5. exact migration apply command、対象version `20260907000000`、許可object、禁止操作、timeout、no-retry条件を提示し、別承認を得る。
6. apply後、version recorded、`public.posts` exactly one、actual owner一致、policy / ACL境界をread-only確認する。
7. pgTAP file SHA、plan(33)、既存image / temporary container条件を確認し、別承認で1回実行する。
8. 33/33 PASS、rollback、一時container 0を確認する。failure時は自動修正・retry・cleanupせず停止する。
9. local checkpointを指定正本文書へdocs-only同期し、別承認でcommitする。

### C. Resume DEC-043 linked track only after DEC-044 is isolated

1. Codespace / workspaceを一意確認する。環境変数を列挙しない。
2. Supabase profileとlink targetをProject ref非表示の安全な公式経路で再確認する。独自SHA比較が曖昧ならProduct Ownerの可視terminalまたはMCPの一意project identityを使い、結果だけ記録する。
3. Remote history、valuable data 0、Backup / rebuild前提、owner、3 migration SHA、dry-runをfreshに再確認する。
4. 一項目でも不一致・未知ならNO-GO。過去のapprovalを再利用せず、exact apply Gateを新たに提示する。
5. `DEC-044` migrationをremote計画へ自動追加しない。remote scope変更は別Decision / approvalが必要。

### D. Medium-term product plan

1. M2：Group/Post read sliceの後、Auth OTP、Invite lifecycle、Server-side atomic write、remaining RLS negative integrationを小resource単位で進める。
2. M3 / M4：Photo投稿とEditorをactual dataへ接続する前に、privacy / retention / visual / accessibility Gateを通す。
3. M4-DS-04 / 05：Apple実機でcutout品質・速度・memory・accessibilityを人間評価し、通過しなければβへ入れない。
4. M5：Videoは既存local safety contractだけを保持し、provider / native / privacy / cost / runtime evidence完了までOFF。
5. M8：TestFlight前にsecurity、recovery、restore rehearsal、accessibility、small/standard iPhone visual QAを完了する。
6. Public activation、Production、formal staging、real user dataは、それぞれ明示Decisionと人間Review後にのみ進める。

## 17. Do Not Do

- `DEC-044` local migration apply / pgTAPを明示承認なしに実行しない。
- `DEC-043`または`DEC-044`をlinked / remote / Productionへapplyしない。
- `LINK_TARGET_MATCH=false`を無視してremote操作しない。
- `supabase db push`、`migration repair`、`db reset`、seed、drop、rebuild、cleanup、Backup restoreを包括的に許可されたと解釈しない。
- Database failure時に追加grant、private schema USAGE、policy、owner変更を推測で加えない。
- `public.posts`の三column / SELECT-only境界を広げない。
- 新しいRequirement、Test ID、formal Work package、handoffを機械的に増やさない。
- Existing untracked / protected / design / skill / benchmark filesを変更・stage・commitしない。
- Stage、commit、push、merge、PR、deployをhandoffやreviewの当然の一部として実行しない。
- Public、Video、Member removal、Group deletionを有効化しない。
- 旧Mewri / 旧7bam、archive、reference、legacy handoffを現行仕様の補完に使わない。
- Secretを取得・表示・保存しない。

## 18. New Chat Startup Instructions

```text
あなたはC:\7bamプロジェクトを引き継ぐ通常ChatGPT側の新しい指揮官です。

最初に、このhandoffファイルを添付してもらうか、その全文を読んでください：
C:\7bam\docs\handoffs\2026-09-08-0139-project-handoff.md

Local Repositoryへアクセスできる場合は、次の順序で確認してください。
1. C:\7bam\AGENTS.mdと作業対象付近のAGENTS.mdを読む
2. C:\7bam\docs\INDEX.mdを読む
3. C:\7bam\docs\project\PROJECT_STATE.mdを読む
4. C:\7bam\docs\project\DECISIONS.mdとOPERATING_RULES.mdのrouting先を読む
5. 本handoffを読む
6. branch、HEAD、staged、unstaged、untracked、remote / upstream、stash、worktree、recent commitsを確認する
7. handoffと実Repository、変更hunk、test evidenceの矛盾を確認する

Local Repositoryへ直接アクセスできない場合は、アクセスできるふりをしないでください。Product Ownerに本handoffを添付してもらい、必要なread-only Git / file確認はCodex appまたは可視Local terminalで実行する小さな指示として提示してください。

現在のexpected Git baselineはmain / HEAD 550fcc1946a2d2c898df5ae8fffd8c24b9194eb8です。DEC-044のdocs 6件、tests/repository.test.mjs、新規migration、新規plan(33) pgTAPが未commitです。これらは既存User作業として保持し、勝手に破棄・stage・commitしないでください。

現行C:\7bamと旧Mewri / 旧7bamを分離してください。旧code、schema、package、prompt、skill、archive、reference、legacy handoffを現行実装へ流入させないでください。

Secret、Project ref、Database password、connection string、token、SSH key、host / IPをChatへ表示しないでください。remote shellでset、env、printenv、multiline bash -lcを使わないでください。

確認後、Mission、Current phase、Completed、In progress、Blocked、Git state、Unverified、Approval gates、Next one small taskを簡潔に報告してください。

最優先はDEC-044の未commit static artifactを薄く独立再監査し、Product Ownerの別承認単位を整理することです。Database apply、pgTAP Database実行、commit、linked / remote操作はそれぞれ別の明示承認が必要です。M2未合格、actual RLS全体NOT READY、Video / Public OFFを維持してください。

重大な矛盾がなければ、まずread-only再監査を行い、その結果と次に必要な承認文を提示してください。承認なしにDatabase、external write、commitへ進まないでください。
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
