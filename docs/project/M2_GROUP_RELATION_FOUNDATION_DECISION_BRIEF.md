# Group relation foundation technical decision brief

**Status:** PARTIALLY APPROVED INPUT / DECISIONS 1-6 RECORDED AS DEC-038 / DOCKER OPERATIONS SEPARATELY GATED / NOT SOURCE OF TRUTH

**Authority:** このbriefは承認済み入力の説明資料であり、正本ではありません

**Audience:** Product Owner

**Official-source confirmation date:** 2026-08-08

この文書は正式Decisionではなく、正式Work packageでもありません。判断1〜6の正式記録は`DEC-038`であり、本briefはそれを置き換えません。schema／SQL／migration／RLS実装開始の承認ではなく、Dockerのinstall／起動／image download承認でも、Supabase接続承認でもありません。`DEC-038`は既存の`DEC-035`、`DEC-036`、`DEC-037`を変更・拡張しません。

actual RLSは`NOT READY`、M2はunpassedのままです。本briefは、relation foundation（User、Group、Membershipの関係をDatabaseへ置く最初の土台）を実装する前に必要な6技術判断と、別承認にするDocker-compatible local runtime境界を説明するだけです。

## 2026-08-08の承認・確認記録

Product Owner承認原文：`判断1〜6の推奨案を承認する。`

判断1〜6は`DEC-038`として記録済みです。判断1〜6の下記推奨本文は、開始時HEAD `48510bb6fa2ac8c3e298e99629a1b88d2a6b8036`から変更していません。

DockerについてのProduct Owner回答原文：`Dockerについてはinstalled-stateの読み取り専用確認だけを承認する。install、起動、image download、local container／volume作成は承認しない。`

- 承認済みで完了：installed-stateの読み取り専用確認だけ。
- 読み取り結果：Docker CLI、Docker Desktop実行ファイル、bundled CLI、Docker service／process／登録済みアプリは未検出。WSL commandは存在し、WSL詳細状態は権限制限で未確認。
- 解釈：Dockerは未インストールの可能性が高いが、未検出だけで未インストールとは断定しない。
- 未承認・未実行：権限昇格、install、起動、image download、local container／volume作成、cleanup。
- 判断7は`DEC-038`へ含めません。Docker-compatible runtimeが利用可能になるまでrelation-foundation実装を開始しません。次の判断はDocker install可否であり、install、起動、image download、container作成は引き続き個別承認です。

## 短い用語説明

- **relation**：Database内で同じ種類の記録をまとめ、その間の関係を守る入れ物です。
- **physical ID**：Databaseが一つの記録を重複なく識別する実際の値です。
- **UUID**：推測しにくい大きな識別値を作る標準方式です。
- **identity／bigint**：Databaseが1、2、3のような連番を自動発行する方式です。
- **domain User**：Login基盤とは別に、作品、Membership、Auditとの関係を長期保持する7bam側のUser記録です。
- **Auth mapping**：Login基盤のAuth identityとdomain Userの対応関係です。
- **FK（外部キー）**：一方の記録が、存在する別の記録だけを参照するようDatabaseが守る仕組みです。
- **tombstone**：削除済みUserとの整合を保つため、個人情報を最小化して残す記録です。
- **fail-closed**：欠落、矛盾、未知の状態では許可せず、安全側へ拒否する考え方です。
- **Docker image**：local serviceを同じ構成で起動するためにdownloadする実行環境のひな型です。
- **container／volume**：imageから作る一時的な実行単位と、停止後もlocal dataを残せるdisk領域です。

## このbriefが守る前提

- User、Group、Membershipのidentityはopaqueとし、Email、件数、作成順を値から推測しにくくします。
- Auth IDをdomain Userの主identityとして直接使いません。
- current MembershipはUser／Groupの組合せごとに一件だけです。User単独をuniqueにせず、一つのUserが複数Groupへ所属できる境界を維持します。
- statusをunique keyへ含めて複数のcurrent候補を許す案は推奨しません。
- 正確にactiveなcurrent Membershipだけをauthorizationへ使い、missing、unknown、inactive、duplicate、contradictionは拒否します。
- domain User、Membership、Group、作品、AuditをAuth削除から無条件cascade物理削除しません。
- `SECURITY DEFINER`、RLS policy、grant、helperは今回のfoundation実装範囲に含めません。service roleをMobileへ置きません。
- executable SQL、migration、function、RLS policy、command scriptは作りません。

## Repository preflight evidence

| 確認項目 | 現在の結果 |
|---|---|
| Supabase CLI | `package.json:18`で`2.111.0`が既存dev dependency。新規installは不要候補 |
| Supabase client SDK | `tests/repository.test.mjs:38`〜`44`が`@supabase/supabase-js`不在を守っている |
| local project identity | `supabase/config.toml:5`はlocal project ID `7bam` |
| local ports | `supabase/config.toml:10`、`35`、`37`、`47`等にlocal portが定義済み |
| remote／Secret guard | `tests/repository.test.mjs:47`〜`95`がremote操作、project ref、非loopback host、Secret直書きを拒否 |
| schema／test実体 | `tests/repository.test.mjs:98`〜`112`がSQL、migration、seed、DB test、Functionの不存在を確認 |
| local Membership contract | `src/auth/inviteClaim.ts:247`〜`279`がidentity／User・Group relation重複を拒否し、active Membershipを一件作るlocal contract |
| local authorization contract | `src/auth/inviteCreationAuthorization.ts:78`〜`87`がMembership exact-oneとexact activeを要求 |
| actual DB／RLS | 未実装・未検証。local contract合格はactual RLSの証明ではない |

`package-lock.json`全体のdependency記録も確認し、既存Supabase CLIは固定されていますが、`@supabase/supabase-js`はありません。Docker、Database、Supabase CLI runtimeは今回実行していません。

## 推奨一覧

| 判断 | 推奨案 | 主な理由 |
|---|---|---|
| 1. physical ID type | PostgreSQL 17のrandom UUID v4をDatabaseが発行 | Mobileから件数や作成順を推測しにくく、分散生成の衝突Riskも小さい |
| 2. Auth mapping配置 | 最小βはdomain User relation内のnullable unique mapping | DEC-037と一致し、現在不要なmulti-identity relationを増やさない |
| 3. Auth削除detach | 明示Server workflow＋`SET NULL`相当の防御 | JWT残存、中途失敗、直接削除の両方へ備える |
| 4. FK delete action | Membership→User／Groupは`RESTRICT`、Auth mapping→Authは`SET NULL`相当 | domain dataの連鎖削除を防ぎ、Authだけ切り離せる |
| 5. current status | current relationに最小active／nonactive marker | 完全なProduct status語彙を先に物理固定しない |
| 6. local DB test／guard | 既存CLI＋pgTAP第一候補＋強制local guard | structural testにclient SDKを増やさず、remote誤実行を先に止める |
| 7. Docker境界 | installed-state確認からcleanupまでを個別承認 | install、起動、network、disk、費用条件を一括承認にしない |

判断7の推奨はDocker運用の説明として残しますが、正式Decisionへは含めません。2026-08-08に実施済みなのはinstalled-stateの読み取り専用確認だけであり、結果と未承認範囲は本brief冒頭の承認・確認記録を参照します。

## 判断1：physical ID type

### 1. 判断すること

User、Group、MembershipをDatabase内外で識別するphysical IDの型、発行責任、衝突時の扱いを選びます。

### 2. 非技術者向け一文説明

連番の会員番号ではなく、外から人数や作成順を読み取りにくい「意味を持たない整理番号」を選ぶ判断です。

### 3. 推奨案

- User、Group、Membershipのphysical IDは、PostgreSQL 17がnativeに扱えるrandom UUID v4を第一候補とします。
- Production相当ではDatabaseが生成責任を持ち、Mobileが任意のdomain identityを決める境界にしません。
- primary identityの一意性で、万一の衝突を黙って上書きせずwrite失敗として扱います。
- local testでは既知のUUIDをfixtureとして注入できるtest seamを用意できますが、Production生成責任は変えません。
- Auth identityがUUIDであっても、domain User UUIDとは別の値・別の責務にします。

### 4. 代替案の比較

| 候補 | opaque性／推測耐性 | 生成・衝突 | migration／test | 評価 |
|---|---|---|---|---|
| random UUID v4 | 件数・作成順を値から推測しにくい | Database生成＋一意性で拒否 | PostgreSQL 17 native。固定fixtureも作りやすい | 推奨 |
| identity／bigint連番 | 小さくindex効率がよく、Database生成が単純 | 一つのDatabase内では扱いやすい | Mobileへ露出すると件数・作成順を推測しやすい | 非推奨 |
| time-ordered UUID | 一部のindex localityに利点候補 | 時刻成分を含む方式がある | 作成時刻・順序を推測され得る。PostgreSQL 17の標準generatorはv4 | 今回非推奨 |
| 任意文字列ID | formatを自由にできる | generatorとvalidationを独自管理 | 移行・衝突・長さ・比較規則が増える | 不要 |

### 5. 推奨案の利点

- MobileへIDが渡ってもUser数、Group数、Membership作成順を直接推測しにくくなります。
- Auth IDとdomain User IDの偶然の型一致を、identity同一視の理由にしません。
- PostgreSQL 17のnative型とrandom generatorを利用でき、独自ID libraryを増やさずに済みます。
- 複数環境やfixtureで作ったIDも衝突しにくく、localからstagingへ進む将来のmigration比較が単純になります。

### 6. Security／Privacy／運用Risk

- UUIDは秘密鍵ではありません。IDを知っていることをauthorization evidenceにしてはいけません。
- UUID v4でも衝突確率はゼロではないため、一意性違反を安全に失敗させる必要があります。
- Database外生成を無制限に許すと、悪意ある値や別recordのなりすましを受け入れるRiskがあります。
- random IDは連番よりindex localityが低い可能性がありますが、未測定の性能を理由にPrivacy境界を弱めません。

### 7. 今回確定しないこと

- relation名、field名、constraint名、index
- UUID生成を呼ぶ具体的SQL
- APIがIDを返す範囲
- 将来の性能測定値とindex調整
- 既存Dataのbackfill手順

### 8. 承認後に可能になる次工程

UUID v4を前提とする最小relation graph、生成責任、固定fixture、衝突negative caseを、まだSQLを書かずにfoundation implementation planへ落とせます。

### 9. 正本根拠のfile:line

- `docs/03-architecture/data-model.md:31`〜`36` — User、Group、Membershipを別Entityとして定義しています。
- `docs/03-architecture/data-model.md:243` — Auth identityとは別のstableでopaqueなdomain User identityを要求しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:146` — Auth ID直接使用を採用せず、物理field／relation／FKを後続判断としています。
- `docs/00-governance/decisions-and-changes.md:53` — `DEC-037`がopaque domain Userと物理identity未確定を記録しています。

### 10. 必要な公式一次資料URL

- [PostgreSQL 17: UUID Type](https://www.postgresql.org/docs/17/datatype-uuid.html)
- [PostgreSQL 17: UUID Functions](https://www.postgresql.org/docs/17/functions-uuid.html)
- [PostgreSQL 17: Identity Columns](https://www.postgresql.org/docs/17/ddl-identity-columns.html)

## 判断2：nullable unique Auth mappingの物理配置

### 1. 判断すること

domain UserとAuth identityのnullable unique mappingを、domain User relation内へ置くか、独立relationへ分けるかを選びます。

### 2. 非技術者向け一文説明

7bamのUser記録に「現在のLogin先」を一つだけ直接メモするか、別の対応表を作るかの判断です。

### 3. 推奨案

- 最小βでは、domain User relation内にnullable unique Auth mappingを置く候補を採用します。
- mappingが空なら、そのdomain Userを現在Login中のUserとして選ばずfail-closedにします。
- 一つのAuth identityが複数domain Userへ対応する状態を許しません。
- tombstoneではmappingを空にし、Auth IDやEmail一致だけで自動relinkしません。
- 独立Auth mapping relationは、multi-identity、複数provider、mapping履歴が実際に必要になった時の将来候補に残します。

### 4. 代替案の比較

| 候補 | 最小β | 将来拡張 | Risk／評価 |
|---|---|---|---|
| domain User内のnullable unique mapping | 一つの現在Login先を少ないrelationで表せる | multi-identity時は再設計が必要 | DEC-037の最小推奨と一致。今回推奨 |
| 独立Auth mapping relation | 現時点ではrelation、grant、Audit、競合責務が増える | 複数provider、複数identity、履歴に強い | 将来要件発生時の候補 |
| Auth IDをdomain User主identityに直接使用 | Auth削除とdomain保持を分離しにくい | provider変更やrelinkが危険 | 非推奨 |

### 5. 推奨案の利点

- DEC-037のstable domain User＋nullable unique mappingを最小構成で物理化する方向になります。
- mapping欠落とtombstoneを明示でき、Auth削除後も作品、Membership、Auditのrelationを維持できます。
- 今は不要な複数mappingのcurrent選択や履歴競合を増やしません。
- 将来の独立relation化を禁止せず、必要条件をProduct／Security判断へ戻せます。

### 6. Security／Privacy／運用Risk

- nullable mappingをuniqueにしないと、一つのAuth identityが複数domain Userを名乗るAccount takeover Riskがあります。
- Email一致による自動relinkは、別人へ過去の作品やMembershipを渡すおそれがあります。
- domain User relationをData APIへ直接広くexposeすると、Auth mappingがPrivacy情報になります。exposureは今回決めず、DEC-037のinternal境界を維持します。
- 将来multi-identityが必要なのに一fieldへ詰め込むと、同じ問題を再発させます。その時点でcanonical reviewが必要です。

### 7. 今回確定しないこと

- relation名、field名、constraint名
- mappingのAPI exposure
- multi-identity、provider追加、mapping履歴の導入条件
- relink本人確認、再登録transition
- tombstone内容、保持期間、完全削除

### 8. 承認後に可能になる次工程

domain User内のnullable unique mappingを前提に、mappingあり／なし／重複／tombstoneのfoundation fixtureと、将来独立relationへ移る停止条件を設計できます。

### 9. 正本根拠のfile:line

- `docs/00-governance/decisions-and-changes.md:53` — `DEC-037`が最小βのnullable unique Auth mappingと独立relationの将来候補を記録しています。
- `docs/03-architecture/data-model.md:243`〜`246` — mappingの論理境界、duplicate／tombstone fail-closed、物理方式未確定を定めています。
- `docs/03-architecture/access-privacy-security.md:226` — mapping欠落、tombstone、duplicate／contradictionを拒否します。
- `docs/03-architecture/technical-decisions-and-boundaries.md:146` — Auth ID直接使用を採用していません。

### 10. 必要な公式一次資料URL

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [Supabase: User Management](https://supabase.com/docs/guides/auth/managing-user-data)

## 判断3：Auth削除時のdetach方式

### 1. 判断すること

Auth削除時にmappingをどう切り離し、既発行JWT、中途失敗、Audit、retry、recoveryをどう安全側へ扱うかを選びます。

### 2. 非技術者向け一文説明

Loginアカウントを消す時に、作品の持ち主まで消さず、古い合鍵が残っても中へ入れない順番を選ぶ判断です。

### 3. 推奨案

- 認証済みServer workflowが、対象domain Userを確定し、mapping detachと最小Auditを明示的に記録してからAuth削除を進める方式を第一防御にします。
- FKはAuth identity削除時の`SET NULL`相当を第二防御とし、管理画面等からAuthが直接削除されてもdomain Userへcascadeしないようにします。
- detach後はmapping欠落として全authorizationをfail-closedにするため、期限前のJWTが暗号学的に有効でも7bam domain Userへ解決できません。
- workflowはidempotentなretry対象とし、「detach済み・Auth削除未完了」「Auth削除済み・Audit完了待ち」等の中途状態を安全に再確認できる設計候補にします。
- Email一致だけで別Auth identityへ自動relinkしません。

### 4. 代替案の比較

| 候補 | 中途失敗／Audit | 直接Auth削除 | JWT残存 | 評価 |
|---|---|---|---|---|
| FKの`SET NULL`相当だけ | 自動detachはできるが意図・actor・retry理由が弱い | 守れる | mapping失効でdeny候補 | 単独では不足 |
| 明示Server detach後にAuth削除 | 順序、Audit、retryを管理しやすい | bypass時に弱い | detach先行ならdeny可能 | 第一防御 |
| 明示workflow＋`SET NULL`相当 | 通常経路と事故経路を両方守れる | safety netあり | mapping解決を閉じられる | 推奨 |
| Auth削除＋domain CASCADE | 単純に見える | 作品・Membership・Auditも失う | 7bam正本と矛盾 | 禁止 |

### 5. 推奨案の利点

- Domain dataの保持とLogin停止を分離しつつ、操作意図、actor、時刻、結果をAuditできます。
- Auth管理側とdomain側のどちらか一方が失敗しても、mapping detachを先に安全側へ倒せます。
- 同じrequestのretryで別Userへrelinkしたり、二重削除を成功扱いしたりするRiskを抑えられます。
- FK safety netにより、承認済みworkflowを通らないAuth削除でも無条件cascadeを防げます。

### 6. Security／Privacy／運用Risk

- Supabase公式ではAuth user削除後も既発行access tokenが有効期限まで残り得ます。Auth削除だけを即時失効の証明にできません。
- Server workflowとAuth削除は失敗点が複数あるため、idempotency、Audit、retry、手動recovery入口が必要です。
- mapping detach前にAuthだけ削除すると、JWT残存windowで古いmappingがauthorizationへ使われるRiskがあります。
- tombstone最小化と完全削除条件はDEC-012の専門Reviewを含む未確定事項であり、この技術判断で確定できません。

### 7. 今回確定しないこと

- Server function／endpoint／transactionの実装方式
- session確認を必要とする操作範囲とJWT expiry値
- Audit payloadの完全形、retry回数、期限、通知、運営UI
- relink本人確認と再登録transition
- tombstone保持、Backup消去、法務・Privacy条件
- Product判断不足の範囲：完全削除と保持期間。detach安全方向自体はDEC-036／037で判断可能

### 8. 承認後に可能になる次工程

実装前に、detach先行、Auth削除、Audit、retry、recoveryの状態図とfailure matrixを作れます。SQL、Server function、Supabase接続は別承認まで作りません。

### 9. 正本根拠のfile:line

- `docs/00-governance/decisions-and-changes.md:52` — Session即時失効、tombstone保持、Auth cascade禁止を記録しています。
- `docs/03-architecture/access-privacy-security.md:217` — Auth削除とdomain User保持を分離しています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:108`〜`111` — 複数row変更を認証済みServer transactionへ分離し、実装方式を未確定としています。
- `docs/05-operations/recovery-migrations-rollbacks.md:113` — failure時のrollback／forward-fixと事前の復旧手順を要求しています。

### 10. 必要な公式一次資料URL

- [Supabase: User Management](https://supabase.com/docs/guides/auth/managing-user-data)
- [Supabase: User sessions](https://supabase.com/docs/guides/auth/sessions)
- [PostgreSQL 17: Transactions](https://www.postgresql.org/docs/17/tutorial-transactions.html)
- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)

## 判断4：domain relationのFK delete action

### 1. 判断すること

current Membershipからdomain User／Groupへの参照と、Auth mappingからAuth identityへの参照について、参照先削除時のDatabase動作をrelationごとに選びます。

### 2. 非技術者向け一文説明

元の記録を消そうとした時、関係する記録を勝手に全部消すか、止めるか、Login先だけ空にするかを選ぶ判断です。

### 3. 推奨案

| relation | 推奨候補 | 理由 |
|---|---|---|
| current Membership → domain User | `RESTRICT`相当 | Membershipが残るUserの物理削除を即時拒否し、tombstone保持を優先する |
| current Membership → Group | `RESTRICT`相当 | Group削除feature OFF中にMembershipや作品を連鎖削除させない |
| Auth mapping → Auth identity | `SET NULL`相当 | Authだけを切り離し、domain User、Membership、作品、Auditを保持する |

`NO ACTION`はtransaction終端までcheckを遅らせる必要が正式に生じた場合の再検討候補にし、`CASCADE`は上記domain relationへ採用しません。正式SQLやconstraint名は作りません。

### 4. 代替案の比較

| action | 意味 | Membership→User／Group | Auth mapping→Auth |
|---|---|---|---|
| `RESTRICT` | 参照があれば削除をその場で拒否 | 推奨 | Auth削除を止めるため非推奨 |
| `NO ACTION` | check時に参照が残れば拒否。遅延可能性がある | 将来の明示purge transaction候補 | detach忘れを止める候補だが直接削除safety netが弱い |
| `SET NULL` | optionalな参照だけ空にする | User／Group不明Membershipを生むため非推奨 | 推奨 |
| `CASCADE` | 参照元も自動削除する | 禁止 | 独立mapping relationを将来採用した場合だけmapping row限定で再比較。domain dataには伝播させない |

### 5. 推奨案の利点

- 未承認のUser／Group削除lifecycleをDatabase actionで先取りしません。
- Membership、Group、作品の無条件cascade削除を構造上避けられます。
- Auth削除だけはnullable mappingを空にでき、domain User tombstoneへ移行できます。
- 事故時にdeleteが失敗として見え、勝手なdata lossより監査可能な修復へ送れます。

### 6. Security／Privacy／運用Risk

- `RESTRICT`は削除workflowを止めるため、将来の正式な完全削除には明示した順序と人間承認が必要です。
- `SET NULL`後のmapping欠落を許可側へ解釈すると、別User選択やAccount takeoverにつながります。必ずdenyします。
- `NO ACTION`と`RESTRICT`のtransaction timing差を理解せず混在させると、中途状態を誤認するRiskがあります。
- FKだけではAudit、Session失効、retry、recoveryを保証しないため、判断3のworkflowと組み合わせます。

### 7. 今回確定しないこと

- constraint名、deferrable設定、具体的SQL
- User／Groupの完全削除lifecycle
- Member除外／Group削除の実装と既存Post／Assetの扱い
- 独立Auth mapping relationへ移る条件
- retention後のpurge順序とBackup消去

### 8. 承認後に可能になる次工程

relationごとのdelete safety matrix、削除が拒否されるnegative fixture、Authだけdetachされるfixtureをfoundation planへ追加できます。

### 9. 正本根拠のfile:line

- `docs/03-architecture/data-model.md:235`〜`239` — domain User保持、current Membership、非active保持、物理FK未確定を定めています。
- `docs/03-architecture/data-model.md:243`〜`246` — Auth mappingとFK方式を未確定にしつつAuth ID直接使用を拒否しています。
- `docs/03-architecture/access-privacy-security.md:217`〜`222` — cascade禁止、active-only、RSK-016を維持しています。
- `docs/00-governance/decisions-and-changes.md:53` — `DEC-037`がFK方式をimplementation-deferredとしています。

### 10. 必要な公式一次資料URL

- [PostgreSQL 17: Constraints — Foreign Keys and delete actions](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [Supabase: User Management](https://supabase.com/docs/guides/auth/managing-user-data)

## 判断5：current Membership statusの最小表現

### 1. 判断すること

current Membershipへauthorization用の最小active／nonactive表現を持つか、完全enumを先に作るか、foundation packageからstatusを外すかを選びます。

### 2. 非技術者向け一文説明

「今入れる／今は入れない」だけを先に安全に記録し、退出・停止などの細かい理由を未決のまま固定しない判断です。

### 3. 推奨案

- current Membershipには、authorization専用の最小active／nonactive markerを一つ持たせる候補を採用します。
- 許可はmarkerが正確にactiveの場合だけです。nonactive、missing、NULL相当、unknown、duplicate、contradictionはすべてdenyします。
- inactive、退出、除外、停止等のProduct上の理由は、このmarkerの値を増やさずhistory／Auditへ別責務として残す候補にします。
- current relationはUser／Groupの組合せごとに一件だけとし、statusをunique keyへ含めません。
- User単独uniqueを作らず、一つのUserが複数Groupへ所属できます。
- nonactiveなcurrent記録を直ちに物理削除しません。

### 4. 代替案の比較

| 候補 | 利点 | Risk／評価 |
|---|---|---|
| 最小active／nonactive marker | exact activeだけを単純に判定でき、未知Product statusを固定しない | 理由・遷移はhistory／Auditとの整合が必要。推奨 |
| 完全enumを先に決める | 一relationで細かな状態を表現できる | 未確定の退出・除外・停止・再参加を物理仕様として凍結する。非推奨 |
| foundationからstatusを外す | 最初のrelationは単純 | active-only authorizationを構造的に表せず、全Membershipを許可する誤用Risk。非推奨 |
| statusをunique keyに含める | 状態別rowを残しやすい | active／nonactive等の複数current候補を許し、DEC-036／037と矛盾。禁止 |

### 5. 推奨案の利点

- exact activeだけを許可するcanonical境界を、完全lifecycle決定より先に守れます。
- 未承認のstatus語彙、再参加transition、retentionを物理enumで固定しません。
- User／Group組合せごとのcurrent一件と、Userの複数Group所属を同時に維持できます。
- history／Auditへ理由を残しつつ、authorization queryへ過去のactive記録を混ぜません。

### 6. Security／Privacy／運用Risk

- marker更新とhistory／Audit記録が分離して失敗すると、現在状態と監査理由がずれるRiskがあります。将来のmutationはatomic境界が必要です。
- nonactive理由をmarkerだけへ押し込むと、退出・停止・修復の違いを失います。
- unknown値をactiveと同等に扱うfallbackは情報漏えいにつながるため禁止です。
- 二値markerは完全なlifecycleではありません。Member除外／Group削除を有効化する根拠にはなりません。

### 7. 今回確定しないこと

- markerのfield名、物理type、constraint名
- 完全status vocabulary、enum
- 退出、除外、停止、再参加のtransition
- history event schema、retention、復旧期限／手順
- Member除外／Group削除UIと既存Post／Assetの扱い

### 8. 承認後に可能になる次工程

active／nonactive、missing、unknown、duplicate、contradictionを含むfoundation fixtureと、User／Group組合せ一件・複数Group所属のstructural test条件を作れます。完全enumは作りません。

### 9. 正本根拠のfile:line

- `docs/03-architecture/data-model.md:236`〜`239` — current一件、history分離、active-only、非active保持、status未確定を定めています。
- `docs/03-architecture/data-model.md:244`〜`246` — Userの複数Group所属、read exact-one、status vocabulary未確定を維持しています。
- `docs/03-architecture/access-privacy-security.md:219`〜`221` — exact activeだけを許可し、その他を拒否して非active記録を保持します。
- `docs/03-architecture/access-privacy-security.md:227` — User／Group組合せを独立判定し、複数Group所属を許可します。

### 10. 必要な公式一次資料URL

- [PostgreSQL 17: Constraints](https://www.postgresql.org/docs/17/ddl-constraints.html)
- [Supabase: Testing Your Database](https://supabase.com/docs/guides/database/testing)

## 判断6：local DB test commandとremote誤実行防止guard

### 1. 判断すること

relation foundationのstructureとfail-closedをlocal disposable DBだけで検証するharness候補と、linked／remote environmentへ誤実行できないguardを選びます。

### 2. 非技術者向け一文説明

本番の金庫には一切触れず、PC内の使い捨て練習用金庫だけで、壊れた会員証も含めて安全確認する判断です。

### 3. 推奨案

- 既存のproject-local Supabase CLIを使うlocal Database test経路を第一候補とし、pgTAPをstructural／constraint testの第一候補にします。
- package scriptや具体的command文字列は今回採用せず、次工程でreview可能な形にします。
- guardはCLI起動前に、作業Root、local project ID、loopback host、許可port、remote credential／link不存在、local target明示、disposable confirmationをすべて確認し、一つでも不明なら実行しません。
- remote／linked／DB URL指定、login、link、push、pull、dump、remote reset、project操作をallowlist外として実行不能にします。
- local resetも破壊操作なので、対象local project IDとdata廃棄を別確認し、remote flagやconnection stringを受け付けません。
- corruption fixtureはlocal disposable DBのtest transactionまたはtest専用の一時状態だけで作り、必ずrollbackまたはlocal DB再作成で消します。Production migrationのconstraintを弱めません。
- actual constraintがduplicate writeを拒否するtestと、意図的corruption下でもreadがfail-closedになるtestを分離します。
- 最初のDB structural packageには`@supabase/supabase-js`を追加しません。既存CLI／pgTAP候補だけでstructure、FK、unique、transaction境界を検証できるためです。

### 4. 代替案の比較

| 候補 | 利点 | Risk／依存 |
|---|---|---|
| Supabase CLI local DB test＋pgTAP | Supabase公式pathでstructure、constraint、RLSをDB内testできる | Docker-compatible runtimeが必要。pgTAP SQL test fileは後続で作る |
| 別PostgreSQL local harness | 小さいDBだけ起動できる可能性 | Supabase Auth role／extension／config差を別途再現する責務が増える |
| application-level SDK harness | Mobile／API視点を後で確認できる | `@supabase/supabase-js`等の依存とSecret-like local keysが必要。最初のstructural packageには過剰 |
| linked stagingを最初にtest | 実環境へ近い | external connectionと破壊誤実行Risk。禁止 |

### 5. 推奨案の利点

- 既存のSupabase CLI `2.111.0`を使う候補なので、今回dependency追加を前提にしません。
- `@supabase/supabase-js`なしでFK、unique、transaction、fixture cleanupを先に検証できます。
- local／remoteの曖昧なdefaultに頼らず、明示guardで誤接続をCLIより前に止められます。
- corruption fixtureがProduction constraintを恒久的に弱めることを防げます。
- structural testと後続のRLS／SDK integration testを責務分離できます。

### 6. Security／Privacy／運用Risk

- Supabase CLI公式資料ではcommandごとにlocal／linkedのdefaultが同じではありません。default任せは禁止です。
- local stackは開発用で、TLS、rate limit、default credential等がProduction hardenedではありません。外部networkへ公開しません。
- local resetはlocal dataを破壊します。対象確認なしに自動実行しません。
- pgTAPだけではMobile／API全体のintegrationを証明できません。後続で別testが必要ですが、今回SDK依存を先取りしません。
- test-only constraint緩和がmigrationへ混入すると重大Riskです。test transaction／一時DB以外へ残さず、終了後に元のconstraintが有効であることを再確認します。

### 7. 今回確定しないこと

- package script名、具体的command、flag、confirmation文言
- pgTAP file、SQL、test数、fixture内容
- 別harness採否と将来の`@supabase/supabase-js`導入時期
- Docker runtime、起動、image download
- staging／Production test、account、Project、Secret、network接続
- RLS policy、helper、grant、`SECURITY DEFINER`

### 8. 承認後に可能になる次工程

Docker操作をまだ行わず、local-only guard仕様、test lifecycle、corruption cleanup条件、dependency不追加条件を実装前planへ落とせます。Docker runtimeを実際に使うには判断7への別回答が必要です。

### 9. 正本根拠のfile:line

- `docs/03-architecture/technical-decisions-and-boundaries.md:133`〜`142` — 外部接続なしlocal、synthetic data、environment別承認を定めています。
- `docs/03-architecture/technical-decisions-and-boundaries.md:152`〜`155` — negative matrix、harness未確定、actual RLS `NOT READY`を維持しています。
- `docs/04-verification/acceptance-accessibility-traceability.md:174` — 既存Test ID、corruption fixture、pgTAP／別harness未確定を追跡しています。
- `docs/05-operations/recovery-migrations-rollbacks.md:135`〜`141` — additive local検証、remote別Gate、Production constraintを弱めないfixtureを要求しています。
- `docs/06-delivery/milestones-and-work-packages.md:95`〜`99` — 既存CLI、`@supabase/supabase-js`不在、Docker／DB未使用、Gate状態を記録しています。

### 10. 必要な公式一次資料URL

- [Supabase: Local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Supabase: CLI reference](https://supabase.com/docs/reference/cli/getting-started)
- [Supabase: Testing Your Database](https://supabase.com/docs/guides/database/testing)
- [Supabase: Testing overview](https://supabase.com/docs/guides/local-development/testing/overview)
- [PostgreSQL 17: Transactions](https://www.postgresql.org/docs/17/tutorial-transactions.html)

## 判断7：Docker-compatible local runtime境界

**記録状態（2026-08-08）：** 判断7は`DEC-038`へ含めません。installed-stateの読み取り専用確認だけが承認・完了済みで、Docker CLI、Docker Desktop実行ファイル、bundled CLI、Docker service／process／登録済みアプリは未検出でした。WSL commandは存在し、詳細状態は権限制限で未確認です。Dockerは未インストールの可能性が高いものの断定せず、install、起動、image download、container／volume作成、cleanup、権限昇格は未承認・未実行のままです。

### 1. 判断すること

Supabase local stackに必要なDocker-compatible runtimeについて、状態確認、install、起動、download、container／volume／port使用、停止／cleanup、account／license／telemetryをどこまで個別承認するかを選びます。

### 2. 非技術者向け一文説明

PC内に練習用Database一式を置く前に、「見るだけ」「入れる」「動かす」「大きな部品をdownloadする」「後片付けする」を別々に許可する判断です。

### 3. 推奨案

Product Owner向けの推奨運用境界は次の通りです。

| 操作 | 何が起きるか | 推奨承認境界 |
|---|---|---|
| read-only installed-state確認 | Docker Desktop等がinstall済みか、version／service状態／WSL前提を読む。起動や変更はしない | 最初に単独承認可能 |
| Docker Desktop等のinstall | application、WSL／virtualization関連、local filesをPCへ追加し、利用条件確認が必要 | 独立したinstall承認が必要 |
| daemon／Desktop起動 | Linux VM／daemonが動き、RAM、CPU、batteryを使う | installとは別の起動承認が必要 |
| Supabase image download | networkから複数imageを取得し、diskへ保存する | 起動とは別のdownload承認が必要 |
| local container作成 | Postgres、Auth、Storage等のlocal serviceを作る | container作成承認が必要 |
| local volume／disk使用 | DB data、image、container layerが停止後もdiskへ残り得る | volume作成と保持方針の承認が必要 |
| local port使用 | `127.0.0.1`の複数portを占有し、他appと競合し得る | loopback限定とport事前確認を必須にする |
| 停止 | local serviceを止める。volumeやimageは残る場合がある | 実行開始時に停止までを一組で承認 |
| cleanup | local volume、container、image等を削除しdiskを戻す。data lossを伴う | 削除対象を示した別の破壊操作承認が必要 |

重要：`判断1〜6の推奨案を承認する`、`7件すべて承認`、または技術判断の一括承認だけでは、installed-state確認を含むDocker操作を承認した扱いにしません。Dockerは後述のB回答を一項目ずつ必要とします。今回はDocker commandを実行しません。

Dockerが必要な理由：Supabase CLIのlocal stackはPostgresだけでなくAuth、Storage等をDocker containerとして同じPC上に再現します。CLI packageがinstall済みでも、container runtimeが動かなければlocal stackは起動できません。

PCへの影響：

- **RAM／CPU**：複数containerとLinux VMがmemoryとCPUを使います。利用量は構成とtestで変わるため、実行前に固定値を断定せず、初回起動後に測定します。
- **disk**：Docker Desktop本体、Linux VM、複数image、container layer、volumeがdiskを使います。停止だけでは消えないものがあります。
- **battery／発熱**：初回image展開、Database起動、test中はCPUとdisk I/Oが増え、laptopのbattery消費と発熱が増える可能性があります。
- **network**：installと初回image download、update確認、任意のsign-in等はnetworkを使います。local DB testそのものとSupabase cloud接続は別ですが、image取得は外部通信です。

Account、sign-in、license、費用、telemetry：

- Docker Desktopの通常利用は必ずしもsign-in必須ではありませんが、組織policyで強制される場合があり、anonymous image pullにもrate limitがあります。account作成／sign-inは別承認にします。
- Docker DesktopはSubscription Service Agreementの対象です。個人利用や一定条件内の小規模事業等の無償条件と、規模・用途による有料条件があるため、「必ず無料」と断定しません。Product Ownerが用途と現在の公式条件を確認してからinstall可否を決めます。
- Docker Desktop設定ではdiagnostics、crash report、usage data送信が既定で有効と案内されています。初回利用前にtelemetry設定を確認し、Product Ownerが選べる状態にします。
- Supabase cloudのaccount／ProjectへLoginまたはlinkすることと、PC内のloopback local stackは別です。local承認からcloud接続承認を推測しません。

### 4. 代替案の比較

| 候補 | 利点 | Risk／評価 |
|---|---|---|
| Docker Desktop | Supabase公式のpreferred option、Windows GUIとresource設定がある | install、license、telemetry、WSL、resource使用の確認が必要。承認後の第一候補 |
| 別のDocker-compatible runtime | 組織policyやresource事情へ合う可能性 | support、license、互換性を別途公式確認する必要。今回は選定しない |
| local PostgreSQLだけ | 小さく始められる可能性 | Supabase Auth／role／serviceとの差を再現できず、後で検証を重ね直すRisk |
| Supabase cloudで先にtest | local runtime不要 | account、Project、Secret、network、費用、remote破壊Risk。今回禁止 |

### 5. 推奨案の利点

- 「技術設計へ同意」と「PCへsoftwareを入れて動かす同意」を混同しません。
- network、disk、RAM、battery、license、telemetryをProduct Ownerが操作ごとに止められます。
- local containerとSupabase cloudを明確に分離し、remote誤実行guardを保てます。
- cleanup対象とdata lossを先に説明し、停止しただけでdiskが戻ったと誤認しません。

### 6. Security／Privacy／運用Risk

- Docker daemon accessは強いhost権限につながるため、不要なUserや外部networkへ開きません。
- local Supabase stackはProduction hardenedではありません。loopback限定で、untrusted networkへ公開しません。
- image downloadは供給元、version、network量、disk量の確認が必要です。
- volume削除、Docker Desktop uninstall、clean／purgeはlocal data lossを伴います。対象を確認せず実行しません。
- telemetry、update確認、image pull、sign-inは別々に外部通信を発生させ得ます。
- port競合時に勝手に外部interfaceへbindし直すことは禁止します。

### 7. 今回確定しないこと

- Docker Desktopまたは別runtimeの最終採用、version、install方式
- WSL／Hyper-V設定変更
- account作成、sign-in、subscription購入、費用
- telemetry／update policyの最終値
- image一覧、download量、disk上限、RAM／CPU上限
- container、volume、portの具体的作成／cleanup command
- Docker起動、Supabase CLI runtime、Database test実行

### 8. 承認後に可能になる次工程

B回答で承認された範囲だけを順番に実施できます。たとえばread-only installed-state確認だけが承認された場合、install、起動、image download、container／volume作成へ進まず、確認結果と次の個別承認事項を報告します。

### 9. 正本根拠のfile:line

- `docs/03-architecture/technical-decisions-and-boundaries.md:121`〜`142` — local／staging／Production分離、外部接続なしlocal、外部操作別Gateを定めています。
- `docs/05-operations/recovery-migrations-rollbacks.md:109`〜`116` — local scaffoldから始め、外部environment、migration適用、Backup等を承認していません。
- `docs/06-delivery/milestones-and-work-packages.md:97`〜`99` — CLI scaffoldでDocker／DBを使っておらず、全Gateを維持しています。
- `docs/06-delivery/milestones-and-work-packages.md:131`〜`132` — `DEC-037`がDockerを承認せず、次候補を外部接続なしpreflightへ限定しています。
- `docs/project/PROJECT_STATE.md:151`〜`153` — Docker／DB／CLI runtime未検証とGate維持を記録しています。

### 10. 必要な公式一次資料URL

- [Supabase: Install and run the CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [Supabase: Local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Supabase: CLI reference — stop／status／local data](https://supabase.com/docs/reference/cli/getting-started)
- [Docker: Install Docker Desktop on Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
- [Docker: Docker Desktop license agreement](https://docs.docker.com/subscription/desktop-license/)
- [Docker: Sign in to Docker Desktop](https://docs.docker.com/desktop/setup/sign-in/)
- [Docker: Docker Desktop settings and resources](https://docs.docker.com/desktop/settings-and-maintenance/settings/)
- [Docker: Docker Hub usage and limits](https://docs.docker.com/docker-hub/usage/)
- [Docker: Uninstall Docker Desktop](https://docs.docker.com/desktop/uninstall/)

## 維持するGateと禁止境界

- actual RLSは`NOT READY`です。
- M2／M5はunpassedです。
- Video／PublicはOFFです。
- `M4-DS-04`はHOLD／unpassed、`M4-DS-05`はnot startedです。
- Solo WorkspaceはPROVISIONALです。
- `TST-034`は`DEC-035`の最小境界だけ承認済みで、詳細と実装は未確定です。
- `DEC-012`は`PROVISIONAL / EXPERT REVIEW`です。
- `RSK-016`とMember除外／Group削除feature OFFを維持し、既存Post／Assetの扱いを推測しません。
- schema、SQL、migration、RLS policy、Server function、pgTAP、executable command／scriptをこの文書で作りません。
- table／field／constraint／status enumの正式名・実装を確定しません。
- `SECURITY DEFINER`、RLS topology、grant、helperをfoundation実装範囲へ入れません。
- Docker、Supabase CLI runtime、Database、Supabase account／Project／Secret／network接続を実行・承認しません。
- 新しい正式Decision ID、Work package ID、Test IDを作りません。

Gateの正本根拠：`docs/00-governance/decisions-and-changes.md:51`〜`53`、`docs/06-delivery/milestones-and-work-packages.md:99`、`docs/06-delivery/milestones-and-work-packages.md:131`〜`132`、`docs/project/PROJECT_STATE.md:9`〜`13`。

## Product Owner回答template

### A. 技術判断1〜6

一括承認：

「判断1〜6の推奨案を承認する」

番号別修正：

- 判断番号：
- 修正内容：
- 理由または守りたい境界：

### B. Docker境界

次を一項目ずつ回答してください。

- installed-stateの読み取り専用確認を承認する／しない：
- installを承認する／しない：
- 起動を承認する／しない：
- image downloadを承認する／しない：
- local container／volume作成を承認する／しない：

技術判断1〜6の承認だけでDocker操作を承認した扱いにしません。Bで未回答または「しない」の操作は実行しません。cleanupや削除が必要になった場合も、対象とdata lossを示して別承認を求めます。
