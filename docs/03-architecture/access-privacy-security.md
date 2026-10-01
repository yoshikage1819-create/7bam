# Authentication, Authorization, Privacy, and Security

**Status:** DRAFT  
**Version:** 0.1.21
**Last updated:** 2026-09-07
**Owner:** Security / Privacy reviewer、Product Owner  
**Canonical responsibility:** Auth、RLS、Role、Permission、Privacy、Threat、Audit  
**Related documents:** [Data model](data-model.md)、[Media](media-publication-lifecycle.md)、[Open risks](../00-governance/open-items-risks-review.md)  
**Source references:** SRC-001、Supabase / OWASP / W3C / PPC公式資料  
**Decision references:** DEC-001、DEC-004〜DEC-006、DEC-008〜DEC-023、DEC-028、DEC-030〜DEC-040、DEC-042〜DEC-045
**Requirement IDs:** AUT-001〜AUT-009、PER-001〜PER-031、PRV-001〜PRV-015、SEC-001〜SEC-019

## Security objectives

- Groupの存在、Membership、未完成ZINE、Private Mediaを非参加者から隠す。
- 公開操作がPrivate production dataを連鎖公開しない。
- Userが他User、他Group、Platform Adminの操作を実行できない。
- 誤削除、二重処理、競合からデータを守る。
- Secret、個人情報、Mediaを必要以上に収集・送信しない。

## Authentication

| ID | Requirement |
|---|---|
| AUT-001 | βではSupabase AuthのEmail OTPを使い、認証済みidentityをServerで検証する。 |
| AUT-002 | 招待されていないUserを自動作成しない。 |
| AUT-003 | Inviteは一つのEmail recipient identityへ固定し、一回限り、期限付き、未使用時に取消可能とし、raw tokenではなく照合用hashを保存する。 |
| AUT-004 | Session tokenをlog、analytics、URLへ出さない。 |
| AUT-005 | Mobileのsession保存はOSのsecure storageを使用する候補。 |
| AUT-006 | Account停止・削除時にsession失効方針を持つ。 |
| AUT-007 | Magic LinkとSign in with Appleを初期βの認証入口として表示しない。 |
| AUT-008 | Resend custom SMTPを使い、6桁OTPは10分、同一Email再送60秒、Project全体30通/時、generic error responseとする。 |
| AUT-009 | Session最大30日。重要操作は15分以内の再認証を要求し、Account停止・削除時は全Sessionを即時失効する。 |

Email OTP / Resend / Session方針はDEC-008 / DEC-016で確定。外部登録、Domain / DNS、Secret入力、Production設定は人間承認が必要。

## Authorization model

RLSは公開schemaとStorage objectの両方で有効にし、policy未定義をdefault denyとして扱う。service role keyをMobileへ置かない。

DEC-035では単純なPrivate row readにRLSを必須防御とし、Group / Membership / resource relationをDB側で検証する。Invite発行、claim、Membership作成等の複数row原子的変更は認証済みServer function / DB transactionへ分離する。UIやfeature flagを権限の代替にせず、unauthorizedとnonexistentを不要に区別しない。RLSとServer functionの両方へnegative integration testを要求するが、SQL、policy名、function名、security definer / invoker設定は未確定である。Actual RLSは未実装・未検証で`NOT READY`のままとする。

| Role | Read | Write | Prohibited / TBD |
|---|---|---|---|
| unauthenticated | 明示承認され公開中のPublic snapshotのみ。Public機能無効時はなし | なし | Private Group存在を取得不可 |
| authenticated user | 自分のProfile、招待済み範囲 | 自分の許可操作 | 他Group不可 |
| Group member | 自Group、Post、Current ZINE | 自Post、許可Page、Approval、Invite、modeに応じた設定 | Platform運営操作、他Memberの単独除外、Group単独削除 |
| Post author | 自Post | 作成、通常表示から削除 | 参照中Assetの強制物理削除 |
| ZINE participant | ZINE / Page | lock取得PageのPlacement、Review | 他Page lock回避 |
| Solo owner | 自Solo | 自Solo操作 | 他User Solo |
| Researcher | 仮名化Analytics、承認済み最小βデータ | Observation Note | Email、Private Media、Membership変更、削除、公開、Role変更 |
| Platform Admin | 必要最小限の運営情報。Private MediaはIncident時だけ | Account停止、緊急Invite取消、feature停止、correction、復旧開始 | 最後のAdmin削除、無監査削除、理由・期限なしのPrivate Media Access |

`Platform Admin`は7bam全体の運営RoleでありGroup内Roleではない。OperationsはβではPlatform Adminへ統合する。Role MatrixはDEC-020で確定し、M2 / M7でServer-side Acceptance Testを実施する。

## Permission requirements

| ID | Operation | Server rule |
|---|---|---|
| PER-001 | Group read | active Membership必須 |
| PER-002 | Group invite | 認証済みactor、requested target Group、両者を結ぶ権威あるMembershipを照合し、Membershipと論理Groupがどちらも正確に`active`の場合だけInvite作成要求を許可する。その他はTST-058固有のmetadata-freeな`NOT_FOUND`へfail-closedで写像する |
| PER-003 | Post create | workspace access、daily gate、quotaを検証 |
| PER-004 | OTHER create | 本人の当日completed THEME Post必須 |
| PER-005 | Post delete | author。Platform Adminの緊急hideはIncident reason、再認証、Audit必須で物理削除不可 |
| PER-006 | Asset read | PER-031の権威あるprivate parent reference path、または別Gateで有効化されたPublic derivative |
| PER-007 | Page read | ZINE参加権限 |
| PER-008 | Page lock acquire | participant、Page unlocked、ZINE editing |
| PER-009 | Page save | lock owner、lease有効、expected revision一致 |
| PER-010 | Completion propose | ZINE participant、revision valid、Primary Theme selected |
| PER-011 | Completion approve | Proposal対象の本人Membershipだけ |
| PER-012 | Complete | Proposal作成時のeligible Membership snapshot全員の承認。最後の承認で即時Completed。対象Memberが離脱・削除されたProposalは取消す |
| PER-013 | Public snapshot | 現在は常に拒否。友人10〜20人へのβ配布前に独立Work packageで実装準備するが、ActivationにはCompleted revisionのMember公開承認を含む別の明示Decisionと人間Review Gateが必要 |
| PER-014 | Theme correction | requester rule + Platform Admin review + audit |
| PER-015 | Platform role change | authorized Platform Admin + 15分以内再認証 + audit + last Admin保護 |
| PER-016 | Observation note | Researcher自身、対象範囲限定 |
| PER-017 | Physical delete | retention check + approved job |
| PER-018 | Audit read | Platform Adminの必要範囲。Researcherは自分のObservation操作だけ |
| PER-019 | Solo read / create / update / remove | 要求対象から権威あるSoloWorkspace ownerを解決し、そのWorkspaceが正確に`active`である場合だけowner本人へ許可する。その他はresource不存在と同一のmetadata-freeな`NOT_FOUND`へfail-closedで写像する |
| PER-020 | Primary Theme select | ZINE participant、target revisionに保存 |
| PER-021 | Group settings write | LOCKEDなら拒否。MEMBER_EDITABLEではactive Member全員がname / color / iconをexpected revision付きで変更可能。timezone / modeは拒否し、全Member通知とAuditを残す |
| PER-022 | Group self leave | active Member本人だけ。進行中Completion / Group action proposalはServerが取消・再計算する。最後のactive Member退出はGroup deleteとしてsoft deleteする |
| PER-023 | Remove another Member | active Memberが提案でき、targetを除く提案時active Membership snapshot全員の承認が必要。snapshot変化時は取消す |
| PER-024 | Group delete | active Memberが提案でき、提案時active Membership snapshot全員の承認が必要。実行はsoft delete + retention checkとし、単独物理削除を許可しない |
| PER-025 | Platform emergency operation | Platform Admin、15分以内再認証、reason / incident ID、Audit。Production restore / deleteは別途人間承認 |
| PER-026 | Research data read | Researcherはallowlist済み仮名化Event / Noteだけ。Email、Private Media、Secret、raw Auth recordを拒否 |
| PER-027 | Private Media incident access | Platform Adminに理由、対象、期限を付与した一時Accessだけ。期限切れで自動失効し、readをAuditする |
| PER-028 | Page Doodle write | 有効なPage lockを持つparticipant本人だけが、固定pen schemaのPage-local Doodle layerをexpected revision付きで作成・変更できる。Doodle Asset / Placement作成は拒否 |
| PER-029 | Sticker place / reuse | 固定同梱Sticker、自作Photo切り抜きSticker、または同一Private Groupを対象とする作者の有効なreuse grantがあるStickerだけを新規配置できる。他作者のsource内容、author、Creditは変更不可 |
| PER-030 | Photo cutout Sticker create | TECH GATE有効時もsource Photo owner本人だけ。端末処理を基準とし、他作者Photo、許可されていない外部送信、Gate未通過端末を拒否 |
| PER-031 | Private Group content read | Group、Group Post、指定Private ZINE、Private Assetは、対象GroupのMembershipが正確に`active`で、要求対象から権威あるGroup帰属を解決できる場合だけ許可する。その他はresource不存在と同一のmetadata-freeな`NOT_FOUND`へfail-closedで写像する |

### PER-002 Invite creation authorization boundary

- 認証済みactor identity、requested target Group identity、両者を結ぶ権威あるMembershipを要求し、actor、Group、Membershipのidentity relationが一致することを検証する。Membershipとtarget Groupがどちらも正確に`active`の場合だけInvite作成要求を許可する。
- Group作成者、Group Admin相当、Platform Admin、Researcherを代替authorization evidenceにしない。Platform Roleを持つUserもtarget Groupのactive Membershipがある場合だけMember根拠で許可する。Group作成者でもGroupまたはMembershipがactiveでなければ許可しない。
- evidence欠落、別Group、identity不一致、重複・矛盾、unknown input、unauthenticated、非Member、inactive Membership、Group作成者という属性だけ、Platform Roleだけ、Group不存在、missing / unknown / inactive / deleted / archived / その他の非active Group、不正入力、内部例外は同一のmetadata-freeな`NOT_FOUND`へfail-closedで写像する。denialへGroup名、Group ID、actor ID、Membership状態、存在確認、拒否理由を含めない。
- このdenialはDEC-032 / TST-004 read contractの自動流用ではなく、DEC-034によるTST-058固有のInvite write authorization判断である。HTTP status、TypeScript field名、UI文言、内部logは確定しない。
- 完了済みdependency-free local contractはactorがtarget GroupでInvite作成を要求できるかだけを判定し、token、Invite record、Email、Membershipを作成しない。DEC-035のrecipient-bound Invite lifecycleは別の論理境界であり、DEC-034 contractへtoken生成、発行、claim固有transition、receipt、Membership作成を流用しない。
- Platform Adminの緊急Invite取消は通常Invite作成authorizationではない。運営RoleだけでInvite作成を許可せず、通常作成はPER-002のactive Membership evidenceを常に要求する。
- DEC-034はlocal authorizationだけを確定する。Actual Supabase / RLS、DB、schema / migration、Server enforcementは未実装・未検証で、actual RLS readinessは`NOT READY`、M2は未合格のままとする。

### DEC-035 Invite lifecycle / secret boundary

- Inviteは一つのGroup、発行時点の権威ある`active`なinviter Membership evidence、一つのEmail recipient identityへ結び付ける。recipientと認証済みidentityを照合するが、Email正規化方法は後続技術選定とする。
- raw tokenを保存せず照合用hashだけを保存し、one-time claim、expiry、未使用時revocation、unused / claimedまたはused / revoked / expiredの区別を要求する。
- creation idempotencyを要求し、同じ作成requestの再送で複数の有効Inviteを作らない。
- AuditはInvite identity、Group relation、inviter evidence、作成 / 取消 / claimのactor・時刻・結果へ最小化する。raw Email、raw token、Secretをlog / analytics / 通常Audit payloadへ残さない。
- token format / entropy、具体的expiry、hash algorithm、rate-limit、物理field名、SQL、RLS policy、Server functionは未確定である。この境界はInvite発行、Email送信、DB書込み、Supabase / Resend接続を実装・承認しない。

### PER-019 Solo owner boundary

- 論理上のSoloWorkspaceは権威あるowner identityを持つ。Solo Workspaceはそのidentity、Solo PostとSolo ZINEは要求されたresourceからSoloWorkspaceへのrelationによってownerを解決する。
- Solo Assetは、要求されたPost、またはZINE / Page / Placement / AssetReferenceから続くprivate parent contextを通じてSoloWorkspaceへ到達できる場合だけ判定する。bare Asset ID、object key、`assets.owner_id`、author IDだけでは許可せず、別Workspaceの別参照は現在要求されたcontextの権限を広げない。
- read、create、update、通常表示からのremoveを別operationとして扱う。readは既存resourceからownerを解決する。createはactorが対象SoloWorkspace ownerで、新規resourceをそのWorkspaceへ固定できる場合だけ許可する。update / removeは既存resourceをSoloWorkspaceへ再解決し、owner本人だけ許可する。removeは物理削除を意味しない。
- unauthenticated、別User、resource不存在、object ID差替え、owner evidence不足、unknown inputは、同じmetadata-freeな`NOT_FOUND`へ写像する。resource内容・種別、target ID、Solo ID、owner ID、actor ID、lifecycle状態、拒否理由、存在確認情報を含めない。HTTP status、TypeScript field名、Server実装は後続へ委ねる。
- SoloWorkspaceが正確に`active`の場合だけaccessを許可する。missing、unknown、inactive、deleted、archived、その他はfail-closedで拒否する。完全なlifecycle vocabulary、状態遷移、復旧、soft delete、retention、物理削除は確定しない。
- これはDEC-032の自動流用ではなくDEC-033のSolo固有判断であり、Solo Workspace全体はPROVISIONALのままとする。Completion、Public、Group移行、Asset共有、物理削除、retention、TST-034、物理schema、migration、actual Supabase / RLSは対象外とする。

### PER-031 Private visibility resolution

- Groupは`groups.id`、Group Postは`posts.group_id`、Group ZINEは`zines.group_id`を権威ある対象Groupの証拠とする。「Current ZINEの選定」と「指定されたPrivate ZINEのread authorization」は別責務とする。
- Private Assetは、アクセス対象となったPost、またはZINE / Page / Placement / AssetReferenceから続く権威あるprivate parent reference pathを要求する。bare Asset ID、object key、owner IDだけではreadを許可せず、別Groupに存在する別の参照は現在要求されたparent contextの権限を拡張しない。新しいAsset共有仕様は作らない。
- 対象GroupのMembershipが正確に`active`の場合だけPrivate readを許可する。unauthenticated、Membership欠落、別Group Membership、inactive、unknown、その他すべてをfail-closedで拒否する。この要件は完全なMembership lifecycle vocabularyを追加せず、read許可条件だけを確定する。
- unauthorizedとresource不存在は同一のmetadata-freeな`NOT_FOUND`とする。denialへGroup名、resource内容、resource種別、target ID、Group ID、Membership状態、拒否理由、存在確認情報を含めず、object ID差替えでも結果を変えない。TypeScript field名やHTTP mappingは、この意味を変えない範囲で後続local contract / Server packageが定義する。

## Public / Private boundary

- Public route、publish mutation、public derivative生成、Public featureは現在OFFとし、現在のTST-004 local contractにPublic derivative分岐を含めない。
- 友人10〜20人へのβ配布前にPublic実装準備を独立Work packageの必須対象とするが、準備はActivation承認ではない。
- Activationには別の明示Decision、Completed ZINEに対するMemberの公開承認、Private制作データと分離したPublic Snapshot / derivative、取消し / takedown、法務・Privacy・Security・visual・Accessibilityの人間Reviewを必要とする。具体的な承認者、取消し、takedown、UI、schema、providerはTBDとする。
- Client feature flagだけでPublicを有効化できないようにする。
- Private production tableとPublic snapshot tableを分ける。
- Public object keyからPrivate bucket pathを推測・取得できないようにする。
- Public snapshot生成時に許可済みfield / derivativeだけcopyする。
- Private Assetや元写真をPublic Readerへ直接公開しない。
- Private signed URLをPublic HTMLやanalyticsへ保存しない。
- Snapshot build失敗時に途中公開しない。
- Takedown時はPublic routeをfail closedで隠す。

## Threat model

| ID | Threat | Severity | Control |
|---|---|---|---|
| SEC-001 | Invite URL漏洩・再利用 | High | hash、expiry、one-time claim、identity照合、audit |
| SEC-002 | Object ID差替え | Critical | 各objectのRLS / authorization、BOLA test |
| SEC-003 | Private Storage URL露出 | Critical | private bucket、短命URL、public derivative分離 |
| SEC-004 | Clientでrole改変 | Critical | Server claim / DB roleのみ信頼 |
| SEC-005 | Completion / Approval偽造 | High | actor identity、unique approval、revision binding |
| SEC-006 | Lock競合・上書き | High | lease token、expected revision、conflict response |
| SEC-007 | 長尺 / 大容量Video濫用 | High | quarantine、actual duration / MIME / bytes検証、quota |
| SEC-008 | service key流出 | Critical | client禁止、secret manager、rotation runbook |
| SEC-009 | Admin誤操作 | Critical / High | least privilege、reconfirmation、audit、backup |
| SEC-010 | Analyticsへの個人情報 | High | allowlist properties、content禁止、retention |
| SEC-011 | 二重Post / 二重公開 | High | idempotency、unique constraints、state machine |
| SEC-012 | Account deletionで作品破損 | High | Login / Session即時失効、個人情報最小化domain User tombstone、post / asset / reference分離、無条件cascade禁止、review |
| SEC-013 | Public生成途中の露出 | Critical | fail closed、全Page成功後にatomic publish |
| SEC-014 | Feature flagによる権限代替 | High | RLS / Server permissionを常時適用 |
| SEC-015 | 一人によるMember除外・Group削除 | Critical / High | member snapshot承認、soft delete、revision、audit |
| SEC-016 | BackupからのPrivate Media漏洩 | Critical | encryption、独立Access、secret分離、restore audit、30日retention |
| SEC-017 | 他作者Stickerの無断再利用・改変・Group外利用 | High | same-group Server reuse grant、source author固定、Placementとsource分離、negative test、REV-004 Gate |
| SEC-018 | Photo切り抜き時の他作者Photo利用・外部送信・一時File残存 | High | self-owned source検証、端末処理優先、外部fallback禁止、temporary cleanup、Dependency / Privacy Gate |
| SEC-019 | Video production stagingの片方残存・長期保持・source識別子記録 | High | job-private app directory、Clip / Thumbnail一体cleanup、24時間上限、最小manifest、source URI / filename禁止 |

OWASP object-level authorizationをGroup、Post、ZINE、Page、Asset、Admin操作の全API / functionで検証する。

## Privacy data inventory

| Data | Purpose | Visibility | Retention |
|---|---|---|---|
| Email / Auth identity | 認証・招待 | User / authorized Platform Admin | TBD |
| username / profile | 作品内Credit / User表示 | Contextによる | TBD |
| Group membership | Private共同制作 | Group / authorized Platform Admin | TBD |
| Photo / processed Video | Post / ZINE | Privateまたはapproved public derivative | Reference rule + TBD |
| Original long Video | 端末処理だけ | Serverへ送らない | 端末任せ |
| Staged processed Clip / Thumbnail | foreground production preparation / Upload | job-private app directory | 両receipt後またはdiscard時は即時、未完了時は最大24時間 |
| Analytics event | β検証 | authorized Ops / Researcher | TBD |
| Observation note | 定性調査 | authorized Researcher | TBD |
| Page Doodle layer | Private ZINEの直接装飾 | ZINE participant | Page revision / Completed ZINEと同じ |
| Photo cutout Sticker | Private ZINE編集と作者Credit | 作者、同一Groupの許可されたparticipant | Reference rule + reuse grant TBD |
| Audit record | Security / Operation | authorized Platform Admin / reviewer | TBD |

## Data minimization

| ID | Privacy requirement |
|---|---|
| PRV-001 | Media内容、Comment本文、不要な位置情報をAnalyticsへ入れない。 |
| PRV-002 | ResearcherへEmailやPrivate Mediaを標準表示しない。 |
| PRV-003 | Error monitorへtoken、object URL、Media、本文を送らない。 |
| PRV-004 | Observation Noteはpseudonymous idと必要なtagを中心にする。 |
| PRV-005 | Platform Admin accessは目的、期間、操作をAuditする。 |
| PRV-006 | Original long VideoをServerへ送らない。 |
| PRV-007 | 公開snapshotには承認済みfieldとderivativeだけを含める。 |
| PRV-008 | Account停止、Profile非表示、Post削除、Asset削除を分離する。 |
| PRV-009 | Retention期間と削除例外をUserへ説明可能にする。 |
| PRV-010 | 第三者Service追加前に送信Data、目的、保持、移転をReviewする。 |
| PRV-011 | Storage Backupは暗号化し、App / Mobileと異なるAccess keyを使い、日次copyを30日後に削除する。 |
| PRV-012 | Platform AdminのPrivate Media AccessはIncident対応に必要な対象・期間だけとし、reasonとreadをAuditする。 |
| PRV-013 | Doodle / Sticker内容をAnalyticsへ送らず、他作者Sticker再利用は同一Private Groupへの明示許可とusername Creditに限定する。 |
| PRV-014 | Photo切り抜きは自己所有Photoの端末内処理を第一候補とし、失敗時に外部Serviceへ自動送信しない。一時Fileは保存完了または取消し後にcleanupする。 |
| PRV-015 | Video production stagingはprocessed Clip / selected Thumbnailと最小manifestだけをjob-private領域へ保持し、original source URI / filenameを永続化しない。両receipt後またはdiscard時は即時、未完了時は最大24時間で一体cleanupする。 |

## Account deletion

DEC-012に基づくβ方針。法務・Privacy Review後にUser向け説明を確定する。

1. Account停止受付時にLoginを停止し、active sessionを即時失効する。
2. Profileを直ちに通常表示から隠し、30日以内に削除または匿名化する。
3. Postを通常表示から即時削除する。
4. Completed ZINE内のCreditは`Deleted user`等へ匿名化し、参照中Assetは作品が参照する間保持する。
5. unreferenced Assetは削除起点から30日後にPrimary Storageから物理削除する。暗号化Backup copyは最終copyから30日以内に失効し、削除起点から最大約60日残る可能性をUser説明とPrivacy Reviewの対象にする。
6. Audit / legal retention。

一括cascade deleteを実装しない。

### DEC-036 Group Membership safety boundary

- Authアカウント削除時はLogin権限と全Sessionを直ちに失効する。作品、Membership、Auditとの整合に必要なdomain User記録は、個人情報を最小化したtombstoneとして必要期間保持し、Auth削除を起点とする無条件cascade物理削除を行わない。
- 同じUserとGroupの組合せに対する現在Membershipは一つだけとし、参加・退出・停止・再参加等の履歴とAuditを現在のauthorization evidenceから分離する。
- Group readを含むauthorizationは正確に`active`な現在Membershipだけを許可する。非active、missing、unknown、重複、矛盾を拒否し、重複・矛盾する現在Membershipを自動選択・優先しない。
- 重複・矛盾時はreadへ使わず、作成・更新もfail-closedで拒否し、監査可能な修復入口へ送る。denialからGroupの存在やMembership状態を漏らさない。
- 退出・除外・停止等の非active記録は監査と承認済み復旧のため直ちに物理削除しない。修復者、UI、通知、期限、自動修復、完全なstatus語彙、保持期間、復旧期限・手順、物理constraintは未確定である。
- `DEC-012`は`PROVISIONAL / EXPERT REVIEW`、`RSK-016`とMember除外 / Group削除feature OFFは維持する。既存Post / Assetの扱いを推測せず、actual RLSは`NOT READY`、M2は未合格のままとする。

### DEC-037 minimum Group-read RLS security boundary

- 認証identityはstable domain Userへのnullable unique Auth mappingを介して解決し、mapping欠落、tombstoned User、duplicate / contradictionを自動選択せずfail-closedとする。Auth IDをdomain User IDへ直接使用せず、物理mapping方式は未確定とする。
- Group readは同じUser / target Groupのcurrent Membershipがexact-oneで、その一件だけが正確に`active`の場合だけ許可する。一つのUserが複数Groupへ同時所属することは許され、各User / Group組合せを独立して判定する。
- RLS topologyはData APIへexposeしないboolean authorization helperを第一候補とする。helperはcallerからUser IDを受けず認証identityを内部解決し、target Groupだけを入力候補としてbooleanだけを返す。`SECURITY INVOKER` / `DEFINER`、owner、`search_path`等は未確定で、`DEFINER`採用時は別Security Reviewを必要とする。
- explicit minimum grantsを要求し、`anon` / `PUBLIC`へPrivate Group関連の不要な権限を与えない。internal identity、current Membership、history、Audit、helperをData APIへ直接公開せず、Mobileへservice roleを置かない。grantとRLSを別々に検証する。
- unauthorizedとnonexistentはDB / RLSでともに0 row相当とし、App / Serverで同一のmetadata-freeな`NOT_FOUND`へ変換する。service role等による存在確認fallbackを行わず、HTTP status / field名は未確定とする。
- negative testはunauthenticated、非Member、別Group、inactive、missing、duplicate、contradiction、Auth mapping欠落、tombstone、object ID差替え等を含み、local contract合格をactual RLS合格の代替にしない。fixture / harnessは未確定で、actual RLSは`NOT READY`、M2は未合格のままとする。

### DEC-038 relation foundation security boundary

- Auth削除は認証済みServer workflowが明示detachを先に行い、Auth mapping→Auth identityの`SET NULL`相当を第二防御にする候補とする。mapping欠落はfail-closedであり、Email一致だけの自動relinkを行わない。既発行JWT、中途失敗、Audit、retry、recoveryの具体的実装は未確定である。
- current Membership→domain User／Groupへの`RESTRICT`相当、domain dataへの`CASCADE`禁止、exact activeだけのauthorization、nonactive／missing／unknown／duplicate／contradictionのdenyを維持する。User／Group pairごとのcurrent一件、複数Group所属、User単独unique禁止、statusをunique keyへ含めない。
- local DB testはlocal disposable DBだけを対象とし、remote／linked環境で実行不能なguardを必須にする第一候補である。local contractやDB structural testはactual RLSの証明ではなく、RLS、grant、helper、`SECURITY DEFINER`、service roleのMobile配置は今回実装しない。

### DEC-040 relation foundation migration security boundary

- RLS／grant未実装のrelation foundationをData API公開面へ置かず、`private` schemaの`domain_users`、`groups`、`current_memberships`だけを最初の候補とする。現行exposed schema設定、Mobile access、service role境界は変更しない。
- Auth mappingのnullable unique／`SET NULL`相当、MembershipのUser／Group pair unique／`RESTRICT`相当、User単独unique禁止、statusをunique keyへ含めない、domain dataへの`CASCADE`禁止を維持する。
- active markerはNULL不可／default false候補とし、正確なactive以外を後続authorizationで許可しない。tombstone、完全status、RLS、helper、grant、history／Auditは今回の構造境界へ追加しない。
- structural testはsynthetic transaction内の構造、重複拒否、複数Group所属、Auth detach非cascadeだけに限定し、RLS、実Data、corruption fixture、constraint一時解除を含めない。
- local／linked対象は常に明示し、linked cloud testは別承認の補助証拠だけとする。target不明、Secret／password要求、未知Data／schema、破壊操作があれば停止する。

### DEC-042 Group Membership helper Security Review boundary

- `private.is_active_group_member(target_group_id uuid) RETURNS boolean`は認証identityを内部解決し、exact-one mapped domain Userとtarget Groupのexact-one current Membershipが`is_active=true`の場合だけtrue、NULL identity / target、unmapped、missing / inactive、別Group、duplicate / contradictionを含むその他すべてはfalseとする。
- Mobile / API roleへ`private.domain_users`、`private.groups`、`private.current_memberships`の直接read privilegeを与えないため、`SECURITY DEFINER`を条件付き例外として承認する。`SET search_path = ''`と全relation / function referenceのschema qualificationを必須とし、dynamic SQLと`LEAKPROOF`を禁止する。
- static migrationは`ALTER OWNER`またはowner roleをhardcodeせず、`CREATE FUNCTION`と`REVOKE EXECUTE FROM PUBLIC, anon, authenticated, service_role`を同一transaction内で実行した。helper-only migrationでは`authenticated`その他owner外roleへ`EXECUTE`をgrantしていない。RLS policy / enablementは対象外である。
- apply前の独立read-only Gateでmigrationの`current_user` / `session_user`、三private relationのexact owner、三ownerの一致、migration executorとの一致、prospective ownerのsuperuser / `BYPASSRLS` / `LOGIN` / API・Mobile-role状態を確認した。そのexact evidenceへのProduct Owner承認、Database apply承認、承認済みapply後のactual helper owner一致確認はそれぞれ別Gateとして完了した。
- `4d4d494655222fd992199a1e0bcbdb9b8741647b`の正確な3file static implementationとlocal static validationは完了した。isolated Codespace evidenceでは`current_user=session_user=postgres`、三private relation ownerもすべて`postgres`、prospective ownerは`SUPERUSER=false`、`BYPASSRLS=true`、`LOGIN=true`で、`anon` / `authenticated` / `service_role`ではない。Product Ownerはこのlocal-only prospective ownerを別承認した。
- 承認済みlocal migration applyはexit `0`、version `20260827000000`は`recorded=true`、helperはexactly one、actual ownerは`postgres`で承認済みownerおよび共通relation ownerと一致した。focused helper pgTAPはexit `0`、`Files=1`、`Tests=27`、PASSである。これはRLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integration、corruption behavior、linked / remote操作を実装・検証しない。M2は未合格、actual RLSは`NOT READY`のままとする。

### DEC-043 minimum Group identity read RLS local-only security checkpoint

- 最初のactual RLS対象はid-only `public.groups`のGroup identity readだけとし、rowの`id`が参照する権威ある`private.groups(id)`と現在の認証identityをDB内で照合する。SELECT policy conditionは`private.is_active_group_member(id)`だけを使用する。
- local-only migrationではRLSをenableし、FORCE RLSを使わず、`authenticated`だけを対象とするSELECT policy一件を作成した。`authenticated`へ`public.groups`の`SELECT`とhelperの`EXECUTE`だけを付与し、`private.domain_users`、`private.groups`、`private.current_memberships`への直接privilege、private schema USAGE、owner外の追加grant、`public.groups`の`INSERT` / `UPDATE` / `DELETE`を付与していない。
- Group settings、Post、ZINE、Asset、corruption fixture、HTTP `NOT_FOUND`実装は対象外である。既存PER-001 / PER-031、SEC-002 / SEC-008 / SEC-014、TST-004 / TST-061だけで追跡し、新しいIDを作成しない。
- isolated local Postgresではversion `20260828000000` recorded、actual owner `postgres`一致、policy / ACL catalog境界一致、focused RLS pgTAP 31/31 PASSを確認した。helper ACL testの初回2/27 failureはDatabase ACLではなくtest assertion反転で、`ef48983f9964df0c07b8ace6a5c556505dfe0afa`がtest / repository guardだけを修正し、corrected SHA-256 `67c0e4ffe1f5fed7c94ac9888be97a3609af662cc3ec70540b5ab3fa85e729be`で27/27 PASSとなった。
- 本checkpointはlocal-only minimum Group identity read RLS sliceだけを実装・検証する。corruption fixture / behavior、HTTP `NOT_FOUND`、broader Group content RLS、linked / remote Supabase、Production、formal staging、real dataは未実施で、M2は未合格、actual RLS全体は`NOT READY`のままとする。

### DEC-044 Group Post SELECT-only RLS local-only security checkpoint

- `public.posts`のreadは、rowの`group_id`を権威ある`private.groups(id)`へ結ぶ場合だけ対象とし、SELECT policy conditionは`private.is_active_group_member(group_id)`だけを使用する。role、creator、author、client stateはauthorization evidenceにしない。
- policy対象は`authenticated`だけとし、`public.posts`のSELECTだけをgrantする。`INSERT` / `UPDATE` / `DELETE` / `TRUNCATE` / `REFERENCES` / `TRIGGER`、private schema USAGE、private relation直接privilege、helper ACL変更は行わない。既存`public.groups`のRLS / grantも変更しない。
- missing / inactive / other Group / unmapped identity、helperがfalseを返すduplicateまたはcontradictory Membershipはdenyする。constraintをdrop / disableしてcorruption fixtureを作らず、corruption behaviorを実行済みとは扱わない。
- local pgTAPはTST-004 / TST-061のstructural、ACL、negative matrixを対象にするが、Database apply / reset / start / stop / test、linked / remote、Production、formal staging、real dataは別承認である。M2は未合格、actual RLS全体は`NOT READY`のままとする。

## Secret management

- env file、source、screenshot、issue、chatへproduction secretを貼らない。
- publishable keyとservice role keyを区別する。
- environmentごとにsecretを分離する。
- rotation、失効、所有者、最終更新日を運用手順へ記録する。
- Secret作成・入力・rotationは人間承認。

## Audit

最低field：

- actor pseudonymous ID。
- role。
- action。
- target type / ID。
- result。
- reason code。
- correlation ID。
- timestamp。
- minimal metadata。

Auditを通常Userが変更・削除できない。DB superuserレベルの完全なtamper-proofは保証しないため、Backupと外部Reviewを併用する。

## Security acceptance gates

- 非MemberでGroup / Post / ZINE / Assetをreadできない。
- 他MemberとしてApproval / lock / deleteできない。
- Private objectをPublic snapshot経由以外で取得できない。
- service role keyがbundle / source / logsにない。
- Permission testとtakedown / rollback testが通る。
- lockを持たないMemberがPage DoodleまたはSticker Placementを保存できず、Doodle Asset / Placementを作れない。
- 他作者Stickerをsame-group grantなしに再利用・改変できず、他作者Photoを切り抜き元に使えない。
- Photo切り抜きSticker sourceを参照中ZINEからcascade deleteせず、処理失敗時に外部送信やtemporary残存がない。
- Group設定、Member除外、Group削除の同権限・承認negative testが通る。
- Platform Admin / Researcher分離と期限付きPrivate Media Access testが通る。

## Expert Review

- Privacy Policy、利用規約、個人情報保護法、越境移転。
- 公開同意、肖像権、著作権、未成年。
- Account deletionと作品保持。
- RLS / Storage policy / Platform Admin権限。

## TBD

- Researcherのusername表示範囲。初期値は非表示。
- provider backupに残る削除Data、Public途中導入時のtakedown、signed URL期限。
- Photo切り抜きStickerの対応端末・保存形式、reuse grant取消し後の既存Placement、Credit匿名化。Photo切り抜きはTECH GATE、他作者再利用はREV-004前はOFF。

## Risks

- UIで非表示にしたため安全だと判断すること。
- Platform Adminの利便性を理由にservice roleを広く使うこと。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Auth / RLS / Privacy / Threat初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でPermission・Security・Privacy要件IDと未認証境界を補強 |
| 0.1.2 | 2026-07-21 | DEC-008〜010に基づきEmail OTPとCompletion snapshot権限を反映 |
| 0.1.3 | 2026-07-21 | DEC-011〜013に基づきPublic拒否、Account削除、Completion条件を更新 |
| 0.1.4 | 2026-07-21 | DEC-016〜017に基づきResend AuthとGroup同権限を定義 |
| 0.1.5 | 2026-07-21 | DEC-018〜020に基づきBackup Privacy、Group破壊操作、Platform Role Matrixを確定 |
| 0.1.6 | 2026-07-22 | DEC-022に基づきDoodle / Sticker作成・再利用Permission、Privacy、Threatを追加 |
| 0.1.7 | 2026-07-22 | DEC-023に基づきPage Doodle、Photo切り抜き、同一Group Sticker再利用のPermission / Privacy境界を追加 |
| 0.1.8 | 2026-08-03 | DEC-031に基づきVideo job-private staging、最小manifest、24時間local cleanupのPrivacy / Threat境界を追加 |
| 0.1.9 | 2026-08-03 | DEC-032に基づきPER-031のPrivate帰属証拠、active-only read、metadata-free NOT_FOUNDとPublic準備 / Activation境界を追加 |
| 0.1.10 | 2026-08-03 | DEC-033に基づきPER-019のSolo owner evidence、read / create / update / remove分離、metadata-free NOT_FOUND、active-only accessを追加 |
| 0.1.11 | 2026-08-03 | DEC-034に基づきPER-002のrequested Group / active Membership evidence、active Group、TST-058固有NOT_FOUND、Invite発行との分離を追加 |
| 0.1.12 | 2026-08-04 | DEC-035に基づきrecipient-bound Inviteのsecret / log境界、RLS / Server transaction責任分担、両層negative integration test要件を追加 |
| 0.1.13 | 2026-08-08 | DEC-036に基づきAccount削除時のdomain User tombstone、active-only現在Membership、重複・矛盾fail-closed、非active保持とcascade禁止を追加 |
| 0.1.14 | 2026-08-08 | DEC-037に基づきAuth mapping、exact-one Group read、non-exposed helper、minimum grants、metadata-free denial、negative-test境界を追加 |
| 0.1.15 | 2026-08-08 | DEC-038に基づきAuth detach二層防御、delete action候補、active-only marker、local-only test guard境界を追加 |
| 0.1.16 | 2026-08-10 | DEC-040に基づきnon-exposed relation、非cascade constraint、fail-closed marker、safe structural test、local／linked target明示境界を追加 |
| 0.1.17 | 2026-08-26 | DEC-042に基づきSECURITY DEFINER例外、empty search_path、ACL、prospective-owner / post-apply owner分離Gateを追加 |
| 0.1.18 | 2026-08-28 | DEC-042 helperのlocal-only prospective-owner承認、apply、actual-owner一致、27-test PASSと未実施RLS / remote境界を同期 |
| 0.1.19 | 2026-08-28 | DEC-043に基づきid-only public.groups SELECT policy、authenticated最小grant、private直接権限禁止境界を追加 |
| 0.1.20 | 2026-08-30 | DEC-043 local-only RLS / ACL適用、owner一致、31-test / corrected 27-test evidenceと未実施broader / remote境界を同期 |
| 0.1.21 | 2026-09-07 | DEC-044のGroup Post SELECT-only RLS、最小grant、private直接権限禁止とlocal-only実行Gateを追加 |
