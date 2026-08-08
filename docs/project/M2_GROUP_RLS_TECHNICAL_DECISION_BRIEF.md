# Minimum Group-read RLS technical decision brief

**Status:** APPROVED INPUT / RECORDED AS DEC-037 / NOT SOURCE OF TRUTH

**Authority:** DEC-037 is the canonical record; this brief is not a source of truth

**Audience:** Product Owner
**Official-source confirmation date:** 2026-08-08

この文書は、2026-08-08のProduct Owner回答原文`8件すべての推奨案を承認する`に使用された承認済み入力です。正式な記録は`DEC-037`であり、このbrief自体は正本ではありません。正式Work packageではなく、schema／RLS／migration実装開始の承認でもありません。既存の`DEC-032`、`DEC-035`、`DEC-036`を変更・拡張しません。

## このbriefで分かること

Private Groupを将来安全に読めるようにするには、「ログイン中の人」と長期保持するUserをどう結ぶか、現在のMembershipをどう一意にするか、Databaseでどう拒否するかを一緒に選ぶ必要があります。本briefは、8件について「どれを選ぶか」「なぜ安全か」「何がまだ未確定か」を説明します。SQL設計書や実装手順書ではありません。

短い用語説明：

- **Auth identity**：Loginを行ったアカウントをAuth基盤内で識別する値です。
- **domain User**：作品、Membership、Auditとの関係を長期に保つ、7bam側のUser記録です。
- **opaque**：Emailなどの意味を値そのものに含まず、外から個人情報を推測しにくい識別方法です。
- **mapping**：Auth identityとdomain Userの対応関係です。
- **tombstone**：削除済みUserとの整合だけを保つため、個人情報を最小化した記録です。
- **RLS（Row Level Security）**：Databaseが記録ごとに「この人は読めるか」を確認する仕組みです。
- **grant**：あるroleにDatabase操作を許す入口の権限です。RLSとは別の防御です。
- **fail-closed**：壊れた状態や判断不能な状態では、読ませず拒否する考え方です。
- **helper**：RLSの複雑な判定をまとめ、許可／拒否だけを返すDatabase内の補助境界です。
- **exposed schema**：Data APIから直接到達できるDatabase上の公開境界です。

## Preflight evidence

| 項目 | 結果 |
|---|---|
| Executed model | `gpt-5.6-sol` |
| Reasoning effort | `high` |
| Previous pre-DEC-036 preflight used as evidence | `NO` |
| Overall readiness | `READY WITH TECHNICAL DECISION` |
| Actual RLS readiness | `NOT READY` |
| Technical decision brief readiness | `YES` |
| Focused Auth tests | `38/38 pass` |
| Critical finding | `0` |

High findings：

1. actual schema／RLS／DB test harnessがありません。
2. 単純な`EXISTS(active)`型の判定は、矛盾したMembershipがある場合にfail-openし得ます。
3. `TST-004`のlocal contractはduplicate／contradictionを観測できません。
4. Auth userを削除するだけでは、既に発行済みのJWTをその有効期限前に必ず即時無効化できません。

外部公式資料は技術仕様を確認する補助資料であり、7bam正本より下位です。これらを根拠に`DEC-032`、`DEC-035`、`DEC-036`を変更しません。

## 8判断の推奨一覧

| 判断 | 推奨候補 | 主な安全理由 |
|---|---|---|
| 1. Auth identity mapping | stable domain User＋nullable unique Auth mapping | Auth削除時にmappingだけを切り離し、作品・Membership・Auditを保持できる |
| 2. Current Membershipとhistory | current一件＋別history／Audit | 認可証拠を単純にし、過去を失わない |
| 3. Duplicate／contradiction防御 | write一意性＋read exact-one | 正常時と破損時の両方を守る |
| 4. Group-read RLS topology | non-exposed boolean helperを第一候補 | 判定を一か所に閉じ、返す情報を最小化できる |
| 5. Grants／exposed schema | 最小grant＋internal境界 | APIから不要な関係へ直接触れさせない |
| 6. Metadata-free denial | DBは0 row、App／Serverは共通NOT_FOUND | Groupやresourceの存在を漏らしにくい |
| 7. Negative tests | 誤認可・破損・越境を含む最小matrix | happy pathだけでは見えないfail-openを検出できる |
| 8. First migration | additiveで段階化し、localから承認済みstagingへ | 初回の破壊と環境事故を避けやすい |

## 判断1：Auth identity mapping

### 判断すること

Loginを識別するAuth identityと、作品やMembershipに長く結び付くdomain Userを、同じ識別子にするか分離するかを選びます。

### 非技術者向けの一文説明

「Loginアカウントを消した後も、誰の作品・参加履歴だったかを個人情報最小で安全に保てる住所録の結び方」を選ぶ判断です。

### 推奨案

- Auth identityとは別に、長期間安定するopaqueなdomain User identityを持ちます。
- domain UserからAuth identityへのmappingは、論理上nullableかつuniqueとし、Auth削除時に切り離せるようにします。
- Auth削除を理由にdomain User、作品、Membership、AuditをCASCADE物理削除しません。
- Email一致だけで、再登録したAuth identityを過去のdomain Userへ自動的に結び直しません。

これは論理境界の推奨であり、mappingをdomain User内のfieldで表すか、別relationで表すか、どのFK方式にするかは確定しません。

### 代替案

| 候補 | 位置づけ | 概要／Risk |
|---|---|---|
| Auth IDをdomain Userの主identityとして直接使用 | 非推奨 | Auth削除とdomain保持が強く結合し、再登録やtombstoneの境界が難しい |
| stable domain User＋nullable unique Auth mapping | 今回の推奨案 | Auth削除時にmappingを切り離しながらdomain Userを保持できる。物理表現は未確定 |
| 独立Auth mapping relation | 将来候補 | multi-identity、複数provider、mapping履歴が必要になった場合に再検討する。現時点ではrelationと運用責務が増える |

### 推奨案の利点

- Auth削除とdomain User tombstone保持を別々に扱えます。
- Auth providerのidentity寿命を、作品やAuditの寿命へ直接伝播させません。
- Auth mappingが存在しない状態を表しながら、domain Userと作品・Membershipの整合を維持できます。
- 一つのAuth identityが複数のdomain Userへ対応する状態を一意性で防ぐ候補にできます。
- 最小βでは独立mapping relationの追加責務を前提にせず、将来必要になった場合だけ再検討できます。
- 将来の再登録で、過去のUserを誤って別人へ渡すAccount takeover Riskを抑えられます。

### Security／Privacy／運用Risk

- unique境界が壊れると、一つのAuth identityが複数のdomain Userを名乗り得ます。一意性とread時のfail-closedが必要です。
- Auth削除時にmappingを正しく切り離せないと、tombstoneのPII最小化を損ないます。
- nullableなmappingが欠落している場合、そのdomain Userを現在のLogin identityとして自動選択せず、readを拒否する必要があります。
- 将来multi-identity、複数provider、mapping履歴が必要になった場合、今回の最小mapping境界だけでは責務が不足する可能性があります。
- Auth identityの再利用やEmail一致を本人確認の代わりにすると、過去の作品・Membershipを別人へ渡すおそれがあります。
- FK削除動作を誤ると、無条件cascadeまたは孤児記録を生みます。
- Auth user削除後も既発行JWTが期限まで有効な場合があるため、即時Session失効の実装は別途検証が必要です。

### 今回確定しないこと

- 物理table／field名
- mappingをdomain User内のfieldまたは独立relationのどちらで表すか
- FK delete action
- relink時の本人確認方法
- tombstoneへ保持する内容と期間
- Account再登録transition
- multi-identity、複数provider、mapping履歴を導入する条件

### 承認後に可能になる次工程

物理名やSQLをまだ決めずに、stable domain User、nullable unique mapping、tombstoneの責務と、mapping欠落・Auth削除・再登録を含むfixture要件をtechnical designへ落とせます。独立mapping relationは将来要件が生じた場合の比較候補として残します。

### 正本根拠のfile:line

- `docs/00-governance/decisions-and-changes.md:52` — `DEC-036`のAuth削除、tombstone、無条件cascade禁止を記録しています。
- `docs/03-architecture/data-model.md:235` — Login／Session失効とdomain User保持を分離し、具体的保持条件を未確定としています。
- `docs/03-architecture/access-privacy-security.md:217` — Auth identity削除後もdomain Userを最小化して保持する境界です。

### 必要な公式技術根拠の直接URL

- [Supabase: Managing User Data](https://supabase.com/docs/guides/auth/managing-user-data)
- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)

## 判断2：Current Membershipとhistory

### 判断すること

現在の参加状態と過去の参加履歴を、同じ認可証拠として扱うか、別の責務として分けるかを選びます。

### 非技術者向けの一文説明

「今このGroupを読めるか」と「以前いつ参加していたか」を混ぜず、今の答えを一つにする判断です。

### 推奨案

- User／Groupごとに現在Membershipを一件だけ持ちます。
- history／Auditは別責務とし、現在のauthorization queryから分離します。
- 最小βでは、append-onlyの複数currentやeffective-datedの複数rowを採用しません。

### 代替案

| 候補 | 再参加・履歴 | 同時更新 | 実装複雑性 |
|---|---|---|---|
| current一件＋別history | currentを更新し、出来事を別記録へ残す | 一件の競合として扱いやすい | 最も低い |
| append-only＋current marker | 過去は自然に残る | markerの唯一性と同時追加の競合が難しい | 中〜高 |
| effective-dated複数row | 時間範囲を詳しく表せる | 範囲の重なりや時計境界を防ぐ必要がある | 高い |

### 推奨案の利点

- RLSが参照する「現在」を一件へ絞れます。
- 再参加の詳細を後で決めても、authorization queryへ全履歴を混ぜずに済みます。
- Auditの完全性と現在のread可否を別々にtestできます。
- 最小βで時間範囲やcurrent markerの複雑な競合を導入せずに済みます。

### Security／Privacy／運用Risk

- current更新とhistory記録が分離して失敗すると、現在状態と監査証跡が食い違うおそれがあります。
- historyをauthorizationに混ぜると、過去のactive記録が現在の許可として誤用され得ます。
- 再参加transitionを決めずに実装すると、過去の非active記録の再利用や上書きで履歴を失うおそれがあります。
- history／Auditの保持期間が長すぎるとPrivacy Risk、短すぎると修復・調査Riskになります。

### 今回確定しないこと

- 物理relation名
- 完全なstatus vocabulary
- 再参加transition
- history event schema
- retention

### 承認後に可能になる次工程

currentとhistory／Auditを別責務にした最小relation graphと、同時更新・再参加・記録失敗を扱うtechnical designを比較できます。

### 正本根拠のfile:line

- `docs/03-architecture/data-model.md:236` — User／Groupごとに一つの現在Membershipを持ち、履歴／Auditを分離します。
- `docs/03-architecture/access-privacy-security.md:218` — authorization evidenceとhistoryの責務分離を定めています。
- `docs/06-delivery/milestones-and-work-packages.md:122` — `DEC-036` checkpointとして同じ境界を記録しています。

### 必要な公式技術根拠の直接URL

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)

## 判断3：Duplicate／contradictionの二層防御

### 判断すること

正常なwriteで重複を防ぐ仕組みと、既存破損があってもreadを許可しない仕組みを、両方持つかを選びます。

### 非技術者向けの一文説明

入口で二重登録を止め、万一すでに壊れていても出口で秘密を見せない二重ロックです。

### 推奨案

- 正常writeではUser／Groupのcurrent Membership重複を作れない一意性を要求します。
- readでも「該当するcurrent evidenceが正確に一件で、その一件だけがexact active」を要求します。
- constraintだけ、または単純な`EXISTS(active)`型の確認だけへ依存しません。
- duplicate activeとactive＋nonactive contradictionはいずれもfail-closedにします。

ここでの`exact-one`は安全条件の説明であり、SQL fragmentではありません。

### 代替案

| 候補 | 正常write | 既存破損時 | 評価 |
|---|---|---|---|
| write constraintだけ | 重複を防ぎやすい | constraint外の破損をreadが信頼する | 防御不足 |
| read EXISTSだけ | write破損を防がない | activeが一件でもあると矛盾を見落とし得る | fail-open Risk |
| write constraint＋read exact-one | 正常時の重複を防ぐ | duplicate／contradictionを拒否する | 推奨 |

### 推奨案の利点

- 通常運用の誤writeと、移行・障害・予期しない破損を別々に防げます。
- 一意性があるはずという期待だけでPrivate dataを開きません。
- `active`と非activeが同時に見つかる矛盾を、自動選択せず拒否できます。
- 修復されるまでcross-Group readを許可しない安全側の動作になります。

### Security／Privacy／運用Risk

- exact-one判定を誤ると、正常なMemberまで拒否する可用性Riskがあります。
- constraintとread条件が別々に変更されると、安全条件がずれるおそれがあります。
- 単純な`EXISTS(active)`は、activeとnonactiveの矛盾rowが同居してもactiveを見つけて許可し得ます。
- 破損を自動修復すると、どちらを正しい現在状態とするかを技術が勝手に決めるRiskがあります。

### 今回確定しないこと

- constraint／index名
- corruption fixture方式
- 修復者、UI、通知、自動修復

### 承認後に可能になる次工程

一意性とread防御を別のacceptance conditionとして設計し、Production constraintを弱めない隔離fixture方式を検討できます。

### 正本根拠のfile:line

- `docs/03-architecture/data-model.md:237` — 重複・矛盾を自動選択せず、readをfail-closedにします。
- `docs/03-architecture/access-privacy-security.md:219` — exact activeだけを許可し、duplicate／contradictionを拒否します。
- `docs/03-architecture/access-privacy-security.md:220` — 修復まで拒否し、修復はAudit可能にする境界です。

### 必要な公式技術根拠の直接URL

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)

## 判断4：Minimum Group-read RLS topology

### 判断すること

Group readの許可判定をRLS policy内へ直接書くか、非公開helperへまとめるか、認可専用projection relationを増やすかを選びます。

### 非技術者向けの一文説明

Databaseの門番がMembershipを確認する道筋を、漏えいしにくく、壊れにくく、一か所でtestしやすい形にする判断です。

### 推奨案

- Data APIへexposeしないschemaに置くboolean authorization helperを第一候補にします。
- helperはcallerからUser IDを受けず、認証identityを内部で解決します。
- 入力候補はtarget Groupだけとし、boolean以外の情報を返しません。
- helperはexact-one current Membershipを要求します。
- direct policy queryは、単一relationで安全性とrecursion回避を証明できる場合の代替候補です。
- authorization projection relationは、最小βには責務と同期点が増えすぎるため非推奨です。

helper topologyの推奨は、`SECURITY DEFINER`を自動承認する意味ではありません。`SECURITY INVOKER`を安全な初期候補として比較します。internal relationへの権限やRLS recursionのために`DEFINER`が必要なら、別のSecurity Reviewを必要とします。

`DEFINER`候補には、fixedまたはempty `search_path`、relationの完全修飾、owner／`BYPASSRLS`監査、`PUBLIC EXECUTE`取消、`authenticated`への最小`EXECUTE`、boolean以外を返さないこと、helper自体のcross-Group testを必須条件とします。これは条件列挙であり、設定を承認・実装するものではありません。

### 代替案

| 候補 | fail-closed／矛盾 | recursion | performance／index依存 | 保守・test | exposed schema／BOLA |
|---|---|---|---|---|---|
| A. policy内direct exact-one query | exact-oneなら安全候補。単純EXISTSは不可 | 対象relation間のpolicy参照で発生し得る | Membership探索に適切なindexが必要 | policyごとに重複しやすい | target Group拘束を各policyで証明する必要 |
| B. non-exposed boolean helper | 一か所でexact-oneを強制しやすい | helperの実行権限と参照先次第 | 同じくindex依存だが計測点をまとめやすい | 単体・cross-Group testを集中できる | 非公開境界、caller User IDなし、boolean限定で耐性を高めやすい |
| C. authorization projection relation | projection自体が正確なら高速候補 | read経路は単純化し得る | 同期・更新indexが増える | stale状態のtestと運用が必要 | 古いprojectionが越境許可を残すRisk |

### 推奨案の利点

- exact-one、Auth mapping、tombstone確認を一つのboolean境界へまとめられます。
- 各policyで微妙に異なるMembership条件が複製されるRiskを減らせます。
- Group名、Membership状態、拒否理由を返さないAPIにできます。
- helper単体のcross-Group／BOLA（object ID差替えによる越境アクセス）testを設けやすくなります。

### Security／Privacy／運用Risk

- `DEFINER`を安易に使うと、callerより強い権限やRLS bypassを持つおそれがあります。
- `search_path`やrelation参照が曖昧だと、意図しないobjectを実行・参照するRiskがあります。
- functionは初期状態で`PUBLIC`実行可能になり得るため、helperの権限を明示的に狭める必要があります。
- ownerまたは`BYPASSRLS` roleがRLSを回避する挙動を監査しないと、testと実運用が一致しません。
- direct queryでもhelperでも、target Groupとの結合を誤ればcross-Group／BOLAになります。
- indexが不足するとGroup readごとのMembership判定が遅くなりますが、index候補は実測前に確定しません。

### 今回確定しないこと

- function名
- SQL
- owner role
- `DEFINER`／`INVOKER`の最終選択
- policy名
- index

### 承認後に可能になる次工程

同じnegative matrixをAとBの候補へ当て、権限、recursion、query plan、cross-Group動作をlocal DB test harnessで比較するtechnical designへ進めます。Cは新しい必要性が示された場合だけ再評価します。

### 正本根拠のfile:line

- `docs/03-architecture/access-privacy-security.md:41` — Private row readはRLS必須、relationをDB側で検証し、actual RLSは`NOT READY`です。
- `docs/03-architecture/technical-decisions-and-boundaries.md:107` — Group／Membership／resource relationをDB側で確認する責務です。
- `docs/03-architecture/technical-decisions-and-boundaries.md:110` — RLSとServer functionのnegative integration testを要求しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:111` — SQL、policy名、function名、`DEFINER`／`INVOKER`は後続選定です。

### 必要な公式技術根拠の直接URL

- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase: Database Functions](https://supabase.com/docs/guides/database/functions)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL: CREATE FUNCTION](https://www.postgresql.org/docs/current/sql-createfunction.html)

## 判断5：Grants／exposed schema

### 判断すること

`anon`、`authenticated`、`service role`、`PUBLIC`へ何を見せるかと、Data APIへ直接exposeする範囲を選びます。

### 非技術者向けの一文説明

門番の判定以前に、「誰がどの入口の鍵を持つか」を必要最小限にする判断です。

### 推奨案

- `anon`はPrivate Group関連Dataへの権限を持ちません。
- `authenticated`はRLSで保護されたGroup readに必要な最小権限だけを持ちます。
- domain User、current Membership、history、Audit、helperはData APIから直接見えないinternal境界の候補にします。
- helper採用時だけ、`authenticated`へ必要最小の`EXECUTE`を候補にします。
- `PUBLIC`へPrivate table権限やhelper `EXECUTE`を許可しません。
- `service role`をMobileへ置かず、通常readやNOT_FOUND mappingにも使いません。
- table grantとRLSを別々にtestします。

### 代替案

| 候補 | 利点 | Risk |
|---|---|---|
| 現在のAPI exposed schema内で最小grantとRLS | 構成が少ない | internal relationやhelperを誤ってexposeしやすい |
| dedicated API schema＋internal schema | API surfaceを明示しやすい | schema運用とgrant設計が増える |
| service role経由の通常read | RLS制約を回避しやすい | Mobile漏えいと存在確認によるmetadata leakが重大 |

### 推奨案の利点

- RLSの誤設定だけでinternal relationが直接読める状態を避けやすくなります。
- `anon`、`PUBLIC`、`authenticated`の役割を分けてtestできます。
- helperの存在をData APIの一般的な探索面から遠ざけられます。
- service role漏えいによる全権accessのRiskをMobileから除外します。

### Security／Privacy／運用Risk

- grantが広すぎれば、RLSを有効にしたつもりでも別operationや別objectが露出し得ます。
- RLSが正しくても、helperの`EXECUTE`が`PUBLIC`に残れば直接呼出し面が増えます。
- internal境界へ移しただけで安全とは限らず、owner、grant、function権限を継続監査する必要があります。
- dedicated API schemaは安全性を説明しやすい一方、設定漏れと運用負荷が増えます。

### 今回確定しないこと

- schema名
- role／grant文
- 現在のpublic schemaを維持するかdedicated API schemaへ移すか
- Server service-role境界

### 承認後に可能になる次工程

Data APIで必要な最小Group read surfaceとinternal relation一覧を作り、grant testとRLS testを分離した検証計画へ進めます。

### 正本根拠のfile:line

- `docs/03-architecture/access-privacy-security.md:39` — exposed schemaでRLSを使い、service roleをMobileへ置かない境界です。
- `docs/03-architecture/technical-decisions-and-boundaries.md:109` — Mobile service role禁止と存在情報を漏らさない責務です。
- `supabase/config.toml:13` — 現行local scaffoldのAPI exposed schema設定です。これは本briefで変更しません。

### 必要な公式技術根拠の直接URL

- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase: Database Functions](https://supabase.com/docs/guides/database/functions)

## 判断6：Metadata-free denial

### 判断すること

Databaseの拒否結果と、App／ServerがUserへ返す共通NOT_FOUNDを、どの境界で担当するかを選びます。

### 非技術者向けの一文説明

「存在するが見せられない」と「そもそも存在しない」を外から見分けられないようにする判断です。

### 推奨案

- Database／RLSはunauthorizedとnonexistentの両方を0 rowとして扱います。
- App／Server境界は0 rowを共通のmetadata-freeな`NOT_FOUND`へ変換します。
- 拒否後にservice roleなどでresource存在確認queryを実行しません。
- helperはGroup名、Membership状態、拒否理由、存在情報を返しません。
- 内部監視ではauthorization denialとDB障害を区別できるようにしますが、外部responseへ漏らしません。

### 代替案

| 候補 | 外部結果 | Risk |
|---|---|---|
| RLS 0 row＋App／Server共通NOT_FOUND | 同一 | 推奨。境界ごとの責務testが必要 |
| 拒否後にprivileged存在確認 | 理由を分けられる | 存在、削除状態、Group帰属を漏らし得る |
| helperが拒否理由を返す | 内部debugが容易 | Data APIやlog経由でmetadataを漏らしやすい |

### 推奨案の利点

- object IDを順番に試してPrivate Groupの存在を探る攻撃を難しくします。
- RLSのrow可視性と、Appの外部contractを別々に検証できます。
- privilegedな確認queryを通常read pathから除外できます。
- 内部運用に必要な障害識別と、Userへ返す最小情報を両立できます。

### Security／Privacy／運用Risk

- 0 rowをDB障害と同じ扱いにすると、障害を見逃すRiskがあります。内部観測では分離が必要です。
- response本文だけ同じでも、status、timing、log相関が異なると存在を推測されるおそれがあります。
- service roleによる二次確認は、正しくredactしても実装分岐や監視情報から漏れるRiskを増やします。
- helperがboolean以外を返すと、Membership状態やGroup存在が新しいside channelになります。

### 今回確定しないこと

- HTTP status
- response field名
- internal error code
- monitoring provider

### 承認後に可能になる次工程

RLSの0-row contractとApp／Serverの共通denial contractを別testにし、timingやlogを含む外部同一性の確認方法を設計できます。

### 正本根拠のfile:line

- `docs/00-governance/decisions-and-changes.md:48` — `DEC-032`はunauthorized／nonexistentを同一のmetadata-freeな`NOT_FOUND`へ写像します。
- `docs/03-architecture/access-privacy-security.md:90` — `PER-031`のexact activeと共通denial境界です。
- `docs/03-architecture/access-privacy-security.md:124` — denialで存在、種類、Group帰属、Membership状態を漏らさない責務です。

### 必要な公式技術根拠の直接URL

- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)

## 判断7：Minimum negative-test matrix

### 判断すること

将来のRLS／helper／App denialが、許可すべき一件だけを許可し、越境・破損・不存在をすべて拒否するための最小test条件を選びます。

### 非技術者向けの一文説明

正しいMemberで成功する確認だけでなく、悪いIDや壊れたMembershipでも秘密が開かないことを試す一覧です。

### 推奨案

将来のfixture／test caseには最低限、次を含めます。

- unauthenticated
- nonmember
- other-Group active Member
- target-Group exact active Member
- inactive／unknown
- missing Membership
- duplicate active
- active＋nonactive contradiction
- missing／deleted Group
- object ID差替え
- nonexistent target
- Auth mapping欠落
- tombstoned User
- Auth削除後の未失効JWT
- cross-Group helper misuse
- `anon`／`PUBLIC`によるhelper直接呼出し
- unauthorizedとnonexistentの同一外部結果

duplicate／contradiction fixtureには、Production constraintを弱めず、隔離されたTest方法が必要です。

### 代替案

| 候補 | Coverage | Risk |
|---|---|---|
| happy path＋nonmemberだけ | 最小 | 破損、Auth欠落、cross-Group、外部同一性を見逃す |
| RLSだけのnegative test | DB row可視性 | App denial、grant、helper直接呼出しを見逃す |
| 上記matrixをgrant／RLS／helper／Appへ分ける | 多層 | fixtureと実行環境の準備が必要だが推奨 |

### 推奨案の利点

- 単純EXISTSでは見えないduplicate／contradictionのfail-openを検出できます。
- target Groupとother Groupの取違えを明示的に検査できます。
- RLSが0 rowでも、Appが存在情報を漏らしていないか確認できます。
- Auth削除直後のJWTという、通常のUser削除fixtureだけでは見えないSession Riskを扱えます。

### Security／Privacy／運用Risk

- Production constraintを一時的に弱めるfixtureは、検証方法が本番設定へ流入するRiskがあります。
- local contractだけでは実Databaseのgrant、RLS、owner、`BYPASSRLS`、recursionを観測できません。
- service-role接続だけでtestすると、通常UserのRLS挙動を誤って合格扱いし得ます。
- unauthorizedとnonexistentの同一性は、Database結果だけでなく外部responseまで確認しなければ不十分です。

### 今回確定しないこと

- fixtureの物理形式
- pgTAPまたは別harnessの最終選択
- corruption状態を隔離して作る方法
- HTTP statusやresponse field
- CI／stagingの実行環境

### 承認後に可能になる次工程

新しい正式Test IDを作らずに、各caseがgrant、RLS、helper、Appのどの境界を検証するかをtechnical test plan候補へ整理できます。

### 正本根拠のfile:line

- `docs/04-verification/acceptance-accessibility-traceability.md:47` — 既存`TST-004`はGroup／Post／ZINE／Private Assetのlocal read contractです。
- `docs/04-verification/acceptance-accessibility-traceability.md:62` — dependency-free local contractはactual Supabase／RLS integrationの代替ではありません。
- `docs/04-verification/acceptance-accessibility-traceability.md:172` — `DEC-036`境界の検証対象と未実装範囲を記録しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:110` — RLSとServer functionのnegative integration testが必要です。

### 必要な公式技術根拠の直接URL

- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase: Managing User Data](https://supabase.com/docs/guides/auth/managing-user-data)

## 判断8：Additive first-migration boundary

### 判断すること

初回のDatabase変更を追加中心で段階化し、どの環境へどの承認後に進めるかを選びます。

### 非技術者向けの一文説明

最初から既存Dataを壊す変更をせず、小さく追加してlocalで確かめ、人が承認した隔離環境へだけ進める判断です。

### 推奨案

- 初回はadditive onlyとし、destructive drop／renameを行いません。
- relation準備、identity／FK／uniqueness、helper hardening、RLS default-deny、最小grantを段階化する候補とします。
- synthetic dataでnegative matrixを検証します。
- local検証後だけ、人間承認済みisolated stagingへ進みます。
- environmentごとにmigration適用の人間承認を得ます。
- data loss Riskがある場合、無理なdown migrationよりforward-fixを優先します。

この並びは段階の候補であり、具体的な適用順序やmigrationを確定するものではありません。

### 代替案

| 候補 | 利点 | Risk |
|---|---|---|
| 一括migration | 作業回数が少ない | 原因切分け、rollback、承認範囲が大きい |
| destructiveな置換から開始 | 最終形へ早い | data lossと復旧不能Riskが高い |
| additiveで段階化 | 各防御を検証しやすい | 移行途中のdefault-denyと互換性を計画する必要がある |

### 推奨案の利点

- 既存Dataやlocal scaffoldを初回から破壊しません。
- identity、一意性、helper、RLS、grantを段階ごとに止めて確認できます。
- synthetic fixtureでPrivate dataを外部環境へ持ち出さずに検証できます。
- staging、productionを自動的に連続適用せず、人間承認を環境ごとに置けます。

### Security／Privacy／運用Risk

- constraint導入前に既存矛盾を確認しないと、適用失敗または誤修復につながります。
- RLSとgrantを同時に広く変更すると、どの防御が失敗したか分かりにくくなります。
- default-denyを外す一時手順は漏えいRiskがあるため候補にしません。
- down migrationでDataを失うなら、元へ戻すことより安全なforward-fixを選ぶ条件が必要です。
- isolated stagingでもAccount、Project、Backup、Secret、接続は別の人間承認が必要です。

### 今回確定しないこと

- migration file
- SQL
- 具体的適用順序
- rollback command
- staging account／Project
- Backup／restore command

### 承認後に可能になる次工程

各段階の停止条件、synthetic fixture、local pass条件、stagingへ進めない条件を、実装前technical planとして比較できます。外部接続やmigration適用は、さらに別の人間承認が必要です。

### 正本根拠のfile:line

- `docs/05-operations/recovery-migrations-rollbacks.md:109` — schema／RLS変更をGit管理migrationに限定します。
- `docs/05-operations/recovery-migrations-rollbacks.md:111` — synthetic local検証後に承認済みisolated stagingへ進む境界です。
- `docs/05-operations/recovery-migrations-rollbacks.md:112` — environmentごとの人間承認と初回destructive drop／rename禁止です。
- `docs/05-operations/recovery-migrations-rollbacks.md:129` — 安全なdown migrationがない場合はforward-fixを選びます。
- `docs/03-architecture/technical-decisions-and-boundaries.md:137` — migration適用を環境ごとの人間承認に分けます。

### 必要な公式技術根拠の直接URL

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)

## 未確定のProduct判断

本briefの技術推奨で、次を確定しません。

- tombstoneの保持内容・期間、完全削除、Backup消去、法務・Privacy条件
- 完全なMembership status vocabulary、再参加、保持期間、復旧期限・手順
- Member除外／Group削除と既存Post／Assetの扱い
- Solo Workspaceの全体仕様、Completion詳細、Public／Videoの有効化

## 未確定の技術判断

- 物理relation／field／constraint／indexの名前と形
- Auth mappingのFK delete action、relink本人確認、再登録transition
- helperの`INVOKER`／`DEFINER`最終選択、owner、search path、policy構成
- API exposed schema構成、具体的grant、Server service-role境界
- corruption fixtureとDB test harness
- migration file、SQL、適用順序、rollback／forward-fixの具体条件

## 維持するGateと禁止境界

- actual RLSは`NOT READY`です。
- M2／M5は未合格です。
- Video／PublicはOFFです。
- `M4-DS-04`はHOLD／unpassed、`M4-DS-05`は未開始です。
- Solo WorkspaceはPROVISIONALです。
- `TST-034`は`DEC-035`の最小境界だけ承認済みで、詳細と実装は未確定です。
- `DEC-012`は`PROVISIONAL / EXPERT REVIEW`です。
- `RSK-016`を維持し、Member除外／Group削除featureはOFFです。
- 未確定Product判断を技術判断で確定しません。
- schema、table、field、constraint、index、SQL、migration、RLS policy、function、pgTAPをこの文書で作成・確定しません。
- Supabase account／Project／Database／API接続、Login、Secret、外部書込み、Docker／CLI runtime実行を承認しません。

Gateの正本根拠：`docs/06-delivery/milestones-and-work-packages.md:99`、`docs/06-delivery/milestones-and-work-packages.md:117`、`docs/06-delivery/milestones-and-work-packages.md:123`、`docs/project/PROJECT_STATE.md:9`。

## Product Owner回答template

### 一括承認

「8件すべて推奨案を承認する」

### 個別修正

- 判断番号
- 修正内容
- 理由または守りたい境界
