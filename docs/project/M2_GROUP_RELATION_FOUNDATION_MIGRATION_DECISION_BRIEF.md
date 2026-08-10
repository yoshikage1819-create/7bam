# M2 Group relation foundation migration technical decision brief

**Status:** APPROVED INPUT / RECORDED AS DEC-040 / NOT SOURCE OF TRUTH

**Authority:** 承認済み入力の説明資料であり、正本はDEC-040です

**Audience:** Product Owner

**Prepared:** 2026-08-10

**Official-source confirmation date:** 2026-08-10

このbriefは、`DEC-035`〜`DEC-039`で承認済みの境界を変更せず、最初のadditive relation-foundation migrationを作成する前の6件の物理技術判断について、承認済み入力を説明するものです。正式Decision、Work package、Test IDではなく、正本でもありません。正式記録は`DEC-040`です。

この文書の作成はschema、SQL、migration、RLS、function、grant、pgTAP file、Supabase Project変更、Database変更、preview、applyを承認しません。RepositoryはSupabase Projectへlinked済みですが、linkはDatabase変更の承認ではありません。actual RLSは`NOT READY`、M2はunpassedのままです。

## 2026-08-10の承認記録

Product Owner承認原文：`6件すべての推奨案を承認する。`

判断1〜6は`DEC-040`として正本へ記録済みです。判断1〜6の推奨本文は提案commit `de4ae2a7075985c8a02331419eef1d336fa4efe1`から変更していません。この承認はmigration file作成、preview、apply、Database test、Supabase Project変更を承認するものではありません。

## 非技術者向けの短い説明

今回はDatabaseへ実際の棚を作る前に、「棚を置く部屋」「棚の名前」「同じ物を二重登録させない鍵」「練習場所とcloudを間違えない手順」を決めます。

推奨案は、Login情報をそのまま作品の所有者番号にせず、7bam専用のUser、Group、現在Membershipだけを非公開の部屋へ置くことです。一人が複数Groupへ参加できる一方、同じUserとGroupの現在Membershipは一件だけにします。

## 現在の前提

- `DEC-035`はDatabase変更をGit管理migrationに限定し、作成、preview、apply、environmentを分離します。
- `DEC-036`はAuth削除時もdomain Userと関連Dataを無条件cascade削除せず、current Membershipとhistory／Auditを分離します。
- `DEC-037`はstable domain User、nullable unique Auth mapping、User／Group組合せごとのcurrent一件、複数Group所属、write constraintとread exact-oneを要求します。
- `DEC-038`はDatabase生成UUID v4、Auth mappingの`SET NULL`相当、Membership FKの`RESTRICT`相当、最小active／nonactive marker、Supabase CLI＋pgTAP候補を承認しています。
- `DEC-039`は`7bam-dev`をsynthetic dataだけのdisposable development環境とし、relation foundationのadditive構造検証だけをcloud fallback候補にします。
- RLS、authorization helper、grant、history／Audit、Invite、Post、ZINE、Asset、Solo、Public、Videoは最初のpackageへ含めません。

## 推奨一覧

| 判断 | 推奨案 | 主な理由 |
|---|---|---|
| 1. internal schemaとrelation名 | 非公開`private` schemaに`domain_users`、`groups`、`current_memberships` | Data API公開面と内部identity／Membershipを分離する |
| 2. 最小column | UUID identity、nullable Auth mapping、User／Group参照、fail-closedなactive markerだけ | 未承認のPII、lifecycle、timestampを先に固定しない |
| 3. constraintとindex | Auth mapping unique、User／Group pair unique、非cascade FK、Group lookup用non-unique index | 複数Group所属を保ち、重複currentと連鎖削除を防ぐ |
| 4. structural test | pgTAPで物理構造と安全なtransaction内fixtureだけを検証 | RLSや破損fixtureへ範囲を広げず、構造を機械確認する |
| 5. local／linked実行境界 | 実行先flagを常に明示し、linked testは別承認の補助証拠だけ | linked Repositoryからcloudへ誤実行するRiskを下げる |
| 6. preview／apply／復旧境界 | file作成、静的監査、target確認、preview、apply、testを別Gateにする | 一つの承認から外部変更を連鎖実行しない |

## 判断1：internal schemaとrelation名

### 判断すること

relation foundationを置くschemaと、最初の三relationの物理名を選びます。

### 非技術者向け一文説明

Databaseの中に、Mobileから直接見えない専用の保管室を作り、三種類の棚へ分ける判断です。

### 推奨案

- Data APIへexposeしない内部schema名は`private`とします。
- domain Userは`private.domain_users`とします。
- Groupは`private.groups`とします。
- authorization用の現在Membershipは`private.current_memberships`とします。
- `current_memberships`という名前でhistory／Auditと責務を分離します。
- 現行`supabase/config.toml`のexposed schema設定は変更しません。

### 代替案

- `internal`等の別schema名：意味は近いものの、Supabase公式資料の`private`例から離れ、説明と監査語彙が増えます。
- `public` schema：後続RLS／grant前にData API公開面へ置くため、今回のRLSなしpackageには不適切です。
- `memberships`という一般名：将来のhistory relationとcurrent evidenceの区別が弱くなります。

### 利点

- RLS未実装のfoundation relationをMobileのData API公開面から分離できます。
- Login identity、current Membership、将来のhistory／Auditを別責務として読み取れます。
- 後続でGroup read用API surfaceを作るまで、内部relationを直接公開しません。

### Risk／停止条件

- schemaを作っただけでDatabase role権限やRLSが完成したとは扱いません。
- `public`へrelationを作る必要が生じた場合は、この推奨から外れるため停止します。
- RLS、grant、helper、API schema変更が必要になった場合は後続packageへ分離します。

### 今回確定しないこと

- 後続のexposed API schema
- Group read view／function／helper
- role／grant／RLS policy
- history／Audit relation名

### 承認後に可能になる次工程

上記三relationだけを作成するadditive migration file候補を、まだcloudへ適用せず作成できます。

### 正本根拠

- `docs/03-architecture/access-privacy-security.md:224`〜`237`
- `docs/03-architecture/technical-decisions-and-boundaries.md:144`〜`176`
- `docs/03-architecture/data-model.md:243`〜`253`
- `supabase/config.toml:11`〜`14`

### 公式一次資料

- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 判断2：最小column

### 判断すること

三relationへ最初から必要なcolumnと、後続へ残す情報を選びます。

### 非技術者向け一文説明

最初の棚へ必要最低限のラベルだけを付け、まだ決まっていない情報を書き込まない判断です。

### 推奨案

- 全relationのprimary identityは`id`とし、Database生成random UUID v4を使用する候補にします。
- `domain_users`は`id`とnullableな`auth_user_id`だけから開始します。
- `groups`は`id`だけから開始します。
- `current_memberships`は`id`、`user_id`、`group_id`、`is_active`だけから開始します。
- `is_active`はNULL不可で、初期値は安全側の`false`候補とします。
- Email、display name、timezone、title、role、creator、timestamp、tombstone detailを最初のmigrationへ追加しません。

### 代替案

- 完全なUser／Group／Membership recordを一度に作る：未確定Product lifecycleやPIIを物理固定します。
- status text／enumを先に作る：完全status vocabularyと再参加transitionが未確定です。
- active初期値をtrueにする：明示確認なしでauthorization可能状態を作るRiskがあります。

### 利点

- DEC-038で承認済みのidentity、mapping、relation、active markerだけを物理化できます。
- 未確定Product判断を推測せず、後続migrationでadditiveに追加できます。
- Group作成やMembership transitionのServer workflowを今回の構造作業へ混ぜません。

### Risk／停止条件

- `auth_user_id`がNULLである理由を、このfoundationだけではtombstoneと未linkへ分類できません。
- `is_active`だけでは完全なMembership lifecycleを表せません。
- tombstone判定や完全statusがRLS実装に必要になった時点でcanonical Product判断へ戻します。

### 今回確定しないこと

- tombstone内容、保持期間、完全削除
- User profile／Email
- Group name／timezone／lifecycle
- Membership再参加、除外、復旧
- timestamp／Audit metadata

### 承認後に可能になる次工程

未確定fieldを含まない最小column setと、その型／NULL境界をmigration候補へ落とせます。

### 正本根拠

- `docs/00-governance/decisions-and-changes.md:52`〜`55`
- `docs/03-architecture/data-model.md:233`〜`253`
- `docs/03-architecture/technical-decisions-and-boundaries.md:157`〜`176`

### 公式一次資料

- [PostgreSQL 17: UUID Functions](https://www.postgresql.org/docs/17/functions-uuid.html)
- [PostgreSQL 17: Data Types](https://www.postgresql.org/docs/17/datatype.html)

## 判断3：constraintとindex

### 判断すること

Databaseがどの重複と削除を拒否し、最小lookupをどのindexで支えるかを選びます。

### 非技術者向け一文説明

同じ所属を二重登録させず、Loginを消しても作品やGroupまで連鎖して消えない鍵を選ぶ判断です。

### 推奨案

- `domain_users.auth_user_id`はnullableかつuniqueにします。
- Auth identity参照は管理対象`auth.users`のprimary keyだけを候補にし、Auth削除時は`SET NULL`相当とします。
- `current_memberships.user_id`と`group_id`はNULL不可とします。
- Membershipからdomain User／Groupへの削除動作は`RESTRICT`相当とします。
- current Membershipは`user_id`と`group_id`の組合せ全体をuniqueにします。
- User単独uniqueを作りません。
- `is_active`をunique keyへ含めません。
- pair uniqueの順序はUser、Groupとし、Group参照／lookup用のnon-unique indexを一件だけ追加する候補にします。
- domain dataへの`CASCADE`を使用しません。

### 代替案

- User単独unique：一人を一Groupへ制限するため不適合です。
- statusを含むunique：同じUser／Groupへactiveとnonactiveの複数currentを作れるため不適合です。
- active rowだけのpartial unique：active＋nonactive矛盾をcurrent relation内へ残せます。
- CASCADE：Authや親record削除からMembershipや作品を連鎖削除するRiskがあります。

### 利点

- 同じUserが異なる複数Groupへ所属できます。
- 同じUser／Groupのcurrent二件目をwrite時に拒否できます。
- Authだけを切り離し、domain UserとMembershipの関係を保持できます。
- PostgreSQLのdeclarative constraintを利用し、Applicationだけに整合性を任せません。

### Risk／停止条件

- constraint追加前に既存矛盾Dataが見つかった場合、自動選択や自動修復を行わず停止します。
- FKが参照側indexを自動作成するとは仮定しません。
- index追加の性能効果は実測前に断定しません。
- constraintを一時解除するcloud testは行いません。

### 今回確定しないこと

- 後続RLS query plan
- history／Auditのconstraint
- repair workflow
- performance threshold

### 承認後に可能になる次工程

TST-003とTST-046の構造境界を検証できるconstraint／index候補をmigrationへ記述できます。

### 正本根拠

- `docs/04-verification/acceptance-accessibility-traceability.md:46`
- `docs/04-verification/acceptance-accessibility-traceability.md:172`〜`178`
- `docs/03-architecture/access-privacy-security.md:233`〜`237`
- `docs/03-architecture/data-model.md:250`〜`253`

### 公式一次資料

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [Supabase: Managing User Data](https://supabase.com/docs/guides/auth/managing-user-data)

## 判断4：structural test

### 判断すること

最初のpgTAP testが何を証明し、何を証明しないかを選びます。

### 非技術者向け一文説明

作った棚と鍵が設計どおりかを偽物のDataで確認し、確認後は元へ戻す試験範囲を決めます。

### 推奨案

- test file候補は`supabase/tests/database/group_relation_foundation.test.sql`とします。
- schema、relation、column、型、default、primary key、unique、FK delete action、indexを検査します。
- 同じUserの異なる複数Group所属が成功することを確認します。
- 同じUser／Groupの二件目currentと同じAuth mappingの重複を拒否することを確認します。
- nullable Auth mappingを持つ複数domain Userが存在できることを確認します。
- Auth削除時にmappingだけがNULLとなり、domain User／Group／Membershipが連鎖削除されないことを確認します。
- test dataはsyntheticとし、transaction終了時にrollbackする候補にします。

### 代替案

- Node testだけ：実PostgreSQL constraintとFK動作を証明できません。
- RLS testも同時作成：relation foundationの許可範囲を越えます。
- corruption fixture：DEC-039がcloudで禁止し、local disposable DBの検証負債として残しています。

### 利点

- physical relationがDEC-038の承認境界を満たすかをDatabase自身で検証できます。
- Application contractとDatabase structural proofを混同せずに済みます。
- 後続RLS testとは別の小さなfailure surfaceにできます。

### Risk／停止条件

- pgTAP fileを作っただけではDatabase test合格になりません。
- cloud実行結果はlocal empty DB再現やactual RLSの代替にしません。
- constraintを外す必要があるtest、実Data、友人Data、破壊操作が必要なら停止します。

### 今回確定しないこと

- RLS negative matrix
- corruption fixture
- CI実行
- local Docker回復期限
- linked cloud test実行日時

### 承認後に可能になる次工程

最初のmigrationと一対一で対応するstructural pgTAP fileを作成できます。実行は別Gateです。

### 正本根拠

- `docs/04-verification/acceptance-accessibility-traceability.md:172`〜`178`
- `docs/05-operations/recovery-migrations-rollbacks.md:143`〜`157`
- `docs/03-architecture/technical-decisions-and-boundaries.md:168`〜`176`

### 公式一次資料

- [Supabase: Testing Overview](https://supabase.com/docs/guides/local-development/testing/overview)
- [Supabase: Testing Your Database](https://supabase.com/docs/guides/database/testing)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli/supabase-orgs-list)

## 判断5：local／linked実行境界

### 判断すること

linked済みRepositoryからtestやDatabase commandを誤った環境へ実行しない手順を選びます。

### 非技術者向け一文説明

自宅の練習場所とcloudの練習場所を取り違えないよう、毎回行き先を明記する判断です。

### 推奨案

- Database commandでは対象を表すflagを省略しません。
- local testは明示的なlocal対象だけを使用し、local runtime未稼働なら失敗として停止します。
- linked cloud structural testはDEC-039の補助証拠として、migration apply後に別の明示承認を得た場合だけ候補にします。
- linked test commandをpackage scriptへ常設しません。
- connection string指定経路を最初のpackageへ追加しません。
- corruption fixtureとconstraint一時解除はlinked環境で実行不能な別test境界に残します。
- 実行前にtarget Project、environment用途、synthetic-data-onlyを人間確認します。

### 代替案

- flag省略：CLI commandごとにdefault targetが異なるため不適切です。
- linked testを通常script化：日常commandからcloudへ書き込むRiskが増えます。
- cloud testをlocal合格として扱う：DEC-039の検証負債を消してしまいます。

### 利点

- login／link済みであることを、Database変更の包括承認へ拡張しません。
- localとcloudの証拠を区別できます。
- SecretやDatabase URLをRepository、command引数、通常logへ保存する必要を増やしません。

### Risk／停止条件

- target不明、Project選択prompt、Database password prompt、Secret表示、想定外のremote対象が出た場合は停止します。
- linked Projectに実Data、友人Data、既存不明schemaが確認された場合は停止します。
- generic commandを安全に固定できない場合、実行しません。

### 今回確定しないこと

- linked testの承認日時
- Database password取扱い
- CI credentials
- local Docker再開

### 承認後に可能になる次工程

migrationとtest fileを作成しながら、外部commandを実行しないstatic-only implementation packageを定義できます。

### 正本根拠

- `docs/03-architecture/technical-decisions-and-boundaries.md:168`〜`176`
- `docs/05-operations/recovery-migrations-rollbacks.md:143`〜`157`
- `docs/project/PROJECT_STATE.md:153`〜`168`
- `tests/repository.test.mjs:47`〜`118`

### 公式一次資料

- [Supabase CLI Reference](https://supabase.com/docs/reference/cli/supabase-orgs-list)
- [Supabase: Local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)

## 判断6：preview／apply／復旧境界

### 判断すること

migration作成後の確認順序と、失敗時に自動で何をしないかを選びます。

### 非技術者向け一文説明

設計図の作成、下見、実際の工事を別々に承認し、問題時に勝手な取り壊しをしない判断です。

### 推奨案

次を別々のGateとして扱います。

1. migration／pgTAP／repository guard fileの作成。
2. offline静的監査とGit scope確認。
3. linked target identityとmigration historyの読み取り確認。
4. 適用内容のpreview。
5. Product Ownerによるmigration単位のapply承認。
6. apply。
7. 別承認されたsynthetic structural test。
8. 結果監査とdocs-only closeout。

初回packageではdrop、rename、truncate、reset、force、自動seed、Dashboard手作業schema変更、down migrationを作成・実行しません。適用後の訂正は、data loss Riskがあるdown操作ではなくadditive forward-fixを第一候補にします。Project rebuild／cleanupは別承認にします。

### 代替案

- 作成からapplyまで一括実行：監査と人間判断の停止点を失います。
- previewなしapply：target違い、migration history差異、想定外SQLを事前検出できません。
- 自動drop／reset：dev環境でも復旧証拠と誤操作範囲が不明確になります。

### 利点

- Repository file作成の承認からcloud変更を自動承認しません。
- target、差分、費用、Secret、破壊操作をapply前に停止できます。
- cloud結果を補助証拠として残し、local reproducibility負債を明示できます。

### Risk／停止条件

- target不一致、未知のmigration、destructive operation、Secret／password要求、費用、Project設定変更が表示された場合は停止します。
- previewが完全なtransaction／rollback保証を証明するとは扱いません。
- apply後に問題があっても、承認なしにdrop、reset、repair、cleanupを行いません。

### 今回確定しないこと

- preview／applyの実command
- Database password
- rollback command
- Project rebuild手順
- Backup／restore
- staging／Production昇格

### 承認後に可能になる次工程

file作成と静的監査だけのimplementation packageを先に実行し、その結果を確認してからpreview承認へ進めます。

### 正本根拠

- `docs/00-governance/decisions-and-changes.md:51`〜`55`
- `docs/05-operations/recovery-migrations-rollbacks.md:107`〜`157`
- `docs/03-architecture/technical-decisions-and-boundaries.md:168`〜`176`
- `docs/project/PROJECT_STATE.md:153`〜`168`

### 公式一次資料

- [Supabase: Local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Supabase: Database migrations](https://supabase.com/docs/guides/local-development/database-migrations)

## 承認後の最初のimplementation package候補

### 変更候補

- `supabase/migrations/`配下の新規additive migration一件
- `supabase/tests/database/`配下の新規structural pgTAP test一件
- `tests/repository.test.mjs`のscaffold guard更新

`package.json`、`package-lock.json`、`supabase/config.toml`、App code、正本文書は原則変更しません。実装結果の正本同期は別のdocs-only closeoutとします。

### Done when候補

- Database生成UUID v4候補が三relationのprimary identityになっている。
- Auth mappingがnullableかつuniqueである。
- 同じUserが異なる複数Groupへ所属できる。
- 同じUser／Groupのcurrent二件目が拒否される。
- User単独uniqueとstatusを含むuniqueが存在しない。
- Auth削除でmappingだけがNULLになり、domain User／Group／Membershipをcascade削除しない。
- RLS、helper、grant、history／Audit、他Entity、Secret、external commandを含まない。
- static checksが合格し、Database実行を行っていないことを明示する。
- actual RLSを`NOT READY`、M2をunpassedのまま報告する。

## Gate維持

- actual RLSは`NOT READY`です。
- M2／M5はunpassedです。
- Video／PublicはOFFです。
- M4-DS-04はHOLD／unpassed、M4-DS-05はnot startedです。
- Solo WorkspaceはPROVISIONALです。
- TST-034はDEC-035の最小境界だけ承認済みです。
- DEC-012は`PROVISIONAL / EXPERT REVIEW`です。
- RSK-016とMember除外／Group削除feature OFFを維持します。
- 未承認Product判断をこのtechnical briefで確定しません。

## Product Owner回答template

### 一括承認

`6件すべての推奨案を承認する。`

### 個別修正

- 判断番号
- 修正内容
- 維持したい安全境界

この回答だけではmigration file作成、preview、apply、Database test、Supabase Project変更を承認した扱いにしません。承認内容を正本へ記録するdocs-only作業と、implementation package開始にはそれぞれ別の指示が必要です。
