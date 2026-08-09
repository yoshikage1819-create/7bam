# M2 Cloud development fallback decision brief

**Status:** APPROVED INPUT / RECORDED AS DEC-039 / NOT SOURCE OF TRUTH

**Authority:** 承認済み入力の説明資料であり、正本はDEC-039です

**Audience:** Product Owner

**Prepared:** 2026-08-09

**Official-source confirmation date:** 2026-08-09

このbriefは、local Docker-compatible runtimeでのDatabase検証が安定して行えない場合に、既存のSupabase cloud projectを限定的なdevelopment環境として使う例外について承認された入力を説明する資料です。正式Decisionは`DEC-039`であり、本briefは正本ではありません。正式Work package、Test ID、schema、SQL、migration、RLS、function、pgTAP、command、Secretを作成・確定しません。CLI login／link、Docker操作、Supabase Project変更、Database変更、外部書込みも承認しません。

## 2026-08-09の承認記録

Product Owner承認原文：`5件すべての推奨案を承認する。`

5件の推奨案は`DEC-039`として正本へ記録済みです。判断1〜5の推奨本文は、提案commit `0992d5f7cf8a4782b5b22436d0506c78ee3e5425`から変更していません。

actual RLSは`NOT READY`、M2はunpassedのままです。M5はunpassed、Video／PublicはOFF、M4-DS-04はHOLD／unpassed、M4-DS-05はnot started、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035の最小境界だけ承認済み、DEC-012は`PROVISIONAL / EXPERT REVIEW`、RSK-016とMember除外／Group削除feature OFFを維持します。

## なぜ判断が必要か

現行の正本は、外部接続なしのlocal環境をsynthetic dataで検証してから、人間承認済みのisolated stagingへ進む順序を要求しています。DEC-038はさらに、Docker-compatible runtimeが利用可能になるまでrelation-foundation実装を開始しないとしています。

一方、Product Ownerからは次の運用状況が報告されています。これらは今回のRepository監査で外部Projectへ接続して再確認した事実ではなく、判断背景として扱う非正本の運用入力です。

- Docker Desktopのinstallと利用規約承認は完了した。
- local Supabase Database起動はPCの空き容量／負荷上の問題により安定運用へ進めていない。
- 既存Supabase accountで、Free plan／Tokyoの`7bam-dev` projectを作成した。
- RepositoryはそのProjectへCLI login／linkしておらず、schema／migration／RLSも適用していない。

したがって、「cloudを使えるか」だけでなく、現行のlocal-first原則をどこまで例外化し、何を引き続き禁止するかをProduct Ownerが先に決める必要があります。

## 非技術者向けの短い説明

いまの計画は「自宅の練習用キッチンで安全確認してから、外部の試作キッチンへ持っていく」順番です。しかし自宅側の設備がPCに重く、試作が止まっています。

推奨案は、`7bam-dev`を本番とは完全に別の「壊しても友人のDataへ影響しない練習場所」として限定使用することです。ただし、毎回の変更前に内容を確認し、偽物のTest dataだけを使い、削除や危険な実験を行わず、localで未確認の項目を「合格」とは数えません。

## 現行正本との関係

- `docs/03-architecture/technical-decisions-and-boundaries.md:127`〜`140`はenvironment分離、Production dataのlocal copy禁止、local検証後のisolated staging、人間承認、Production別Gateを要求しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:153`〜`155`はadditive migration、synthetic local検証、environmentごとの承認、actual RLS `NOT READY`を要求しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:164`〜`166`はremote／linkedで実行不能なlocal-only guardと、Docker-compatible runtimeなしでrelation-foundation実装を開始しない境界を確定しています。
- `docs/05-operations/recovery-migrations-rollbacks.md:96`〜`116`はGit migration、Test data、row／constraint／permission検査、毎回の人間承認、rollbackまたはforward-fix手順を要求しています。
- `docs/05-operations/recovery-migrations-rollbacks.md:133`〜`146`はlocal negative test後だけisolated stagingへ進むことと、corruption fixtureをlocal disposable DBへ限定しています。
- `docs/04-verification/acceptance-accessibility-traceability.md:62`はlocal contract合格をactual RLS／Server function合格の代替にしないと定めています。
- `docs/04-verification/acceptance-accessibility-traceability.md:154`、`157`はsynthetic data、isolated staging、migration／restore／RLS検証を既存Test IDで追跡しています。
- `docs/project/PROJECT_STATE.md:92`〜`112`は現在の実装停止境界、actual RLS `NOT READY`、Docker-compatible runtimeなしで実装しない次行動を記録しています。

承認済みのlocal-first限定例外は`DEC-039`へ記録されています。CLI login／linkやmigration適用は引き続き別承認であり、本briefまたはDEC-039だけで許可された扱いにはしません。

## 推奨一覧

| 判断 | 推奨案 | 主な理由 |
|---|---|---|
| 1. Cloud環境の役割 | `7bam-dev`をdisposableなisolated development専用とする | Production／友人βDataと混ぜず、local停止中も限定作業を進められる |
| 2. local-first例外 | relation foundationのadditive構造検証だけcloud-first例外候補にする | 全体順序を反転せず、最小の進捗だけを安全に得る |
| 3. 接続・Secret境界 | login／link／Secret取得・保存を別承認に分割する | 今回の技術判断だけで外部操作や認証情報取扱いを自動許可しない |
| 4. 適用・Data安全境界 | migration単位のpreview、個別承認、synthetic data、破壊操作禁止 | 誤Project、Data損失、実User情報流入を防ぐ |
| 5. 検証負債と昇格Gate | cloud結果を補助証拠とし、local再現・corruption・restore負債を残す | cloudで一度動いたことをM2／Production合格へ誤認しない |

## 判断1：`7bam-dev`の役割

### 1. 判断すること

`7bam-dev`を何のための環境として扱い、staging／Production／友人β環境とどこまで分離するかを決めます。

### 2. 非技術者向け一文説明

このcloud projectを「本番の店」ではなく、偽物の材料だけを使う練習室に限定する判断です。

### 3. 推奨案

- `7bam-dev`をdisposableなisolated development専用環境とします。
- Production、将来の友人向けβ、正式stagingとして兼用しません。
- synthetic Test dataだけを使用し、実在する友人のEmail、写真、Video、作品、招待、利用履歴を入れません。
- 無料枠、region、Project ownership、pause／deletion条件は運用確認対象とし、利用可能性を永続保証とみなしません。
- Projectを失ってもGit管理migrationから再作成できることを目標とし、cloud側だけの手作業schemaを正本にしません。

### 4. 代替案

Docker-compatible local runtimeが安定するまで`7bam-dev`を使用せず、現行DEC-035／038の順序を完全維持します。安全性は最も高い一方、現在のPC制約が解消するまでM2のphysical検証が停止します。

### 5. 推奨案の利点

- 現在のPC disk／負荷制約を理由にM2全体が止まり続けるRiskを下げられます。
- Productionや友人βとは別の場所で、最初の構造を確認できます。
- cloud側を使い捨て可能にすることで、重要DataのBackup／移行をまだ前提にせず進められます。

### 6. Risk

- Free planの制限、pause、仕様変更、費用条件により継続利用できない可能性があります。
- devとstagingを同じProjectへすると、後で安全性の証拠とData区分が曖昧になります。
- cloud環境は外部Serviceであり、誤操作、認証情報漏えい、network依存のRiskがあります。

### 7. 今回確定しないこと

- 正式staging／Production Projectの作成時期、region、plan、billing
- Project ref、Database password、API key、access tokenの値
- Backup／restore方式、保持期間、cleanup／Project deletion
- 友人βDataを入れる時期とPrivacy Review

### 8. 承認後に可能になる次工程

docs-onlyでcloud development例外を正本化し、その後にCLI login／linkを行うかだけを読み取り中心の接続preflightとして別承認できます。

### 9. 承認しても許可されない操作

CLI login／link、Secretの表示・保存、migration適用、Dashboard schema変更、実Data投入、Project設定変更、Project削除、課金変更、staging／Production利用。

### 10. 根拠

- `docs/03-architecture/technical-decisions-and-boundaries.md:116`〜`140`
- `docs/05-operations/recovery-migrations-rollbacks.md:107`〜`116`
- [Supabase: Managing Environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Supabase: Shared Responsibility Model](https://supabase.com/docs/guides/deployment/shared-responsibility-model)

## 判断2：local-first順序の限定例外

### 1. 判断すること

local Docker DBの安定化前に、どの範囲だけcloud development環境で先行可能にするかを決めます。

### 2. 非技術者向け一文説明

練習室が使えない間、どの小さなテストだけ別の練習場所で先に進めてよいかを決める判断です。

### 3. 推奨案

- 例外対象は、DEC-038で承認済みのrelation foundationに必要なadditive構造だけとします。
- 最初の候補はstable domain User、nullable unique Auth mapping、Group、User／Group組合せごとのcurrent Membership一件の構造制約です。
- RLS、authorization helper、grant、history／Audit、Invite、Post、ZINE、Asset、Solo、Public、Videoをこの例外へ含めません。
- schema／SQL／migration file作成は別の小作業、cloudへの適用はさらに別の人間承認とします。
- local Docker検証を廃止せず「後で必ず返済する検証負債」として追跡します。

### 4. 代替案

- 例外なし：local runtimeが動くまで物理実装を開始しません。
- 広いcloud-first：RLSやAuthまでcloudで先行します。検証範囲、Secret、rollback、誤操作Riskが急増するため非推奨です。

### 5. 推奨案の利点

- 現行設計のうち、RLSより前の小さなfoundationだけを前進できます。
- local-first原則全体を破棄せず、例外範囲を監査可能に保てます。
- relation構造とauthorization実装を分離し、失敗時の影響を小さくできます。

### 6. Risk

- localで再現できない変更がcloudにだけ存在するdriftが起き得ます。
- cloudで正常でも、local disposable DB、corruption fixture、restoreの証拠にはなりません。
- 例外範囲が徐々に拡大すると、DEC-035／038の安全順序が形だけになるRiskがあります。

### 7. 今回確定しないこと

- 物理relation／field／constraint／index名
- SQL、migration分割、適用command
- RLS／helper／grant／function
- local runtimeの代替方式と復旧時期

### 8. 承認後に可能になる次工程

正本化後、relation-foundationだけの実装指示を作る前に、許可file、停止条件、remote誤操作guard、検証項目を限定したimplementation preflightへ進めます。

### 9. 承認しても許可されない操作

schema／SQL／migration作成、cloud apply、RLS、function、pgTAP、Docker、Supabase接続、正式Work package ID／Test ID作成。

### 10. 根拠

- `docs/00-governance/decisions-and-changes.md:51`〜`54`
- `docs/03-architecture/technical-decisions-and-boundaries.md:153`〜`166`
- `docs/05-operations/recovery-migrations-rollbacks.md:133`〜`146`
- [Supabase: Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)

## 判断3：CLI接続とSecretの承認境界

### 1. 判断すること

Repositoryを`7bam-dev`へ接続する場合、認証、Project選択、Secret、local file、logをどう分離承認するかを決めます。

### 2. 非技術者向け一文説明

外部の練習室へ入る鍵を、誰が、どこに、どの操作だけのために持つかを決める判断です。

### 3. 推奨案

- CLI loginとproject linkは別々の外部操作として、実行直前に個別承認を必要とします。
- 接続前に対象Projectの表示名、用途、region、planを人間が画面で確認します。
- access token、Database password、API key、connection stringをRepository、tracked file、通常log、Chat、decision briefへ保存・転記しません。
- localに作られるlink metadataは値を報告せず、Git／EAS upload境界とSecret scanで漏えいしないことを確認します。
- service roleはMobileへ置かず、relation foundationの構造確認にも使用しません。
- login／linkの承認はDatabase変更の承認を含みません。

### 4. 代替案

Dashboardだけで手作業変更する案は、Git migrationとのdriftと再現不能を生むため非推奨です。長期tokenをRepository内`.env`へ置く案も、誤commit／upload Riskのため非推奨です。

### 5. 推奨案の利点

- 誤Projectへの適用とSecret漏えいを、Database操作の前段で止められます。
- 接続できたことと変更してよいことを分離できます。
- 後でunlink／credential rotationが必要になった時の対象を限定できます。

### 6. Risk

- CLIやOS credential storeが作るlocal metadataの場所・保持期間は、実行前preflightで確認が必要です。
- 画面名だけの確認では同名Projectを取り違える可能性があります。
- terminal outputやscreenshotにSecretが表示された場合、Chat共有やcommit前に停止する必要があります。

### 7. 今回確定しないこと

- credential保存方式、token期限、rotation／revoke手順
- link metadataの具体的path／format
- 利用するrole、Database password、API key
- CI／GitHub Actions、team member access

### 8. 承認後に可能になる次工程

正本化後、Secret値を取得・表示せずに確認できる範囲と、login／link時に作られるlocal状態を列挙するread-only connection preflightへ進めます。

### 9. 承認しても許可されない操作

実際のCLI login／link、Secret取得、credential保存、Database接続、migration apply、Project設定変更、CI設定、Repository変更。

### 10. 根拠

- `AGENTS.md:44`〜`48`、`AGENTS.md:94`〜`104`
- `docs/03-architecture/technical-decisions-and-boundaries.md:127`〜`142`
- [Supabase: Managing Environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Supabase: Managing Config and Secrets](https://supabase.com/docs/guides/local-development/managing-config)

## 判断4：migration適用とTest dataの安全境界

### 1. 判断すること

cloud development環境へ変更を適用する前後の確認、承認、Data、破壊操作、復旧条件を決めます。

### 2. 非技術者向け一文説明

練習室へ新しい設備を入れるたびに、設計図と戻し方を確認し、本物の個人情報を持ち込まないルールです。

### 3. 推奨案

- schema変更はGit管理migrationだけを候補とし、Dashboardでの手作業schema変更を通常経路にしません。
- migration file作成、静的監査、対象Project確認、適用preview、実適用を別工程にします。
- cloudへの実適用はmigration単位で毎回Product Ownerの明示承認を必要とします。
- 初回はadditive relation／constraintだけとし、drop、rename、truncate、reset、force、seed自動投入を禁止します。
- synthetic fixtureだけを使用し、Email等が必要な場合も実在しない予約domain等のTest値を使います。
- corruption fixture、constraint一時解除、破壊的negative testはcloudで実行しません。
- 適用前に想定変更、対象、停止条件、確認query、forward-fix方針を文章で提示します。

### 4. 代替案

- 一括承認で複数migrationを連続適用する案は、内容確認と停止機会を失うため非推奨です。
- Dashboardで試して後からdiffを作る案は、意図しないgrantやdriftを見落とすRiskがあるため最小βの通常経路にしません。

### 5. 推奨案の利点

- 一つの変更ごとに影響と復旧方法を確認できます。
- Gitの設計図とcloudの状態が乖離するRiskを抑えられます。
- 実User情報なしでconstraint、複数Group所属、duplicate拒否を検証できます。

### 6. Risk

- cloud Databaseへのmigration適用は、dev専用でも外部書込みです。
- previewが成功しても、実適用のlock、timeout、権限、extension差異を完全には保証しません。
- Free planでのBackup／restore可用性を確認せず、破壊的Testを行うと復旧不能になり得ます。

### 7. 今回確定しないこと

- migration file数／名前／SQL
- preview／apply／verification command
- Backup／restore、Project rebuild、cleanup手順
- synthetic fixtureのfield値
- row count／constraint／permission確認query

### 8. 承認後に可能になる次工程

正本化と接続preflightの後、実装とは別に最初のmigration packageのfile scope、静的check、apply前停止条件、個別承認templateを作れます。

### 9. 承認しても許可されない操作

schema／SQL／migration作成、CLI login／link、preview、apply、seed、reset、Dashboard変更、Backup／restore、Project cleanup／delete。

### 10. 根拠

- `docs/05-operations/recovery-migrations-rollbacks.md:92`〜`116`
- `docs/05-operations/recovery-migrations-rollbacks.md:127`〜`146`
- `docs/04-verification/acceptance-accessibility-traceability.md:154`、`157`
- [Supabase: Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase: Database Backups](https://supabase.com/docs/guides/platform/backups)

## 判断5：cloud結果、local検証負債、M2 Gate

### 1. 判断すること

cloud development環境で得た結果をどこまで合格証拠として使い、未実行のlocal／restore／corruption検証をいつまでに必要とするかを決めます。

### 2. 非技術者向け一文説明

別の練習場所で一度成功しても「すべて安全」とせず、まだ残っている宿題を消さない判断です。

### 3. 推奨案

- cloud developmentでのstructural test合格は、対象migrationがその環境で動いた補助証拠とします。
- local disposable DB再現、empty DB migration、corruption fixture、remote誤実行guard、rollback／rebuild、restore rehearsalの未実行項目を明示的な検証負債として残します。
- relation foundation合格だけではactual RLSを`READY`にせず、M2も合格にしません。
- RLS／helper／grantへ進む前に、cloud-onlyで続行するかlocal runtimeを回復するかを再判断します。
- staging／Production／友人βへ進む前には、Gitからの再現性、negative matrix、Backup／restore、Privacy、安全Reviewを別Gateで要求します。
- cloud projectのpause、loss、rebuildが起きても、未commitのDashboard変更へ依存しないことを確認します。

### 4. 代替案

cloud devのpassをlocal／staging passとして扱う案は最短ですが、環境差、破損fixture、復旧、RLS権限の証拠が欠けるため非推奨です。

### 5. 推奨案の利点

- 速度を上げながら、未確認事項を成功扱いしません。
- β配布直前にlocal／restore不足が突然見つかるRiskを可視化できます。
- actual RLS、M2、ProductionのGateを混同せずに進捗を報告できます。

### 6. Risk

- 検証負債に期限とownerがなければ、後回しのまま残る可能性があります。
- cloud-only実装が増えるほど、local再現と安全なrollbackの費用が上がります。
- relation foundationとRLSを同時に進めると、どちらの失敗か切り分けにくくなります。

### 7. 今回確定しないこと

- local runtime回復期限、PC／storage対策
- actual RLS packageの開始時期
- staging／ProductionのGate日程
- Backup／restore rehearsal、Security／Privacy Reviewの担当者
- β配布日の確約

### 8. 承認後に可能になる次工程

正本化時にcloudで確認可能な項目と未確認負債を明記し、PROJECT_STATEでactual RLS `NOT READY`とM2 unpassedを維持したまま次package候補を更新できます。

### 9. 承認しても許可されない操作

M2／actual RLSの合格化、Public／Videoの有効化、友人βData投入、TestFlight配布、staging／Production昇格、Backup／restore、外部Project変更。

### 10. 根拠

- `docs/04-verification/acceptance-accessibility-traceability.md:62`
- `docs/04-verification/acceptance-accessibility-traceability.md:172`〜`176`
- `docs/project/PROJECT_STATE.md:97`〜`107`
- `docs/06-delivery/milestones-and-work-packages.md:94`〜`99`
- [Supabase: Managing Environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Supabase: Database Backups](https://supabase.com/docs/guides/platform/backups)

## Product Owner回答template

一括承認する場合：

> 5件すべての推奨案を承認する。

番号別に変更する場合：

> 判断1：推奨案を承認する。
>
> 判断2：［修正内容］
>
> 判断3：推奨案を承認する。
>
> 判断4：［修正内容］
>
> 判断5：推奨案を承認する。

## 承認回答の効力

Product Ownerの承認原文は`DEC-039`として正本へ記録済みです。このbriefは承認済み入力ですが正本へは昇格せず、方針のAuthorityは`DEC-039`です。

その時点でも、CLI login、CLI link、Secret取得・保存、schema／SQL／migration作成、cloud migration適用、RLS、Docker、Project設定変更、実Data投入、Backup／restore、staging／Production、費用、deployは自動承認されません。各操作は正本化後のpreflightと個別の人間承認を必要とします。

## このbriefのDone

- cloud development fallbackを5判断へ分離して推奨案と代替案を提示している。
- 現行DEC-035／037／038との衝突を明示し、承認前に順序を変更していない。
- `7bam-dev`をProduction／友人βから分離し、synthetic dataだけを候補としている。
- CLI login／link、Secret、migration apply、Dashboard変更、Docker、実Dataを承認対象に含めていない。
- cloud結果をactual RLS／M2／staging／Production合格の代替にしていない。
- 正式Decision、Work package、Test ID、schema、SQL、migration、RLS、function、pgTAPを作成していない。

## Risks / TBD

- Product Ownerの5判断は承認済みで、`DEC-039`へ記録されています。
- このbriefの運用背景はProduct Owner報告であり、Repositoryから外部Project状態を再確認していません。
- local Docker／disk／負荷の恒久対策、cloud devのcleanup、Backup、Project再作成、費用上限は未確定です。
- physical relation、SQL、migration、RLS、helper、grant、fixture、commandは未実装です。
- actual RLSは`NOT READY`、M2はunpassedのままです。
