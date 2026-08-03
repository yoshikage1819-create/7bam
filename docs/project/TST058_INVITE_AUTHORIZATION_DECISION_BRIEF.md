# TST-058 Invite Authorization Decision Brief

**Status:** PROPOSED DECISION INPUT / NOT SOURCE OF TRUTH
**Prepared:** 2026-08-03
**Scope:** TST-058のdependency-free local Invite creation authorization境界だけ
**Product Owner approval:** PENDING / UNAPPROVED
**Canonical authority:** なし。正式Decisionではなく、正本を変更しない提案資料
**Requirement references:** DEC-017、SCP-004、FLW-001、STA-001、DAT-003〜005、PER-001〜002、AUT-001〜004、SEC-001〜004、TST-058

> この文書はProduct Owner未承認の提案資料であり、正本でも正式Decisionでもない。新しいDecision IDを採番せず、承認前に実装入力として使用しない。

## 1. 非技術者向け要約

7bamでは、Groupを作った人だけではなく、そのGroupに現在参加している全員がInviteを作れる方針です。Group Adminという特別な役割も作りません。

この基本方針には正本間の矛盾がありません。一方、プログラムが「誰を、どの証拠で許可し、どの状態なら拒否し、拒否時に何を返すか」を安全に一つのlocal contractへ落とすための境界は、まだ正式に決まっていません。

本briefは、その不足を4判断に分けてProduct Ownerへ提示します。推奨案は、Inviteを実際に発行する処理からauthorization判定だけを切り離し、外部接続なしで安全に検証できる最小境界です。

Preflight判定：

- Local TST-058 contract readiness：`CANONICAL DECISION REQUIRED`
- Actual Supabase / RLS readiness：`NOT READY`
- TST-058 Invite作成contractと対応test：未実装
- M2：未合格

## 2. 確定済み事実

- DEC-017、SCP-004、FLW-001、PER-002、TST-058は、target Groupのactive Member全員がInviteを作成できると定めている。
- Group作成者は作成後の特別権限を持たず、Group Admin Roleは設けない。
- Platform AdminとResearcherは7bam全体の運営Roleであり、Group内Roleではない。
- DAT-003〜005は、Group、UserとGroupを結ぶMembership、Group・inviter・claimed userに関係するInviteを論理Entityとして分離している。
- PER-001〜002は、Group accessとInvite作成をactive Membershipに基づいてServerで検証する。
- AUT-001〜004は、Serverで検証した認証identity、非招待Userの自動作成禁止、一回限り・期限付き・取消可能・hash保存のInvite、session token非露出を要求する。
- SEC-001〜004は、Invite URL漏洩・再利用、object ID差替え、Private Storage露出、Client role改変をSecurity対象とする。
- STA-001のInvite lifecycleと既存`inviteClaim.ts`はclaim側の状態・Membership作成を扱う。Invite作成authorizationそのものではない。
- 既存claim contractのexact-schema、opaque identity、入力非破壊、決定性、frozen resultなどの検証技法は参考にできるが、claim固有state、receipt、idempotency、Membership作成をInvite作成へ流用しない。
- TST-004のmetadata-freeな`NOT_FOUND`はPrivate read用の正式境界であり、Invite writeへ自動適用しない。
- PublicとVideoはOFF、M4-DS-04はHOLD/unpassed、M4-DS-05は未開始、M5は未合格であり、このbriefはそれらを変更しない。
- Solo Workspace全体はPROVISIONAL、TST-034は未確定であり、このbriefはSolo Gateを変更しない。

## 3. Preflightで判明した不足

- requested target Groupとactor Membershipを結ぶ、Invite作成専用の権威あるauthorization evidence境界が正本化されていない。
- target Groupについて、Invite作成を許可する最小lifecycle状態が正本化されていない。
- Invite writeで、unauthorized、不存在、不正入力、内部例外をどの共通結果へ写像するか未確定。
- exact input / result schema、unknown input、evidence欠落・矛盾時のsemanticが未確定。
- Invite作成authorizationと、token発行、Invite record作成、Email送信、claim、Membership作成の責務境界が未確定。
- recipient / email binding、token format・entropy、Invite有効期間、通常取消権限、作成idempotency、Audit event、rate limit、timeoutは未確定。
- DAT-005は論理上inviter relationを要求するが、物理table、field、constraint、query、RLS policyは候補段階である。
- actual Auth、Supabase、RLS、DB、schema、migration、Server、Email、Resendは未実装・未検証である。

## 4. 次の4判断

### Decision 1：権威あるGroup Membership evidence

#### 推奨案

- 認証済みactor identity、requested target Group identity、その両方を結ぶ権威あるMembershipを使う。
- Membership statusが正確に`active`の場合だけ許可する。
- Group作成者、Group Admin相当、Platform Admin、Researcherという属性を代替証拠にしない。
- Platform Roleを持つUserも、target Groupのactive Membershipがある場合だけMember根拠で許可する。
- evidence欠落、別Group、identity不一致、重複・矛盾、unknown inputはfail-closedで拒否する。
- table、field、SQL、RLS、Server queryは確定しない。

#### 利点

- DEC-017の「全active Memberが同権限」をそのまま保てる。
- Group作成者や運営Roleによる権限拡張を防げる。
- requested target Groupとactorの関係を明示的に照合でき、別Group Membershipの流用を防げる。
- 物理schemaを決めずにlocal authorizationだけを検証できる。

#### Risk

- 実Serverで権威あるMembershipをどのqueryとtransactionで解決するかは検証されない。
- Membership evidenceの取得元が信頼境界外なら、local contractが正しくてもruntime authorizationは安全にならない。
- 完全なMembership lifecycle vocabularyはこの判断だけでは定義されない。

#### 代替案

- Group作成者または運営RoleならMembershipなしでも許可する。

#### 代替案の利点

- Group作成者や運営担当者がMembership異常時にもInviteを作れる。
- 緊急運用の操作経路を一つにまとめやすい。

#### 代替案のRisk

- DEC-017の同権限原則と、作成後の作成者に特別権限を与えない境界を破る。
- Platform RoleをGroup権限へ混在させ、SEC-004のrole改変Riskと権限拡張を増やす。
- target Groupのactive MembershipがないUserへ通常Invite作成権限が広がる。

#### 承認後も未確定な範囲

- table名、field名、SQL、index、constraint、RLS policy、Server function、query、transaction。
- Membershipの完全なstatus enum、状態遷移、復旧、保持。
- Platform Adminの緊急Invite取消と通常Invite作成を実装上どう分離するか。

### Decision 2：target Group lifecycle境界

#### 推奨案

- target Groupが論理上正確に`active`の場合だけInvite作成authorizationを許可する。
- missing、unknown、inactive、deleted、archived、その他すべてを拒否する。
- 完全なGroup lifecycle enum、状態遷移、soft delete、復旧、物理schemaは今回決めない。
- Group作成者でも、GroupまたはMembershipがactiveでなければ許可しない。

#### 利点

- 削除済み・停止中・不明状態のGroupへ新しいInviteを発行する入口を閉じられる。
- unknown状態をfail-openにせず、将来statusが増えた場合も安全側に倒せる。
- Group lifecycle全体を確定せず、Invite作成の最小allow条件だけを定義できる。

#### Risk

- 既存Dataに`active`へ正規化されていないGroupがある場合、意図したInviteも拒否される。
- Group lifecycleの復旧や一時停止要件は別判断が必要になる。
- actual ServerでGroupとMembershipを同じ整合したsnapshotから読む方法は未検証のまま残る。

#### 代替案

- 明示的にdeletedでなければ、unknown状態でも許可する。

#### 代替案の利点

- lifecycle migration途中や古いDataでもInvite作成を継続しやすい。
- 状態追加のたびにauthorization更新が必要になる可能性を減らせる。

#### 代替案のRisk

- unknown、inactive、archivedなどの安全性が確認できない状態を許可するfail-openになる。
- 削除・停止境界の不備からInvite発行が継続する可能性がある。
- 後続のGroup lifecycle追加で、意図せず許可範囲が拡大する。

#### 承認後も未確定な範囲

- Group lifecycleの完全なenumと状態遷移。
- archive、suspension、soft delete、復旧、retention、物理削除。
- MembershipとGroupの状態変更を一体で扱うtransaction設計。

### Decision 3：共通redacted denial

#### 推奨案

- unauthenticated、非Member、別Group Member、inactive Membership、Group作成者だけ、Platform Roleだけ、Group不存在、非active Group、evidence欠落・矛盾、不正入力、内部例外を、同一のmetadata-freeな`NOT_FOUND`へ写像する。
- denialへGroup名、Group ID、actor ID、Membership状態、存在確認、拒否理由を含めない。
- semanticなallow結果と共通denialだけを確定し、HTTP status、TypeScript field名、UI文言、内部logは後続へ残す。
- TST-004のread contractを自動流用したとは記載せず、TST-058固有の提案とする。

#### 利点

- GroupやMembershipの存在をunauthorized Userへ漏らしにくい。
- invalid inputや内部例外を含むdenialの外部shapeを一つに保てる。
- negative testで全拒否経路が同一結果になることを検証しやすい。
- TST-058固有のwrite判断として、read contractとの責務混同を避けられる。

#### Risk

- Clientは拒否理由を外部結果だけから区別できず、回復可能な入力Errorの案内が難しくなる。
- 内部logとcorrelationを別に設計しないと、運用調査が難しくなる。
- HTTP mappingやUI文言を後続で誤ると、semanticには同一でも存在情報を漏らす可能性がある。

#### 代替案

- unauthorized、不存在、不正入力で別codeや理由を返す。

#### 代替案の利点

- Clientが原因別の案内や修正導線を出しやすい。
- 運用時に外部結果だけで失敗原因を分類しやすい。

#### 代替案のRisk

- codeや理由の差からGroup、Membership、actor relationの存在を推測される。
- Error分類が増え、同じ拒否を経路別に不整合なshapeで返す可能性がある。
- TST-058のBOLA negative testとredaction範囲が複雑になる。

#### 承認後も未確定な範囲

- HTTP status、TypeScript field名、UI文言、retryability、correlation ID。
- 内部log、Audit、monitoringのfield、保持、閲覧権限。
- validation errorをUI入力段階とServer authorization段階でどう分離するか。

### Decision 4：authorizationとInvite発行処理の分離

#### 推奨案

- 次のlocal contractは「このactorが、このtarget GroupでInvite作成を要求できるか」だけを判定する。
- tokenやInvite recordを実際に生成しない。
- recipient / email binding、token format・entropy、有効期間、取消、hash保存、作成idempotency、Audit event、rate limit、timeout、Email送信、DB書込みは別の後続判断・Work packageへ分離する。
- AUT-003／SEC-001の一回限り、期限付き、取消可能、hash保存という既存原則は維持するが、今回具体化・実装しない。
- 既存Invite claim contractのtransition、receipt、idempotency、Membership作成を流用しない。

#### 利点

- TST-058のauthorizationだけを小さく、dependency-freeに検証できる。
- token、Email、DB、rate limitなど未確定の発行要件を推測で固定しない。
- claimとcreationのstate責務を分け、既存claim contractを壊さない。
- actual Supabase / RLS readinessをlocal contract readinessと誤認しにくい。

#### Risk

- local contractが合格しても、Invite発行、保存、送信、取消、claimのE2E安全性は証明されない。
- 後続でauthorization結果と発行transactionの間にtime-of-check / time-of-use問題が生じる可能性がある。
- 作成idempotencyやAuditが未決のため、実Server mutationへ直接接続できない。

#### 代替案

- authorization contractへtoken発行、保存、Audit、rate limitまで含める。

#### 代替案の利点

- Invite作成mutation全体を一つのstate contractとして検証できる。
- 発行・保存・Audit・rate limitの関係を早い段階で統合できる。

#### 代替案のRisk

- recipient、token、expiry、取消、hash、idempotency、Audit、rate limit、DB責務を未承認のまま推測することになる。
- scopeが大きくなり、authorizationの判断と発行・永続化の失敗が混在する。
- actual schema、Server、Email providerへ早期に依存しやすい。

#### 承認後も未確定な範囲

- recipient / email binding、token format・entropy、有効期間、通常取消権限。
- hash方式、作成idempotency、Audit event、rate limit、timeout。
- Invite record、DB constraint、RLS、Server transaction、Email / Resend。
- Invite発行後のopened / claimed / expired / revoked / invalid transitionと既存claim contractの接続方法。

## 5. 4件の比較表

| Decision | 推奨案 | 代替案 | 推奨案の主な利点 | 主なRisk | 承認後も未確定 |
|---|---|---|---|---|---|
| 1. Group Membership evidence | actor、target Group、両者を結ぶ正確に`active`なMembershipだけ | 作成者・運営RoleをMembershipなしで許可 | DEC-017の同権限とrequested-context照合を維持 | runtime evidence取得は未検証 | table、field、query、RLS、完全なMembership lifecycle |
| 2. Group lifecycle | Groupが正確に`active`の場合だけ許可 | deleted以外やunknownも許可 | unknownをfail-closedにできる | 古い・未正規化Dataも拒否する可能性 | enum、状態遷移、soft delete、復旧 |
| 3. Redacted denial | 全拒否をmetadata-freeな`NOT_FOUND`へ統一 | 原因別code・理由 | Group / Membership存在漏洩を抑える | Client案内・内部調査を別設計する必要 | HTTP、field名、UI、log、correlation |
| 4. 責務分離 | authorizationだけをlocal contract化 | token発行からrate limitまで統合 | 未確定の発行要件を固定せず小さく検証 | E2E発行安全性は証明しない | token、expiry、取消、idempotency、Audit、rate、DB、Email |

## 6. Explicit exclusions

この提案資料は次を承認、変更、作成、実装、検証しない。

- 正本変更、正式Decision記録、新しいDecision ID。
- TST-058実装、test実装。
- 正式Work package ID。
- actual Auth、Supabase、RLS、DB、schema、migration、Server、Email、Resend。
- token生成、有効期間、recipient binding、取消UI。
- dependency、package、lockfile、外部通信。
- Public／Video／M4／M5／Solo Gate変更。
- M2合格扱い。Actual RLSは`NOT READY`のままとする。
- push、merge、amend。

## 7. Product Owner回答template

この欄は未回答である。各Decisionを個別に承認または修正できる。

### Decision 1

- 回答：
- 修正文：

### Decision 2

- 回答：
- 修正文：

### Decision 3

- 回答：
- 修正文：

### Decision 4

- 回答：
- 修正文：

### 一括承認を選ぶ場合の回答文

`4件すべて推奨案を承認する`

### Product Owner回答欄

- 回答：
