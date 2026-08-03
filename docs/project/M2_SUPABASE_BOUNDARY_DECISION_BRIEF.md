# M2 Supabase Boundary Decision Brief

**Status:** APPROVED INPUT / RECORDED AS DEC-035 / NOT SOURCE OF TRUTH
**Date:** 2026-08-04
**Audience:** Product Owner
**Purpose:** Supabase接続前に必要な4つのProduct判断を、実装とは分離して選択できるようにする

## 承認記録

- **Product Owner approval date:** 2026-08-04
- **Product Owner approval text:** `4件すべて推奨案を承認する`
- 正本は`DEC-035`であり、このbrief自体は正本ではない。
- 下記4判断の推奨内容は承認入力として保持し、後から書き換えない。

## このbriefの位置づけ

- このbriefは承認前に作成され、現在はDEC-035の承認入力として保持する提案資料である。
- schema、migration、RLS、Server function、dependency、Supabase／Resend接続を実装・承認しない。
- Product Ownerの回答は別作業でDEC-035へ記録され、このbrief自体はDecisionの正本にならない。
- M2はunpassed、actual RLSは`NOT READY`のままである。
- ここにある「推奨案」はProduct Ownerが4件すべて承認した入力であり、実装や外部操作の承認を意味しない。

## 判断1: Solo Completion boundary / TST-034

### 1. 現在の問題

Solo ownerだけが使えるPrivateな制作領域のaccess境界はlocal contractとして存在するが、「どの条件で完成扱いにするか」は未決である。Group用の全Member承認ruleをそのままSoloへ当てはめると、存在しないGroup Memberの承認を要求する矛盾が生じる。

### 2. 正本で確定済みの範囲

- SoloWorkspaceは、正確に`active`なWorkspaceのowner本人だけが操作できる。
- Group用Completionは、対象revisionとeligible Member snapshotを固定し、全員の明示承認後にCompleted／lockedとなる。
- TST-034は「Solo ownerはGroup Member Approvalなしで、承認済みSolo Completion ruleに従って完了できる」とだけ定め、具体的ruleは未決である。
- Solo全体はPROVISIONAL、PublicはOFFであり、CompletionとPublic化は別状態である。

### 3. 推奨案

最小の**Private Solo Completion**として、次の境界だけを今回の判断候補にする。

- 正確に`active`なSoloWorkspaceのowner本人だけが完了できる。
- ownerによる明示的な完了操作を必要とし、自動完了しない。
- Group Member Approvalは要求しない。
- 完了対象revisionを固定し、同じCompleted revisionを後から書き換えない。
- Public化、Public Snapshot、Group移行、Asset共有を含めない。
- PublicはOFFのままとする。
- Group Completion ruleを、根拠なく自動流用しない。

ページ数、必須内容、Primary Theme、空ページの可否、編集中lock、完成後の再編集方法は、**後続のCompletion詳細判断**へ分離する。今回の推奨案は、それらを確定しない。

### 4. 代替案

**Solo Completionをβでは提供せず、TST-034を保留する。**

Soloで編集と保存はできるが、Completed状態へは進めない。Group Completionの実運用を確認してからSolo ruleを決める。

### 5. 推奨案の利点

- Soloで一人制作を最後まで試せる。
- 他人の承認待ちが発生しない。
- 完成した内容が後から静かに書き換わる事故を防ぎやすい。
- Publicを有効にせずPrivateなβ検証に限定できる。

### 6. Risk／欠点

- 完成後の誤りをどう直すかは別判断が必要になる。
- 空の作品や編集中Pageを完成できるかが未決のままだと、実装へ進めない。
- revision固定と編集lockの関係を後続設計で誤ると、保存中の内容を取りこぼすRiskがある。
- 代替案は安全で作業量も少ないが、Soloの完成体験をβで検証できない。

### 7. 今回確定しない範囲

- 最小／最大ページ数、必須内容、Primary Themeの要否、空ページの可否。
- activeなPage lockや未保存編集がある場合の完了可否。
- 完成後の再編集、複製、訂正版、uncomplete、soft delete。
- Public化、Public Snapshot、Group移行、Asset共有。
- UI文言、物理state名、table／field、SQL、transaction、RLS policy、Server function。

### 8. Product Ownerが承認した場合に次に可能になる作業

別作業で、承認された最小境界を正本へ記録できる。その後、後続のCompletion詳細判断を小さく分離し、TST-034のlocal state／authorization contract候補を監査できる。承認だけでcodeやDB作業は始まらない。

### 9. 根拠となるRequirement／Test／Decision ID

- `DEC-004`、`DEC-010`、`DEC-011`、`DEC-013`、`DEC-033`
- `PER-010`〜`PER-013`、`PER-019`
- `TST-033`、`TST-034`、`TST-035`

### 10. C:\7bam内のfile:line根拠

- `C:\7bam\docs\00-governance\decisions-and-changes.md:20`
- `C:\7bam\docs\00-governance\decisions-and-changes.md:26-29`
- `C:\7bam\docs\00-governance\decisions-and-changes.md:49`
- `C:\7bam\docs\01-experience\flows-and-states.md:175-192`
- `C:\7bam\docs\01-experience\flows-and-states.md:207-223`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:67-76`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:100-107`
- `C:\7bam\docs\04-verification\acceptance-accessibility-traceability.md:163-165`
- `C:\7bam\docs\project\PROJECT_STATE.md:145`

## 判断2: Invite record / recipient / token lifecycle

### 1. 現在の問題

「active MemberがInvite作成を要求できるか」はDEC-034のlocal authorizationで確定している。一方、誰宛てのInviteをどのようなrecordとして保存し、tokenをいつ無効にするかは未決である。authorization contractをInvite発行処理へそのまま広げることはできない。

### 2. 正本で確定済みの範囲

- Group Adminを作らず、target Groupのactive Member全員がInvite作成を要求できる。
- Inviteはone-time、期限付き、取消可能で、raw tokenではなくhashを保存する。
- claimでは認証済みidentityを照合し、Membershipを重複作成しない。
- token、session、Email、Private情報をlog／analyticsへ残さない。
- DEC-034はGroup／Membership authorizationだけで、Invite record、recipient、token policy、Email、Membership作成を確定しない。

### 3. 推奨案

物理Invite recordに必要な**意味上の最小境界**として、次を今回の判断候補にする。

- Inviteを一つのGroupへ結び付ける。
- 発行時点で、inviterがそのGroupのactive Memberだったことを権威あるMembership evidenceと結び付ける。
- recipientは一つのEmail identityへ固定し、同じEmailで認証された本人だけがclaimできるようにする。
- raw tokenは保存せず、照合用hashだけを保存する。
- claimは一回限りとする。
- expiryを必須にする。
- 未使用Inviteをrevocationできるようにする。
- 未使用／claimedまたはused／revoked／expiredを区別できる意味を持たせる。
- 作成requestの再送で複数の有効Inviteを誤作成しないよう、creation idempotencyを要求する。
- Auditには、Invite identity、Group relation、権威あるinviter evidence、作成／取消／claimのactorと時刻、結果だけを必要最小限残す。
- raw Email、raw token、Secretをlog／analytics／通常Audit payloadへ残さない。

「Emailへ固定する」は、転送されたlinkを別人が使うRiskを下げるProduct判断である。Emailの正規化方法、token format／entropy、具体的な有効時間、hash algorithm、rate-limit値、物理field名は**後続技術選定**とし、今回決めない。

### 4. 代替案

**recipientを固定しないone-time Invite linkにする。**

linkを受け取った最初の認証済みUserがclaimできる。入力項目は少なくなるが、転送・誤送信されたlinkを意図しない人が使うRiskが高くなる。

### 5. 推奨案の利点

- 誤転送やlink流出だけで別人がGroupへ入るRiskを下げられる。
- 誰を招待したかを、raw tokenを保存せずに照合できる。
- one-time、expiry、revocation、idempotencyを別々に検証できる。
- Invite作成authorizationとclaim transactionの責任を分離できる。

### 6. Risk／欠点

- Email表記揺れや変更への扱いを後続で決める必要がある。
- Emailは推測されやすいため、単純なhashだけで保護できるとは限らない。
- Auditを増やし過ぎるとrecipientやGroup relationのPrivacy Riskが増える。
- 代替案は実装が単純だが、linkを得た別人によるclaimを防ぎにくい。

### 7. 今回確定しない範囲

- token format／entropy、具体的なexpiry時間、hash／keyed-hash方式。
- Email正規化、alias、大小文字、Email変更時の扱い。
- rate-limit値、timeout、Email本文、Resend設定。
- table／field／constraint名、SQL、index、RLS policy、Server function、transaction手順。
- 通常取消UI、管理者緊急取消UI、Audit retention、analytics event。

### 8. Product Ownerが承認した場合に次に可能になる作業

別作業で、Invite recordの意味、recipient binding、lifecycle、idempotency、Audit最小境界を正本へ記録できる。その後、技術選定を伴わないlogical data／state reviewとnegative test inventoryを作れる。token生成、Email送信、DB作成はまだ始まらない。

### 9. 根拠となるRequirement／Test／Decision ID

- `DEC-008`、`DEC-016`、`DEC-017`、`DEC-034`
- `AUT-001`〜`AUT-004`、`PER-002`、`SEC-001`、`PRV-003`
- `DAT-005`
- `TST-001`〜`TST-003`、`TST-038`、`TST-058`

### 10. C:\7bam内のfile:line根拠

- `C:\7bam\docs\00-governance\decisions-and-changes.md:24`
- `C:\7bam\docs\00-governance\decisions-and-changes.md:32-33`
- `C:\7bam\docs\00-governance\decisions-and-changes.md:50`
- `C:\7bam\docs\03-architecture\data-model.md:105-132`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:25-29`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:90-98`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:134`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:176-178`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:125-134`
- `C:\7bam\docs\04-verification\acceptance-accessibility-traceability.md:44-54`

## 判断3: RLSとServer functionの責任分担

### 1. 現在の問題

Private dataを守るには、Mobile UIでbuttonを隠すだけでは足りない。単純なrow readと、Invite claimのように複数rowを一度に安全に変える処理を、どこで拒否・実行するかを分ける必要がある。

### 2. 正本で確定済みの範囲

- BackendはSupabase、AuthorizationはPostgreSQL RLSとcritical Server functionを使う。
- service role keyをMobileへ置かない。
- Client入力、Client role、Clientの完了表示を信用しない。
- RLSはDBとStorageでdefault denyとし、feature flagを権限の代替にしない。
- Critical transitionはServer transactionで実行する。
- unauthorizedとnonexistentは、Private resourceの情報を漏らさない同じ結果へ写像する境界がある。

### 3. 推奨案

**RLSと認証済みServer functionを役割分担する。**

- Mobile clientへservice roleを置かない。
- 単純な対象row readではRLSを必須防御にする。
- Group／Membership／resource relationをDB側で検証し、Clientから渡されたroleやGroup IDだけを信用しない。
- Invite発行、claim、Membership作成など複数rowの原子的変更は、認証済みServer function／DB transactionへ分離する。
- UIやfeature flagを権限の代替にしない。
- unauthorizedとnonexistentを不要に区別せず、Group名や存在情報を漏らさない。
- RLSとServer functionの両方にnegative integration testを要求する。

物理SQL、policy名、function名、`security definer`設定は今回作成・確定しない。

### 4. 代替案

**RLSだけですべてのread／write／複数row変更を扱う。**

仕組みを一か所に集められるように見えるが、Invite claim、Membership作成、idempotency、Auditのような一連の変更がpolicyとClient操作へ分散しやすい。

### 5. 推奨案の利点

- readの取りこぼしをRLSで常時防ぎながら、複雑な変更をtransactionへ閉じ込められる。
- authorizationとstate transitionを別々にtestしやすい。
- Mobileに強いSecretを持たせずに済む。
- 途中まで成功したInvite／Membershipが残るRiskを下げられる。

### 6. Risk／欠点

- RLSとServer functionの二層を両方設計・testする作業が必要になる。
- 同じpermission条件を二重実装すると、将来ずれるRiskがあるため責任境界を明記する必要がある。
- Server functionの権限設定を誤るとRLSを回避する重大Riskになる。
- 代替案は部品数が少なく見えるが、複雑なmutationの原子性、failure、Audit、testが分かりにくくなる。

### 7. 今回確定しない範囲

- SQL、table／column、policy名、function名。
- `security invoker`／`security definer`、search path、grant、JWT claimの具体設定。
- HTTP status、RPC payload、内部error、transaction isolation。
- Storage policy、index、query plan、performance tuning。
- actual Supabase Project、dependency、client初期化。

### 8. Product Ownerが承認した場合に次に可能になる作業

別作業で責任分担を正本へ記録し、read／mutationごとのRLS・Server responsibility matrixとnegative integration test一覧を作れる。SQLやfunctionは、そのmatrixとschema判断、人間承認が揃うまで作らない。

### 9. 根拠となるRequirement／Test／Decision ID

- `DEC-032`〜`DEC-034`
- `ARC-001`〜`ARC-004`、`ARC-007`、`ARC-012`
- `PER-002`、`PER-019`、`PER-031`
- `SEC-002`、`SEC-004`、`SEC-008`、`SEC-014`
- `TST-001`〜`TST-004`、`TST-033`、`TST-058`

### 10. C:\7bam内のfile:line根拠

- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:20-23`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:41-52`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:58-79`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:89-103`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:37-59`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:90-107`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:132-148`
- `C:\7bam\docs\03-architecture\access-privacy-security.md:231-235`
- `C:\7bam\docs\04-verification\acceptance-accessibility-traceability.md:44-54`
- `C:\7bam\docs\project\PROJECT_STATE.md:95`

## 判断4: Migration / rollback / environment boundary

### 1. 現在の問題

schemaやRLSを安全に変更する仕組みも、local／staging／productionを分離する環境もまだない。最初から外部ProjectやProductionへ接続すると、未検証migration、Secret共有、実User data混入、復旧不能を招く。

### 2. 正本で確定済みの範囲

- local／staging／productionを論理・物理的に分離する。
- schema変更はGit管理されたmigrationで順序管理し、Productionだけを手作業で変更しない。
- 初回releaseで破壊的drop／renameを行わない。
- migrationは安全なTest dataで検証し、RLS変更をschema変更と同じRiskで扱う。
- migration適用は人間承認で、rollbackまたはforward-fix手順を必要とする。
- staging restore test、Backup確認、RLS negative testはβ開始前のGateである。

### 3. 推奨案

次の順番を境界として採用する。

- schemaとRLS policyはGit管理されたmigrationだけで変更する。
- 最初のpackageはlocal scaffoldとtest harnessまでに限定する。
- 最初からProductionへ接続しない。
- synthetic Test dataでlocal／isolated staging検証を行う。
- migration適用は毎回人間承認を必要とする。
- destructive drop／renameを初回releaseへ入れない。
- 安全に戻せる場合はrollbackし、data lossの恐れがある場合はforward-fixする。
- staging適用前に、検証項目と復旧手順を記録する。
- Production接続、Backup、費用、Secret、deployは別Gateとする。

### 4. 代替案

**local scaffoldを作らず、先に外部staging Projectへ接続して画面上でschemaを試す。**

β開始は早く見えるが、変更履歴、再現性、rollback、Secret分離が後追いになりやすい。

### 5. 推奨案の利点

- 同じmigrationをlocal、isolated staging、将来のproductionで順番どおり再現できる。
- 実User dataを使わずに失敗と復旧を練習できる。
- Production事故と費用発生を後段Gateへ隔離できる。
- schemaとRLSの変更理由、test、rollback証拠をGitで追える。

### 6. Risk／欠点

- scaffold、fixture、negative test、復旧手順を先に作るため、最初の接続までの作業量は増える。
- rollback不能なdata変更ではforward-fix設計が必要になる。
- stagingとproductionを分離すると、Project／Backup／運用費用が増える可能性がある。
- 代替案は接続開始が早いが、再現不能な手作業と復旧不能のRiskが高い。

### 7. 今回確定しない範囲

- Supabase account／organization／Project、Region、plan、billing。
- migration tool／CLI version、directory、file名、具体的schema／SQL。
- staging／production URL、key、Secret、Backup provider、retention設定。
- Test dataの具体的内容、deploy、migration適用日時、operator。
- production rollback実行、restore、data copy。

### 8. Product Ownerが承認した場合に次に可能になる作業

別作業で、環境分離とmigration／rollback原則を正本へ記録できる。その後、外部接続なしのlocal scaffold／test harness packageを具体化するpreflightが可能になる。承認だけではProject作成、migration適用、Backup設定、deployは実行されない。

### 9. 根拠となるRequirement／Test／Decision ID

- `DEC-018`
- `ARC-006`、`ARC-008`、`ARC-010`、`ARC-013`
- `OPS-BKP-002`〜`OPS-BKP-012`
- `OPS-MIG-001`〜`OPS-MIG-010`
- `TST-032`、`TST-059`〜`TST-061`

### 10. C:\7bam内のfile:line根拠

- `C:\7bam\docs\00-governance\decisions-and-changes.md:34`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:41-53`
- `C:\7bam\docs\03-architecture\technical-decisions-and-boundaries.md:109-123`
- `C:\7bam\docs\05-operations\recovery-migrations-rollbacks.md:67-90`
- `C:\7bam\docs\05-operations\recovery-migrations-rollbacks.md:92-105`
- `C:\7bam\docs\05-operations\recovery-migrations-rollbacks.md:107-120`
- `C:\7bam\docs\04-verification\acceptance-accessibility-traceability.md:152-155`
- `C:\7bam\docs\06-delivery\milestones-and-work-packages.md:105-111`

## 4判断の比較

| 判断 | 推奨案 | 主な利点 | 主なRisk／負担 | 承認後に最初に可能になること |
|---|---|---|---|---|
| 1. Solo Completion | owner明示操作＋revision固定のPrivate Completion | Solo体験をPublicなしで完了まで検証できる | 詳細Completion条件と再編集方法が別途必要 | 正本記録と後続詳細判断 |
| 2. Invite lifecycle | Email recipient固定＋one-time／expiry／revocation／hash／idempotency | 誤転送・再利用・重複作成を抑えやすい | Email照合とPrivacyの技術選定が必要 | logical record／state review |
| 3. RLS／Server | readはRLS、複数row mutationは認証済みtransaction | 防御と原子性を両立し、negative testしやすい | 二層の責任を同期する必要がある | responsibility／test matrix |
| 4. Migration／環境 | local scaffold→isolated staging→別Gateのproduction | 再現性、復旧性、Secret分離が高い | 接続前の準備作業が増える | local scaffold preflight |

## 外部承認が引き続き必要な項目

- dependency追加。
- Supabase／Resendのaccount、organization、Project作成。
- plan、billing、費用、cost alert。
- Domain／DNS、SMTP設定。
- API URL、publishable key、service role key、SMTP Secretその他の設定値。
- network、upload、staging／production接続。
- migration適用、restore、Backup設定。
- deploy、TestFlight、Production変更。
- synthetic／同意済みTest dataの外部staging投入。

## 承認してもまだ実行されない操作

- schema、SQL、migration、RLS policy、Storage policyの作成・適用。
- Server／Edge Function、transaction、Invite発行、claimの実装。
- dependency install、Supabase client初期化、environment設定。
- Supabase／Resendへのlogin、Project／account作成、Secret作成。
- Email送信、token生成、DB／Storage書込み、network通信。
- Backup、restore、rollback、deploy、Production接続。
- Public／Videoの有効化。

## Gate維持

- M2: unpassed
- actual RLS: `NOT READY`
- M5: unpassed
- Video: OFF
- Public: OFF
- M4-DS-04: HOLD / unpassed
- M4-DS-05: not started
- Solo: PROVISIONAL
- TST-034: DEC-035 minimum boundary approved; detailed conditions and implementation incomplete

## 次の最小作業候補

Product Ownerの回答後、**回答内容だけを既存正本へ記録するdocs-only作業**を候補とする。新しい正式Work package IDは作らず、code、schema、SQL、migration、RLS、Server function、dependency、外部接続には進まない。判断1に修正がある場合は、先にその修正文だけを確認する。

この候補はDEC-035の正本記録によって完了する。現在の次候補は`PROJECT_STATE.md`を参照し、このbriefから実装や外部操作を開始しない。

## Product Owner回答template

次のいずれかを記入する。

~~~text
4件すべて推奨案を承認する

判断1だけ修正: ...
判断2だけ修正: ...
判断3だけ修正: ...
判断4だけ修正: ...
~~~

実際の回答は2026-08-04の`4件すべて推奨案を承認する`であり、正本はDEC-035である。この回答templateとbriefは承認経緯を保持する入力であり、正本ではない。
