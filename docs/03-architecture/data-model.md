# Logical and Physical Data Model

**Status:** DRAFT  
**Version:** 0.1.20
**Last updated:** 2026-09-07
**Owner:** Technical reviewer / Data owner  
**Canonical responsibility:** 論理Entity、関係、物理Schema候補、制約、時刻  
**Related documents:** [Security](access-privacy-security.md)、[Media](media-publication-lifecycle.md)、[Recovery](../05-operations/recovery-migrations-rollbacks.md)  
**Source references:** SRC-001  
**Decision references:** DEC-001、DEC-004〜DEC-006、DEC-009〜DEC-023、DEC-028、DEC-030〜DEC-040、DEC-042〜DEC-045
**Requirement IDs:** DAT-001〜DAT-034

## Model原則

- UUID等の内部IDを公開権限とみなさない。
- created_at / updated_atはUTC。
- ThemeとPost gateに使用したgroup_local_dateを保存する。
- Soft delete、visibility、物理Asset削除を分離する。
- Public snapshotとPrivate production modelを分離する。
- PlacementはAssetを非破壊参照する。
- Enum値は任意文字列にせずmigrationで管理する。
- すべてのCritical mutationはrevisionまたはtransactionを持つ。
- DoodleはPage revision内のPage-local drawing layerとし、AssetやPlacementへ変換しない。
- Sticker sourceとPage Placementを分離し、固定同梱Stickerと技術Gate通過後のPhoto切り抜きStickerを識別する。
- 他作者Stickerの同一Private Group内再利用許可はClient flagではなくServerで検証可能なrecordとして扱う。
- Videoは一つのAsset aggregateがprimary Clipと一つのimmutable Thumbnail derivativeを所有し、両objectを別々にREADYへしない。
- Video ProcessingJobはAsset aggregateと両object identityを一つのjobで所有し、UploadAttemptはServer発行idempotency scopeの下で両Upload状態を結ぶ。

## Logical model

| ID | Entity | Purpose | Key relations |
|---|---|---|---|
| DAT-001 | User | Auth identityとのdomain対応 | Profile、Membership |
| DAT-002 | Profile | username、display情報、timezone | User |
| DAT-003 | Group | Private制作単位 | Membership、Invite、ZINE |
| DAT-004 | Membership | UserとGroupの同権限な関係 | status |
| DAT-005 | Invite | 招待・claim | Group、inviter、claimed user |
| DAT-006 | GroupSettings | timezone、color等 | Group |
| DAT-007 | SoloWorkspace | Userの一人制作単位 | Solo ZINE |
| DAT-008 | Theme | theme dateと表示内容 | Group local date |
| DAT-009 | Post | THEME / OTHER / FREE投稿 | User、workspace、Asset |
| DAT-010 | Asset | 保存実体の台帳。Videoはprimary Clipとimmutable Thumbnail derivativeを持つ一つのaggregate | Photo / Video、AssetDerivative |
| DAT-011 | UploadAttempt | upload / foreground retry / Server発行idempotency scope | actor、operation、ProcessingJob、Clip / Thumbnail upload state |
| DAT-012 | ProcessingJob | Video二objectの検証・一体昇格 / cleanup | Video Asset aggregate、Clip / Thumbnail identity |
| DAT-013 | Zine | 制作中・Completed作品 | Group / Solo、Page |
| DAT-014 | Page | ZINEの順序付きPage | Placement、PageLock |
| DAT-015 | Placement | Assetの非破壊配置 | Page、Asset |
| DAT-016 | PageLock | Page単位lease | Page、Membership |
| DAT-028 | PageRevision | Page保存履歴と復旧 | Page、editor Membership |
| DAT-017 | CompletionProposal | 固定revisionと承認対象snapshotのReview | Zine |
| DAT-018 | CompletionApproval | Proposal対象Memberごとの回答 | Proposal、CompletionEligibleMember |
| DAT-027 | CompletionEligibleMember | Proposal作成時の承認対象Membership snapshot | Proposal、Membership |
| DAT-019 | PrimaryTheme | ZINEの主要Theme | Zine、Theme |
| DAT-020 | PublicSnapshot | 公開専用の不変表現 | Completed Zine revision |
| DAT-021 | AssetReference | ZINE / SnapshotからAsset参照 | Asset |
| DAT-022 | ThemeCorrectionRequest | Theme訂正申請 | requester、reviewer |
| DAT-023 | PlatformRole | 7bam全体のPLATFORM_ADMIN / RESEARCHER権限 | User |
| DAT-024 | ObservationNote | Researcher観察 | pseudonymous subject |
| DAT-025 | AnalyticsEvent | β行動Event | pseudonymous ids |
| DAT-026 | AuditRecord | 重要操作履歴 | actor、target |
| DAT-029 | GroupSettingRevision | Group設定変更履歴 | Group、actor、revision |
| DAT-030 | GroupActionProposal | Member除外 / Group削除の承認対象snapshot | Group、proposer、target Member候補 |
| DAT-031 | GroupActionApproval | Group action対象Memberごとの承認 | GroupActionProposal、Membership |
| DAT-032 | PageDoodleLayer | 固定penでPage上へ直接描くPage-local stroke layer | Page、PageRevision、editor Membership |
| DAT-033 | EditorSticker | 固定同梱または自己所有Photo切り抜きの再配置可能Sticker | bundled catalogまたはprivate Asset、creator、Placement |
| DAT-034 | StickerReuseGrant | 他作者Stickerを同一Private Group内で新規再利用する明示許可 | EditorSticker、grantor、Group、status |

## Core relations

~~~text
User ─ Membership ─ Group
Group ─ Zine ─ Page ─ Placement ─ Asset
Page ─ PageLock
Zine ─ CompletionProposal ─ CompletionApproval
Completed Zine revision ─ PublicSnapshot
Page ─ PageRevision ─ PageDoodleLayer
Page ─ Placement ─ EditorSticker ─ optional Asset
User ─ EditorSticker ─ StickerReuseGrant ─ Group
Asset ─ AssetReference ─ Zine / PublicSnapshot
Video Asset ─ immutable Thumbnail derivative
Video Asset ─ ProcessingJob ─ Clip / Thumbnail object identity
ProcessingJob ─ UploadAttempt ─ Clip / Thumbnail upload state
~~~

## Private authorization evidence

DEC-032〜DEC-034は新Entityや物理schemaを追加せず、論理関係をPrivate authorizationの証拠として使う。

### DEC-032 Group authorization evidence

- Groupは`groups.id`、Group Postは`posts.group_id`、Group ZINEは`zines.group_id`を権威ある対象Groupの帰属証拠とする。「Current ZINEの選定」と「指定されたPrivate ZINEのread authorization」は別責務とする。
- Private Assetは、要求されたPost、またはZINE / Page / Placement / AssetReferenceから`assets`へ続く権威あるprivate parent reference pathから対象Groupを解決する。bare Asset ID、`assets.object_key`、`assets.owner_id`だけでは許可しない。
- 同じAssetへの別参照が別Groupに存在しても、現在要求されたparent contextの権限を拡張しない。この境界から新しいAsset共有仕様を推測しない。
- 解決した対象Groupに対する`memberships.status`が正確に`active`の場合だけreadを許可し、unauthenticated、Membership欠落、別Group、inactive、unknown、その他は拒否する。完全なMembership lifecycle vocabularyはここで追加しない。

### DEC-033 Solo authorization evidence

- 論理上のSoloWorkspaceは権威あるowner identityを持つ。Solo Workspaceはそのidentity、Solo Postは要求されたPostからSoloWorkspaceへのrelation、Solo ZINEは要求されたZINEからSoloWorkspaceへのrelationによってownerを解決する。
- Solo Assetは、要求されたPost、またはZINE / Page / Placement / AssetReferenceから続くprivate parent contextを通じてSoloWorkspaceへ到達できる場合だけ判定する。bare Asset ID、object key、`assets.owner_id`、author IDだけではaccessを許可しない。
- 同じAssetへの別参照が別Workspaceに存在しても、現在要求されたparent contextの権限を拡張しない。この境界からGroup移行やAsset共有仕様を推測しない。
- readは既存resource、createはowner actorと新規resourceを対象SoloWorkspaceへ固定できる証拠、update / 通常表示からのremoveは既存resourceをSoloWorkspaceへ再解決した証拠を要求する。removeは物理削除を意味しない。
- 解決したSoloWorkspaceが正確に`active`の場合だけaccessを許可する。これは論理authorization evidenceであり、完全なlifecycle vocabulary、物理table / field、SQL、schema、migration、RLS policyを確定しない。
- Physical schema candidateの`posts.solo_id`、`zines.solo_id`、`assets.owner_id`、`author_id`その他の候補fieldは、それ単独ではaccess許可の権威ある証拠にしない。

### DEC-034 Invite creation authorization evidence

- TST-058のlocal authorizationは、認証済みactor identity、requested target Group identity、両者を結ぶ権威あるMembershipを別の論理evidenceとして受け取り、actor、Group、Membershipのrelationが一致することを要求する。
- Membershipとtarget Groupがどちらも正確に`active`の場合だけInvite作成要求を許可する。evidence欠落、別Group、identity不一致、重複・矛盾、unknown input、missing / unknown / inactive / deleted / archived / その他のGroup状態はfail-closedで拒否する。
- `groups.created_by`候補、Group Admin相当、PlatformRoleはMembershipの代替authorization evidenceにしない。Platform Roleを持つUserも、target Groupのactive Membershipがある場合だけMember根拠で許可する。
- このrelationは論理authorization evidenceだけを確定し、完全なGroup lifecycle、状態遷移、soft delete、復旧、table、field、SQL、schema、migration、RLS policy、Server queryを確定しない。
- DAT-005のinviter relationと、recipient、token、Invite recordに必要な物理fieldは未確定のままとする。DEC-034のlocal contractはtoken、Invite record、Email、Membershipを作成せず、Invite claim固有のtransition、receipt、idempotency、Membership作成を流用しない。

### DEC-035 Invite record logical boundary

- Inviteは意味上、一つのGroup、発行時点の権威ある`active`なinviter Membership evidence、一つのEmail recipient identityへ結び付く。
- raw tokenは保存せず照合用hashだけを保存し、one-time claim、expiry、未使用時revocationを必須意味とする。unused、claimedまたはused、revoked、expiredを区別できるようにする。
- Invite作成requestにはcreation idempotencyを要求し、同じrequestの再送で複数の有効Inviteを誤作成しない。
- AuditはInvite identity、Group relation、inviter evidence、作成 / 取消 / claimのactor・時刻・結果へ最小化する。raw Email、raw token、Secretはlog、analytics、通常Audit payloadへ残さない。
- Email正規化、token format / entropy、具体的expiry、hash algorithm、rate-limit、物理field / constraint名は後続技術選定とする。この論理境界はInvite発行、claim、Membership作成、物理schema、SQL、migration、RLS policy、Server functionを実装しない。

## Physical schema candidate

名称はM0 / M2のschema reviewで確定する。ここでは責務と必須制約を示す。

### Identity / Group

| Table | Key fields | Required constraints |
|---|---|---|
| users | id、auth_user_id、status、deleted_at | auth_user_id unique |
| profiles | user_id、username、display_name、timezone | username unique / normalized rule TBD |
| groups | id、status、created_by、created_at | private default |
| memberships | id、group_id、user_id、status、joined_at | active group_id + user_id unique。Group内role列を作らない |
| invites | id、group_id、token_hash、email_hash候補、expires_at、claimed_at、revoked_at | token_hash unique、one claim |
| group_settings | group_id、display_name、timezone_iana、timezone_locked_at、settings_mode、color_token、icon_token、revision、updated_by | group_id unique、timezone / settings_modeはβ中immutable、expected revision更新 |
| group_setting_revisions | id、group_id、revision、actor_membership_id、changed_fields、created_at | group_id + revision unique、append-only application rule |
| group_action_proposals | id、group_id、kind、target_membership_id nullable、status、membership_revision、proposed_by、created_at | one active same-kind proposal候補、kind enum |
| group_action_eligible_members | proposal_id、membership_id、eligible_at | proposal + membership unique、作成後immutable |
| group_action_approvals | proposal_id、membership_id、decision、decided_at | eligible proposal memberだけ、proposal + membership unique |

この`invites`行を含む物理schema候補はDEC-034またはDEC-035によって確定済みschemaへ格上げされない。DEC-035はGroup relation、active inviter evidence、Email recipient binding、one-time / expiry / revocation / used-state、creation idempotency、最小Auditの意味だけを確定する。Email正規化、token format / entropy、具体的有効期間、hash方式、rate limit、timeout、fieldとconstraint名は後続技術選定へ残す。

### Theme / Post / Media

`posts`の下記候補は完全physical schemaではない。DEC-044でacceptedなのは、Group Postに限る`public.posts`の`id uuid NOT NULL PRIMARY KEY`（DEFAULTなし）、`group_id uuid NOT NULL REFERENCES private.groups(id) ON DELETE RESTRICT`、`group_local_date date NOT NULL`だけである。`group_id`はこのsliceではNOT NULLで、Group ownershipは`public.posts.group_id → private.groups.id`だけを使う。Solo、author、Asset、content、Theme、type、status、timestamp、deletion、exactly-one-workspace constraintはunresolved / candidateのままとする。

| Table | Key fields | Required constraints |
|---|---|---|
| themes | id、theme_date、title、description、palette_token、version | theme_date / audience rule TBD |
| posts | id、author_id、group_id nullable、solo_id nullable、theme_id nullable、post_type、status、group_local_date、asset_id、deleted_at | exactly one workspace、post_type enum |
| assets | id、owner_id、media_type、storage_class、object_key、mime、bytes、duration_ms、status、deleted_at | object_key unique、video duration <= 5000 after validation。Video rowはprimary Clipを表す |
| asset_derivatives | id、asset_id、kind、object_key、sha256、bytes、status | asset_id + kind unique。Video Thumbnailは一つのimmutable derivative |
| upload_attempts | id、actor_id、operation、processing_job_id、server_idempotency_scope、clip_upload_status、thumbnail_upload_status、status、error_code | actor + operation + server_idempotency_scope unique。両object stateを同じattemptで保持 |
| processing_jobs | id、asset_id、kind、clip_object_key、thumbnail_object_key、status、attempt_count、started_at、finished_at | one active job per Video Asset aggregate。両object identityを同じjobへ固定 |

Post type enum候補：THEME、OTHER、FREE。  
Media type enum：PHOTO、VIDEO、STICKER。Bundled StickerはApp catalogで管理し、Photo切り抜きStickerだけをprivate STICKER Asset候補とする。
Asset status候補：PENDING、QUARANTINED、VALIDATING、READY、RETAINED、DELETION_QUEUED、DELETED、FAILED。

### ZINE / Editor

| Table | Key fields | Required constraints |
|---|---|---|
| zines | id、group_id nullable、solo_id nullable、status、revision、completed_revision、primary_theme_id | exactly one owner workspace |
| pages | id、zine_id、position、revision、status | zine_id + position unique |
| placements | id、page_id、asset_id nullable、editor_sticker_id nullable、transform、crop、z_order、revision、source_author_id nullable | exactly one source。DoodleをPlacementへ保存しない |
| page_locks | page_id、holder_membership_id、lease_token_hash、expires_at、heartbeat_at | one active lock per page |
| page_revisions | id、page_id、revision、editor_membership_id、snapshot、created_at | page_id + revision unique、snapshotはPlacementとvalidated Doodle layerを含む。直近20件かつ最大30日 |
| page_doodle_layers | page_revision_id、fixed_pen_version、coordinate_space、strokes、cleared | page_revision_id unique、validated / bounded stroke schema、白紙background Assetなし |
| completion_proposals | id、zine_id、target_revision、primary_theme_id、status、proposed_by、cancel_reason、created_at | one active proposal per zine、primary_theme_id required |
| completion_eligible_members | proposal_id、membership_id、user_id、eligible_at | proposal + membership unique、作成後immutable |
| completion_approvals | proposal_id、membership_id、decision、decided_at | eligible proposal memberだけ、proposal + membership unique |
| asset_references | id、asset_id、ref_type、ref_id、state | reference uniqueness |
| editor_stickers | id、creator_id nullable、kind、catalog_key nullable、source_asset_id nullable、status、reuse_policy、deleted_at | kind = BUNDLED / PHOTO_CUTOUT。exactly one source。Bundledはimmutable、Photo cutout creatorはsource Photo ownerと一致 |
| sticker_reuse_grants | id、editor_sticker_id、granted_by、group_id、status、granted_at、revoked_at | creatorだけが同一Private Groupへgrant、active sticker + group uniqueness |

Placementのtransform / crop schemaはDesign prototype後に確定する。Arbitrary codeやunvalidated JSONを保存しない。
Doodle stroke encodingは固定penだけを表し、実行可能codeや任意brush dataを受け付けない。Photo切り抜きStickerのraster形式、size上限、reuse grant取消し後の既存PlacementはM4 schema reviewで確定する。Grant不明時に新規再利用を許可しない。


### Publication / Operations

| Table | Key fields | Required constraints |
|---|---|---|
| public_snapshots | id、zine_id、source_revision、status、public_slug、published_at、hidden_at | slug unique、source revision immutable |
| public_snapshot_pages | snapshot_id、position、render_data / derivative refs | snapshot + position unique |
| theme_correction_requests | id、requester_id、target_type、target_id、reason_code、status、reviewer_id | audit required |
| platform_roles | user_id、role、granted_by、granted_at、revoked_at | role enum、protect last PLATFORM_ADMIN |
| observation_notes | id、researcher_id、subject_pseudonym、tags、note、created_at | raw personal data minimization |
| analytics_events | id、event_name、event_version、occurred_at、dedupe_key、properties | dedupe_key unique where required |
| audit_records | id、actor_id、action、target_type、target_id、result、metadata、occurred_at | append-only application rule |
| idempotency_records | actor_id、operation、key、request_hash、status、result_ref、expires_at | composite unique |

## Completion constraint

βではProposal target revisionに対し、Proposal作成transaction時点でGroup Membershipの`status = active`である全Memberを`completion_eligible_members`へsnapshotし、その全員のApprovalを必要とする。

- Proposal後に参加したMemberは、進行中Proposalの承認対象へ追加しない。
- snapshot対象Memberが離脱・削除・inactive化された場合、Serverは進行中Proposalを取消し、既存Approvalを無効化する。残るMemberで新しいProposalを作成する。
- Clientが承認対象集合を指定・変更することはできない。
- Primary Theme未選択ではProposalを作成できない。
- 24時間のpending stateは作らず、最後のeligible member承認transactionでZINEを即時Completed / lockedへ遷移する。

## Other gate

本人・group_local_date単位で、completed THEME Postが存在する場合だけOTHER作成を許可する。UIだけでなくServer mutationで検証する。

## Timezone

- profile timezone：User表示補助であり、GroupのTheme / gate判定には使わない。
- group timezone：Group作成時にIANA timezoneを一つ選択し、β中は変更不可。
- group_local_date：Server受信時刻をGroup timezoneへ変換した判定結果をPost等へ保存する。
- Client clockやClient timezoneを権威として扱わない。
- IANA timezoneのDST規則を使い、UTC timestampから過去のgroup_local_dateを都度再計算して変更しない。

## Group governance

- Group Admin Roleは作らず、active Membershipは同じGroup権限を持つ。
- Inviteはactive Member全員が作成できる。
- Group作成者は作成時に`settings_mode = LOCKED | MEMBER_EDITABLE`を選ぶ。mode自体はβ中変更不可で、作成後の作成者に特別権限を与えない。
- `LOCKED`では通常設定変更をServerが拒否する。`MEMBER_EDITABLE`ではactive Member全員がdisplay name、color、iconをexpected revision付きで変更でき、Audit、revision、全Member通知を残す。
- timezoneとsettings mode自体はDEC-009 / 019によりβ中固定する。
- 本人退出は本人が直接実行できる。他Member除外はtargetを除く提案時active Member全員、Group削除は提案時active Member全員の承認を必要とする。
- Group action proposal作成後にMembership集合が変化した場合、Serverはproposalと既存approvalを取消す。Group削除はsoft deleteから開始し、Asset参照・保持を壊すcascade deleteを行わない。

## Soft delete / retention

- posts.deleted_atで通常表示から除外。
- asset_referencesが存在するAssetはRETAINED。
- Page DoodleはPage revision / Completed ZINEの一部として保持する。Photo切り抜きSticker AssetはPlacement / ZINEから参照中は物理削除しない。
- 未参照Assetだけ30日復旧期間後にdeletion queueへ。
- Account停止時はsessionを即時失効し、Profileを30日以内に削除または匿名化する。
- 参照中AssetはAccount / Post削除だけでcascade deleteしない。最後の参照終了後に30日期間を開始する。
- Public snapshotは初期βでは作成しない。法的例外とprovider backup残存はEXPERT REVIEW。

### DEC-036 Group Membership safety logical boundary

- Authアカウント削除時はLogin権限とSessionを直ちに失効する一方、作品、Membership、Auditとの整合に必要なdomain User記録を個人情報最小化tombstoneとして必要期間保持し、Auth削除起点の無条件cascade物理削除を行わない。具体的保持日数、tombstone内容、完全削除、Backup消去、法務・Privacy条件は未確定で、`DEC-012`は`PROVISIONAL / EXPERT REVIEW`のままとする。
- 同じUserとGroupの組合せに対する現在Membershipは一つだけとし、過去の参加・退出・停止・再参加等の履歴とDAT-026 AuditRecordを現在のauthorization evidenceから分離する。
- 重複・矛盾する現在Membershipを自動選択・優先せず、read許可へ使わない。作成・更新もfail-closedで拒否し、監査可能な修復入口を必要とする。
- authorizationでは正確に`active`な現在Membershipだけを許可し、非active、missing、unknown、重複、矛盾を拒否する。退出・除外・停止等の非active記録は監査と承認済み復旧のため直ちに物理削除しない。
- 物理table / field / constraint、event schema、status enum、再参加transition、完全なlifecycle語彙、保持期間、復旧期限・手順、修復者、UI、通知、自動修復は未確定である。既存Physical schema candidateを確定済みに格上げせず、`RSK-016`とMember除外 / Group削除feature OFFを維持し、既存Post / Assetの扱いを推測しない。

### DEC-037 Group RLS technical logical boundary

- Auth identityとは別にstableでopaqueなdomain User identityを持ち、domain UserからAuth identityへのmappingを論理上nullableかつuniqueとする。Auth IDをdomain User IDとして直接使用しない。独立Auth mapping relationはmulti-identity、複数provider、mapping履歴が必要になった場合の将来候補とし、mappingの物理field / relation / FK方式は未確定とする。
- current Membershipは同じUserとGroupの組合せごとに一件だけとし、history / Auditを別責務にする。一つのUserは複数Groupへ同時所属でき、この境界はUser全体を一Groupへ制限しない。
- 正常writeでは同じUser / Groupのcurrent重複を作らせず、authorization readでも該当current evidenceがexact-oneで、その一件だけが正確に`active`であることを要求する。duplicate active、active＋nonactive contradiction、mapping欠落、tombstoned Userはfail-closedとする。
- constraint / index、current / historyの物理relation、mapping表現、status vocabulary、再参加transition、corruption fixtureは未確定であり、既存Physical schema candidateを確定済みに格上げしない。actual RLSは`NOT READY`のままとする。

### DEC-038 relation foundation physical-candidate boundary

- User、Group、Membershipのphysical IDはDatabase生成random UUID v4を第一候補とし、Auth identityと同じidentityにしない。具体的な型名、生成式、field名、constraint名、migrationは未確定である。
- 最小βはdomain User内のnullable unique Auth mappingを第一候補とする。mapping欠落、duplicate、tombstoneはfail-closedであり、Email一致だけの自動relinkを行わない。独立mapping relationはmulti-identity、複数provider、mapping履歴が必要になった場合だけ再判断する将来候補である。
- current Membership→domain User／Groupは`RESTRICT`相当、Auth mapping→Auth identityは`SET NULL`相当を第一候補とし、domain User、Membership、Group、作品、Auditへの`CASCADE`を使わない。物理FK、delete action、完全削除lifecycleは未実装である。
- current Membershipはauthorization用の最小active／nonactive markerを第一候補とし、exact activeだけを許可する。User／Group組合せごとのcurrent一件、User単独unique禁止、一つのUserの複数Group所属、statusをunique keyへ含めない境界を維持する。完全status vocabulary、enum、history event、再参加transition、retentionは未確定である。

### DEC-040 relation foundation migration physical boundary

- 最初のadditive relation foundationはData APIへexposeしない`private` schemaの`domain_users`、`groups`、`current_memberships`三relationに限定する。current Membershipを物理名でもhistory／Auditから分離し、現行exposed schema設定は変更しない。
- 三relationのprimary identityはDatabase生成random UUID v4候補とする。`domain_users`はidentityとnullable Auth mapping、`groups`はidentity、`current_memberships`はidentity、User／Group参照、NULL不可でdefault false候補のactive markerだけから開始する。PII、完全lifecycle、timestamp、tombstone detailは含めない。
- Auth mappingはnullable uniqueかつ`auth.users` primary key参照／`SET NULL`相当、current MembershipのUser／Group参照はNULL不可／`RESTRICT`相当とする。User／Group pair全体をuniqueにし、User単独unique、statusを含むunique、domain dataへの`CASCADE`を使用しない。
- pair uniqueはUser、Group順、Group参照／lookup用non-unique index一件を最小候補とする。後続RLS query plan、history／Audit constraint、repair workflow、performance thresholdは確定しない。
- これは物理名と構造境界の承認であり、SQL、migration file、Database relation、RLS、function、grant、pgTAP fileを作成したことを意味しない。

### DEC-042 Group Membership helper physical boundary

- 実装済みhelper identityは`private.is_active_group_member(target_group_id uuid) RETURNS boolean`で、callerからUser IDを受けず認証identityを内部解決する。
- 対象Groupについて、認証identityからdomain Userへのmappingがexact-oneで、そのUserの`private.current_memberships`該当行がexact-oneかつ`is_active=true`の場合だけtrueとする。NULL identity、NULL target、unmapped User、missing / inactive Membership、別Group、duplicate / contradictionを含むその他はfalseとする。
- relation / function referenceはすべてschema-qualifiedなstatic SQLとし、dynamic SQLを使わない。環境固有owner名をSQLまたは後続pgTAPへhardcodeせず、`ALTER OWNER`をmigrationへ含めない。
- `4d4d494655222fd992199a1e0bcbdb9b8741647b`はhelper migration、focused pgTAP、repository guardの正確な3fileを実装した。migration SHA-256は`e537b9f193dd1856a164ffec6dd2d3449641a8bc39195048dc2d42893fa4b512`、pgTAP SHA-256は`4d62ce1948af78dff01e40bb77b2d7e7e6e5201b49f1292b3deec881b2156b51`で、既存foundation migrationと54-test artifactは不変である。
- 2026-08-27 isolated local-only apply後、version `20260827000000`は`recorded=true`、helper functionはexactly one、actual ownerは承認済み`postgres`かつ三private relationの共通ownerと一致した。RLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integration、corruption fixture / behavior、linked / remote applyは未実施であり、M2は未合格、actual RLSは`NOT READY`のままとする。

### DEC-043 minimum Group identity read RLS local-only physical checkpoint

- 最初のactual RLS対象は、権威ある内部identity `private.groups(id)`を参照するid-only `public.groups` Group identity readに限定する。local-only relationは`id uuid PRIMARY KEY REFERENCES private.groups(id) ON DELETE RESTRICT`だけを持ち、一つのinternal Group identityに一つのpublic identity rowを対応させる。
- `public.groups`へGroup settings、name、color、icon、timezone、mode、lifecycle、Post / ZINE / Asset relation、その他のfieldを追加しない。`private.groups`その他private relationをData APIへexposeしない。
- `705fc5f2bbafe2cedf0813c68853d5dccdba05c5`がmigration `20260828000000`を含む承認済み4file static artifactを実装した。migration SHA-256は`4b715cd51a2f39f27cbbbf0900330fc3df8230683f186797d6da97fd321de057`で、isolated local Postgresへのapplyはexit 0、recorded=true、actual relation ownerは承認済み`postgres`と一致した。
- これはlocal-only minimum identity relation checkpointである。linked / remote Supabase、Production、formal staging、real dataへの適用、Group settings / content relation、corruption fixture / behaviorは未実施で、M2は未合格、actual RLS全体は`NOT READY`のままとする。

### DEC-044 Group Post physical foundation local-only checkpoint

- `public.posts`はGroup Postだけを置くbase tableとして、`id`、`group_id`、`group_local_date`の正確な三columnから開始する。`id`はuuid primary keyだがDEFAULTを持たず、write / createのID生成責務は後続Decisionへ残す。
- `group_id`はNULL不可で`private.groups(id)`への`ON DELETE RESTRICT` foreign keyとする。Solo relation、polymorphic workspace、author、Asset、content、Theme、type、status、timestamp、deletionはこのrelationへ含めない。既存の完全Post candidateは、この三column slice以外をacceptedへ昇格させない。
- relation、RLS、grantのstatic artifactはlocal-only pgTAP実行承認待ちである。linked / remote / Production / formal staging / real dataへのapply、complete Post schema、Solo schema、write semanticsは未実施・未承認であり、M2は未合格、actual RLS全体は`NOT READY`のままとする。

## Index candidate

- current_memberships(group_id)（DEC-040 first-package候補。User／Group pair uniqueは別constraintとし、statusをunique keyへ含めない）。
- posts(group_id, group_local_date, status)。
- posts(author_id, group_local_date, post_type, status)。
- pages(zine_id, position)。
- asset_references(asset_id, state)。
- analytics_events(event_name, occurred_at)。
- audit_records(target_type, target_id, occurred_at)。
- group_setting_revisions(group_id, revision)。
- group_action_proposals(group_id, status, kind)。

実測なしにIndexを増やさず、Permission queryに必要なものを優先する。

## TBD

- field名、enum、username rule、provider backup / legal retention。
- Group / Soloの統合方式。
- Inviteのinviter / recipient / token物理field、Group lifecycle enum、作成idempotency、Audit、rate limit、timeout。
- Doodle stroke encoding、Photo切り抜きSticker形式・端末対応、reuse grant取消し後のDraft / Completed Placement。
- Placement schema、public snapshot render schema。

## Risks

- Logical modelとSupabase tableを同一視し、変更容易性を失うこと。
- JSONへ権限や重要状態を埋め込み、RLSで検証できなくすること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Logical / physical draft |
| 0.1.1 | 2026-07-21 | DEC-009〜010に基づき固定Group timezoneとCompletion eligible member snapshotを定義 |
| 0.1.2 | 2026-07-21 | DEC-011〜013に基づきPublic OFF、30日Retention、即時Completionを定義 |
| 0.1.3 | 2026-07-21 | DEC-014 / 017に基づきPage revision履歴とGroup settings modeを定義 |
| 0.1.4 | 2026-07-21 | DEC-019〜020に基づきGroup設定履歴・破壊操作承認・Platform Roleを追加 |
| 0.1.5 | 2026-07-22 | DEC-022に基づきEditorGraphic、再利用許可、非破壊Placementと保持境界を追加 |
| 0.1.6 | 2026-07-22 | DEC-023に基づきPageDoodleLayerとSticker Assetを分離し、Photo切り抜き・同一Group grant候補を追加 |
| 0.1.7 | 2026-08-03 | DEC-031に基づきVideo Asset aggregate、immutable Thumbnail derivative、二object ProcessingJob、UploadAttempt scopeを確定 |
| 0.1.8 | 2026-08-03 | DEC-032に基づき既存group_idとprivate parent reference pathをPrivate readのauthorization evidenceとして明確化 |
| 0.1.9 | 2026-08-03 | DEC-033に基づき物理schemaを増やさずSoloWorkspace owner relationとPost / ZINE / Assetの論理authorization evidenceを明確化 |
| 0.1.10 | 2026-08-03 | DEC-034に基づきactor / target Group / active Membership / active Groupの論理Invite authorization evidenceと発行処理の分離を追加 |
| 0.1.11 | 2026-08-04 | DEC-035に基づきrecipient-bound Inviteの論理relation、lifecycle、creation idempotency、最小Audit境界を追加し、物理schema候補を未確定のまま維持 |
| 0.1.12 | 2026-08-08 | DEC-036に基づきdomain User tombstone、現在Membership / 履歴分離、重複・矛盾拒否、active-only authorizationと非active保持の論理境界を追加 |
| 0.1.13 | 2026-08-08 | DEC-037に基づきstable domain User / nullable unique Auth mapping、User / Group組合せごとのcurrent一件、read exact-oneの論理境界を追加 |
| 0.1.14 | 2026-08-08 | DEC-038に基づきUUID v4、nullable unique mapping、FK delete action、最小active／nonactive markerのphysical-candidate境界を追加 |
| 0.1.15 | 2026-08-10 | DEC-040に基づきinternal schema、三relation名、最小column、pair unique、非cascade FK、Group lookup indexのmigration物理境界を追加 |
| 0.1.16 | 2026-08-26 | DEC-042に基づきprivate Group Membership helperのidentity、exact-one active、qualification、owner非hardcode境界を追加 |
| 0.1.17 | 2026-08-28 | DEC-042 helperの正確な3file実装、local-only apply、recorded version、actual owner一致と未実施RLS境界を同期 |
| 0.1.18 | 2026-08-28 | DEC-043に基づきprivate Group identityを参照するid-only public.groupsと非拡張物理境界を追加 |
| 0.1.19 | 2026-08-30 | DEC-043 id-only public.groupsのlocal-only apply、recorded state、actual owner一致と非拡張境界を同期 |
| 0.1.20 | 2026-09-07 | DEC-044のGroup Post 3-column physical foundationを完全Post candidateと分離して追加 |
