# Acceptance, Accessibility, and Traceability

**Status:** DRAFT  
**Version:** 0.1.24
**Last updated:** 2026-09-07
**Owner:** QA / Product Owner / Accessibility reviewer  
**Canonical responsibility:** Acceptance Test、Accessibility基準、Requirement追跡表、品質Gate  
**Related documents:** [Product](../00-governance/product-scope-terms.md)、[Flows](../01-experience/flows-and-states.md)、[Security](../03-architecture/access-privacy-security.md)  
**Source references:** SRC-001、W3C WCAG 2.2  
**Decision references:** DEC-001〜DEC-045
**Requirement IDs:** TST-001〜TST-085、ACC-001〜ACC-013

## Test levels

| Level | Purpose |
|---|---|
| Unit | gate、state reducer、validation、date、idempotency helper |
| Integration | Database constraint、RLS、Storage policy、Server function |
| Component | Loading / Empty / Error / Accessibility state |
| E2E | InviteからCompleted Readerまで |
| Manual visual | iPhone、motion、font、gesture、media |
| Recovery | Backup restore、migration、rollback、feature disable |

## Quality gate

PHASE 6またはβ開始には以下が必要。

- Critical = 0。
- High = 0。
- 重要TBDが明示され、対象機能が無効または承認済み。
- Core flowのE2Eが成功。
- Permission / RLS negative testが成功。
- Backup / Restore / Rollback rehearsalが成功。
- 相対Link切れ0。
- Requirement ID重複0。
- 人間による主要画面のvisual acceptance。

## Acceptance Tests

### Auth / Private Group

| ID | Given / When / Then |
|---|---|
| TST-001 | 一つのGroup、発行時点の権威あるactive inviter Membership evidence、一つのEmail recipient identityへ結び付く有効な未使用Inviteを、同じEmail identityで本人認証してclaimすると、Membershipが一つだけ作成され、Inviteはclaimedまたはusedとなる。 |
| TST-002 | expired / revoked / claimedまたはused Invite、recipient identity不一致ではGroup情報を表示せず参加できない。raw Email、raw token、Secretをfailure result、log、analytics、通常Audit payloadへ残さない。 |
| TST-003 | 同じInvite作成requestを再送しても複数の有効Inviteを作らず、同じInvite claimを再送しても二重Membershipを作らない。同じUserとGroupの組合せごとの現在Membershipは一つだけとし、一つのUserが別々の複数Groupへ同時所属することは許す。過去の履歴 / Auditを現在のauthorization evidenceへ混在させず、重複・矛盾する現在Membershipは自動選択せず、作成・更新をfail-closedで拒否する。 |
| TST-004 | Group、Group Post、指定Private ZINE、Private Assetは、権威ある対象Group帰属を解決し、そのGroupの現在Membershipが一つだけ存在して正確に`active`な場合だけreadできる。unauthenticated、Membership欠落、別Groupのactive Member、inactive / unknown / その他のMembership、重複・矛盾する現在Membership、object ID差替え、resource不存在は、Group名、resource内容・種別、target ID、Group ID、Membership状態、拒否理由、存在確認情報を含まない同一のmetadata-freeな`NOT_FOUND`となる。Current ZINE選定は指定Private ZINEのread authorizationと分離し、Private Assetは要求されたprivate parent reference pathで判定する。Public OFF中はPublic derivative例外をこのtestへ含めない。 |
| TST-039 | 有効なEmail OTPで認証でき、OTP・session tokenがlog / analytics / URLへ残らない。 |
| TST-040 | incorrect / expired / used OTPを拒否し、AccountやInviteの存在を推測できる詳細Errorを返さない。 |
| TST-041 | OTP request / verifyの反復が承認済みServer rate limitで拒否され、無制限にEmail送信・試行できない。 |
| TST-055 | Resend custom SMTPから招待済みTest addressへ6桁OTPを送信・認証でき、非招待Userを自動作成しない。 |
| TST-056 | OTPは10分で失効し、同一Emailの60秒以内再送とProject 30通/時超過を拒否する。 |
| TST-057 | Sessionは最大30日で、重要操作は15分以内の再認証を要求し、Account停止・削除で全Sessionが失効する。 |
| TST-058 | DEC-034のlocal Invite creation authorizationとして、認証済みactor identity、requested target Group identity、両者を結ぶ権威あるMembershipが一致し、Membershipと論理Groupがどちらも正確に`active`の場合だけInvite作成要求を許可する。Group作成者、Group Admin相当、Platform Admin、Researcherは代替evidenceにせず、Platform Roleを持つUserもtarget Groupのactive Membershipがある場合だけMember根拠で許可する。unauthenticated、非Member、別Group Member、inactive / unknown Membership、missing / unknown / inactive / deleted / archived / その他の非activeまたは不存在Group、creator / Platform Roleという属性だけ、evidence欠落・identity不一致・重複・矛盾、unknown input、不正入力、内部例外は、Group名、Group ID、actor ID、Membership状態、存在確認、拒否理由を含まない同一のmetadata-freeな`NOT_FOUND`となる。これはDEC-032 / TST-004 read contractの自動流用ではない。token / Invite record / Email / Membership作成、recipient binding、token policy、有効期間、通常取消、hash方式、作成idempotency、Audit、rate limit、timeout、DB、claimはこのlocal authorization testの対象外とする。 |
| TST-062 | LOCKED Groupでは作成者を含む全Memberの設定変更を拒否し、MEMBER_EDITABLEでは全active Memberがname / color / iconを変更できる。 |
| TST-063 | Group設定saveはexpected revision不一致で上書きせず、成功時はrevision / Auditと全Member向けApp内通知を作る。 |
| TST-064 | Group timezoneとsettings modeの変更をUIだけでなくServerでも拒否する。 |
| TST-065 | active Memberは本人だけを直接退出でき、退出時に進行中Completion / Group action proposalを取消・再計算する。最後のactive Member退出は再認証付きGroup soft deleteとして扱う。 |
| TST-066 | 他Member除外はtarget以外の提案時active Member全員の承認なしに実行できず、Membership集合が変わると既存承認を無効化する。 |
| TST-067 | Group削除は提案時active Member全員の承認と再認証なしに実行できず、soft delete後も参照中ZINE Assetを物理削除しない。 |

DEC-035のactual integrationでは、Private row readを含むTST-004と、Invite発行 / claim / Membership作成を含むTST-001〜003・TST-058の該当境界について、RLSと認証済みServer functionの双方へnegative integration testを要求する。local contract合格をactual RLS / Server function合格の代替にしない。SQL、policy名、function名、security definer / invoker設定はこの追跡で確定しない。

### Theme / Other / Time

| ID | Given / When / Then |
|---|---|
| TST-005 | 本人の当日completed THEME PostがないとOTHER mutationをServerが拒否する。 |
| TST-006 | 本人のTHEME uploadがfailedではOTHERを解放しない。 |
| TST-007 | 本人のTHEME Post完了後はOTHERを作成できる。 |
| TST-008 | Group内の他Memberだけが投稿しても本人のOTHERは解放されない。 |
| TST-009 | Group固定IANA timezoneとServer時刻から算出・保存したgroup_local_dateが日付境界とDSTでも一貫する。 |
| TST-042 | Client clock / timezoneを変更しても同じServer時刻・GroupではThemeと投稿gateのgroup_local_dateが変わらない。 |

### Photo / Delete / Asset

| ID | Given / When / Then |
|---|---|
| TST-010 | Photo upload再送でPost / Assetを重複作成しない。 |
| TST-011 | Post削除後はToday、Group、Profile、素材一覧から消える。 |
| TST-012 | 削除PostのAssetがCompleted ZINEから参照中ならReaderで維持される。 |
| TST-013 | 未参照Assetだけが削除起点から30日後に物理削除候補になる。参照中は削除候補にしない。 |
| TST-045 | 未参照Assetを30日未満では物理削除せず、30日経過後のapproved jobだけが削除できる。 |
| TST-046 | Authアカウント停止・削除でLogin権限とSessionを即時失効し、Profileを非表示にする。作品、Membership、Auditとの整合に必要なdomain User記録は個人情報最小化tombstoneとして必要期間保持し、Auth削除起点の無条件cascade物理削除を行わない。DEC-012の30日以内のProfile削除・匿名化境界後も参照中ZINE Assetを壊さず、具体的保持日数、tombstone内容、完全削除、Backup消去、法務・Privacy条件は未確定とする。 |

### Editor / Completion

| ID | Given / When / Then |
|---|---|
| TST-014 | Member AがPage 1をlock中でもMember BはPage 2をlockできる。 |
| TST-015 | Member BはAのPage lockを使ってPage 1を保存できない。 |
| TST-016 | stale revisionのPage saveは上書きせずconflictを返す。 |
| TST-017 | Proposal対象revisionが変わると既存Approvalを無効化する。 |
| TST-018 | βではProposal作成時のeligible Membership snapshot全員が承認するまでCompletedにならない。 |
| TST-019 | 他MemberのApprovalを代理実行できない。 |
| TST-020 | Completed ZINEは通常Editorから変更できない。 |
| TST-043 | Proposal後の新規Memberは承認対象へ追加されず、eligible memberが離脱・削除・inactive化された場合はProposalと既存Approvalを無効化する。 |
| TST-047 | Primary Theme未選択ではCompletion Proposalを作成できない。 |
| TST-048 | 最後のeligible member承認と同じServer transactionでZINEがCompleted / lockedになり、24時間pending stateを作らない。 |
| TST-049 | Page lockは60秒leaseで20秒heartbeatにより更新され、期限切れlockを別Memberが安全に取得できる。 |
| TST-050 | lease確認不能時にEditorがread-onlyへ移り、再接続後はexpected revision一致時だけ未送信操作を保存する。不一致時は自動mergeしない。 |
| TST-051 | Undo / Redoが直近20操作で機能し、Serverの直近20 Page revisionが最大30日の範囲で復旧に使える。 |

DEC-041のEditor内Asset tray判断には新しいTest IDを作らない。Group Homeから`SCR-EDT-001`へ入り、独立Asset Library画面・routeを経ずにGroup-scoped Photoを選択する経路はTST-037で、Private Assetの対象Group・active Membership・private parent reference境界はTST-004で、Page単位lockとEditor復旧はTST-014〜016・TST-049〜051で追跡する。PublicとVideoのOFF境界はTST-044・TST-025を維持し、TST-075〜079のPhoto切り抜き・他作者Sticker reuseをDEC-041による有効化証拠にしない。

### Doodle / Sticker Editor

| ID | Given / When / Then |
|---|---|
| TST-070 | 有効なPage lockを持つMemberが現在Page上へDoodleを直接描き、expected revision付きPage-local drawing layerとして保存できる。白紙Doodle Asset / Placementは生成されない。 |
| TST-071 | lockを持たないMember、期限切れlock、stale revisionではPage DoodleまたはSticker Placementを保存できない。 |
| TST-072 | β Doodle UIは固定pen、Undo / Redo、layer全消去だけを提供し、brush / palette / eraser / stroke単位選択を表示しない。全消去はUndoできる。 |
| TST-073 | 固定同梱Stickerを選び、Move / Scale / Rotate、z-orderをsource変更なしでPage revisionへ保存できる。 |
| TST-074 | Completed ZINEではDoodle / Sticker編集が拒否され、Doodle layerはCompleted Page revisionの一部として保持される。 |
| TST-075 | Photo切り抜きTECH GATE有効時も本人所有Photoだけを入力にでき、端末内処理のunsupported / failed時に外部Serviceへ自動送信せずtemporary fileをcleanupする。 |
| TST-076 | 他作者Stickerは同一Private Groupを対象とする有効なreuse grantがある場合だけ新規配置でき、source内容・author・username Creditを変更できない。 |
| TST-077 | reuse grantがGroup不一致 / denied / unknown / revoked / network errorの場合、新規PlacementをServerが拒否し、Client表示だけで許可しない。 |
| TST-078 | Photo切り抜きStickerのMove / Scale / Rotate、z-order、Undo / Redoはsource Stickerを変えずPage revisionへ保存される。 |
| TST-079 | Photo切り抜きSticker sourceはDraft / Completed ZINEから参照中に物理削除されず、固定同梱StickerにMember Creditを誤表示しない。 |
| TST-080 | Doodle固定pen、Undo / Redo、全消去、Sticker選択、Placement変形、Photo処理状態を色やgestureだけに依存せず操作・理解できる。 |

### Reader / Public

| ID | Given / When / Then |
|---|---|
| TST-021 | ReaderはCompleted ZINEだけを表示する。 |
| TST-022 | Public ReaderはPrivate production table / objectを直接参照しない。 |
| TST-023 | Snapshot生成が一部失敗した場合、どのPageも公開状態へ切り替えない。 |
| TST-024 | Public approvalのないCompleted ZINEはPublic routeから取得できない。 |
| TST-044 | 初期βではPublic UIを表示せず、publish mutation、Public route、derivative生成をServerが拒否する。 |

### Video

| ID | Given / When / Then |
|---|---|
| TST-025 | M5 feature flag無効時にVideo投稿入口を表示・実行しない。 |
| TST-026 | processed Clipと選択済みdevice-generated Thumbnailだけをuploadし、original long VideoをServerへ送らない。 |
| TST-027 | Server inspectionが6秒以上、偽MIME、上限超過fileを拒否する。 |
| TST-028 | failed / retryで一つのVideo Postだけがcompletedになる。 |
| TST-029 | Reduced Motion / Data SaverではVideoを自動再生しない。 |
| TST-052 | 認証済みServer orchestrationがopaque identityを発行し、iPhoneで処理した1〜5秒Clipと選択済みThumbnailを別々のimmutable quarantine objectとして一つのjobへ結ぶ。ClientのSHA-256・bytes申告だけでは合格にせず、選択元の長尺VideoをServerへ送らない。 |
| TST-053 | isolated workerがClipとThumbnailの保存済みbytesからSHA-256・bytesを独立再計算し、両方の合格後だけ各検査済みobjectをmove / copy / 再圧縮せず同一objectとしてprivate Assetへ論理昇格する。 |
| TST-054 | ClipまたはThumbnailの検査失敗、discard、orphan時はPost / READY Assetを作らず、両objectを一組としてAccess拒否し、承認済み期限内に冪等cleanupする。 |
| TST-081 | measurement harnessのcleanup-first outputをproduction Upload sourceとして受け付けず、production preparationが別のjob-private app stagingへClip / Thumbnailだけを生成する。 |
| TST-082 | ClientがClip / Thumbnail両方のprovisional SHA-256・bytesを計算する前はServer job発行requestを作れず、original source URI / filenameをmanifestまたはrequestへ含めない。 |
| TST-083 | 両Upload receipt確認後だけlocal Clip / Thumbnail / manifestを一体削除し、片方だけのreceiptまたは削除を完了扱いにしない。 |
| TST-084 | User discard時は即時、未完了jobは作成から最大24時間でlocal Clip / Thumbnail / manifestを冪等cleanupし、期限超過や残存を失敗にする。 |
| TST-085 | 初期βはforegroundの明示User retryだけを許可し、自動background Uploadを開始しない。一つのVideo Asset aggregate、ProcessingJob、UploadAttempt scopeから重複Postや独立READY objectを作らない。 |

### Admin / Recovery

| ID | Given / When / Then |
|---|---|
| TST-030 | Researcherは仮名化Analytics / Observation以外をreadできず、Email、Private Media、Secret、Member変更、公開、削除、role変更を拒否される。 |
| TST-031 | 最後のPlatform Adminを削除・降格できず、role変更は15分以内の再認証とAuditを要求する。 |
| TST-032 | Git管理migrationをsynthetic Test dataで検証し、人間承認後にisolated stagingへ適用する。事前に検証項目と復旧手順を記録し、承認済みBackupから復元して、data lossなしに戻せる場合はrollback、恐れがある場合はforward-fixを判断できる。 |
| TST-059 | Database Backupが毎日成功し、最終成功時刻・利用可能世代・pre-migration確認を記録できる。 |
| TST-060 | Private Storage objectの日次暗号化copy、inventory / checksum、各copyの30日retention、Appとは別Access keyを検証し、Primary削除済みcopyが通常Appからreadできないことを確認する。 |
| TST-061 | isolated stagingへDBとStorageを復元し、Asset照合、RLS negative test、Core readを実行してRPO / RTO各24時間以内を記録する。 |
| TST-068 | Platform AdminのPrivate Media Accessはreason / incident ID / target / expiryなしでは発行できず、readをAuditし、期限後は拒否する。 |
| TST-069 | Platform AdminであってもProduction restore / deleteを人間承認なしに実行できない。 |

### Solo / Primary Theme / Correction / Core

| ID | Given / When / Then |
|---|---|
| TST-033 | Solo Workspace、Solo Post、Solo ZINE、Solo Assetの各resourceでread / create / update / 通常表示からのremoveを分離する。readは既存resource、createはowner actorと対象SoloWorkspaceへの固定、update / removeは既存resourceから権威あるSoloWorkspace ownerを再解決し、Workspaceが正確に`active`の場合だけowner本人へ許可する。Solo Post / ZINEは要求resourceからのSoloWorkspace relation、Solo Assetは要求されたPostまたはZINE / Page / Placement / AssetReferenceから続くprivate parent contextを要求し、bare Asset ID、object key、`assets.owner_id`、author ID、別Workspaceの別参照だけでは許可しない。User AによるUser Bの各resource操作、unauthenticated、resource不存在、object ID差替え、owner evidence不足、unknown input、missing / unknown / inactive / deleted / archived / その他のlifecycle状態は、resource内容・種別、target ID、Solo ID、owner ID、actor ID、lifecycle状態、拒否理由、存在確認情報を含まない同一のmetadata-freeな`NOT_FOUND`となる。removeは物理削除を意味せず、Completion、Public、Group移行、Asset共有、物理削除、retention、TST-034、actual RLSはこのtestに含めない。 |
| TST-034 | DEC-035の最小Private Solo Completionとして、正確に`active`なSoloWorkspaceのowner本人による明示操作だけが、Group Member Approvalなしで対象revisionをCompletedへ固定でき、自動完了せず、同じCompleted revisionを後から書き換えられない。Public化、Public Snapshot、Group移行、Asset共有は行わずPublicをOFFに保ち、Group Completion ruleを自動流用しない。ページ数、必須内容、Primary Theme、空ページ、active lock、完成後の再編集は後続判断であり、このtestでは確定しない。 |
| TST-035 | Group CompletionではPrimary ThemeがProposal対象revisionに保存され、未選択ではCompletion Proposalを作成できない。DEC-035のPrivate Solo Completionへこの条件を自動流用しない。 |
| TST-036 | Theme Correctionは許可RoleだけがReviewでき、requester、target、reason、reviewer、結果をAuditへ残す。 |
| TST-037 | InviteからPhoto Theme Post、Group progress、Page edit、全員Approval、Completed Readerまでを一つのE2Eで完了できる。 |
| TST-038 | Analytics payloadにMedia内容、Comment本文、raw Email、Invite token、Secret、不要な位置情報が含まれず、通常Audit payloadもraw Email / raw token / Secretを含まない。 |

DEC-036は新しいTest IDを作らず、TST-003で現在Membership一件・履歴分離・重複作成 / 更新拒否、TST-004でactive-only readと重複・矛盾拒否、TST-046でSession即時失効・domain User tombstone・cascade禁止、TST-058で重複・矛盾Invite authorization拒否、TST-065〜067で非active化・soft delete・参照保持を追跡する。重複・矛盾の監査可能な修復入口は必要条件だが、修復者、UI、通知、期限、自動修復、物理constraintは未確定である。`RSK-016`が解決するまでMember除外 / Group削除はfeature OFFで、TST-065〜067の追跡はActivationを意味しない。local docs / contract合格をactual RLS合格の代替にしない。

DEC-037は新しいTest IDを作らず、TST-003でUser / Group組合せごとのcurrent一件、複数Group所属、write重複防止を追跡し、TST-004でexact-one active read、unauthenticated、非Member、別Group、inactive、missing、duplicate、contradiction、Auth mapping欠落、tombstone、object ID差替え、unauthorized / nonexistentの同一外部結果を追跡する。TST-046でAuth mapping切離しとdomain User保持、TST-061でgrant、RLS、non-exposed helper、synthetic data、isolated staging、migration / forward-fix境界を追跡する。helperのcross-Group misuse、`anon` / `PUBLIC`直接呼出し、service roleによる存在確認fallback禁止もnegative integration対象とする。Production constraintを弱めないfixture、pgTAP / 別harness、HTTP status / field名は未確定で、local contract合格をactual RLS合格の代替にしない。

DEC-038は新しいTest IDを作らず、TST-003でDatabase生成opaque identity、User / Group組合せごとのcurrent一件、User単独uniqueを使わない複数Group所属、statusをunique keyへ含めないwrite境界を追跡する。TST-004でexact active以外のdeny、TST-046でAuth detach、mapping欠落、tombstone、domain dataへのcascade禁止、TST-061でlocal disposable DB、remote／linked実行不能guard、corruption fixture cleanupを追跡する。既存Test IDの追跡は実装・pgTAP file・commandを作成せず、local contract合格をactual RLS合格の代替にしない。

DEC-039は新しいTest IDを作らない。`7bam-dev`で将来実行されるrelation-foundation structural testはTST-003／TST-046の補助証拠に限定し、TST-061のisolated staging、restore、RLS negative test合格として数えない。local disposable DB再現、empty DB migration、corruption fixture、remote誤実行guard、rollback／rebuild、restore rehearsalの未実行項目を明示し、relation foundation合格だけでTST-004、actual RLS、M2を合格にしない。実在する友人Dataをfixtureへ使わず、cloudでcorruption fixture、constraint一時解除、破壊的negative testを実行しない。

DEC-040は新しいTest IDを作らない。TST-003で三relationのDatabase生成identity、User／Group pair unique、複数Group所属、User単独unique禁止、status込みunique禁止を追跡し、TST-046でnullable unique Auth mapping、Auth削除時のmapping `SET NULL`相当、domain data非cascadeを追跡する。structural pgTAP候補はschema／relation／column／default／PK／unique／FK delete action／indexとsafe synthetic transactionだけを扱い、RLS、helper、grant、corruption fixture、実Dataを含めない。linked cloud結果は補助証拠であり、TST-004、TST-061、actual RLS、M2の合格へ昇格させない。file作成、静的監査、target確認、preview、apply、testを別Gateとして検証する。

DEC-042は新しいTest IDを作らず、TST-004とTST-061だけへ追跡する。`4d4d494655222fd992199a1e0bcbdb9b8741647b`は一つのhelper migration、一つのfocused helper pgTAP、既存`tests/repository.test.mjs` guard更新の正確な3fileを実装し、既存`20260810000000` migrationと合格済み54-test Relation Foundation pgTAPは変更していない。static validationはfocused 46/46、typecheck、targeted lint、diff checksがPASSした。full lintはscope外`.tmp/ui-bridge-plugin/UI-Bridge-v0.1/code.js`の既存49 errorsによりFAILし、成功扱いしない。migration / pgTAP SHA-256はそれぞれ`e537b9f193dd1856a164ffec6dd2d3449641a8bc39195048dc2d42893fa4b512`、`4d62ce1948af78dff01e40bb77b2d7e7e6e5201b49f1292b3deec881b2156b51`である。Product Owner提供のisolated Codespace evidenceに基づくprospective owner `postgres`の別承認、local apply exit `0`、version recorded、helper exactly one、actual-owner一致、focused helper pgTAP exit `0` / 27 tests PASSまで完了した。production constraintは弱めず、corruption fixtureはなくbehaviorは未検証である。RLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integrationは未実施で、TST-004 / TST-061 / actual RLS / M2は未合格のままとする。linked / remote、Production、formal staging、real dataへこの証拠を昇格させない。

DEC-043は新しいTest IDを作らず、最初のactual RLS sliceを既存TST-004とTST-061だけへ追跡する。`705fc5f2bbafe2cedf0813c68853d5dccdba05c5`はid-only `public.groups`、`private.groups(id)`へのprimary-key / RESTRICT foreign-key identity対応、RLS enablement、`private.is_active_group_member(id)`だけを使用するSELECT policy、`authenticated`のtable `SELECT`とhelper `EXECUTE`だけのACLをstatic実装した。migration / focused pgTAP SHA-256は`4b715cd51a2f39f27cbbbf0900330fc3df8230683f186797d6da97fd321de057`、`c9dcb2cf5af6ca2b8917a1974feafff10b809a19ca5f4529f38ac0e3f4556c04`である。isolated local Postgresではapply exit 0、version recorded、actual owner `postgres`一致、unauthenticated / nonmember / inactive / unmapped / 別Group denyを含むfocused RLS pgTAP 31/31 PASSを確認した。更新したhelper pgTAPの初回実行はPUBLIC / authenticated ACL assertionの演算子反転により2/27 FAILしたが、catalog監査ではDatabase ACLが承認境界どおりであることを確認した。`ef48983f9964df0c07b8ace6a5c556505dfe0afa`はtestとrepository guardだけを修正し、corrected SHA-256 `67c0e4ffe1f5fed7c94ac9888be97a3609af662cc3ec70540b5ab3fa85e729be`で27/27 PASSした。`INSERT` / `UPDATE` / `DELETE`、private schema USAGE / private relation直接privilege、Group settings、Post / ZINE / Asset、corruption fixture / behavior、HTTP `NOT_FOUND`実装はこのsliceへ含めない。このlocal-only evidenceをlinked / remote、Production、formal staging、broader actual RLS、M2の合格証拠にしない。

DEC-044は新しいTest IDを作らず、`public.posts`の正確な三column、`private.groups(id)`へのRESTRICT FK、idのDEFAULTなし、RLS enablement、`authenticated` SELECTだけのACL、private直接権限なし、active / nonmember / inactive / other Group / unmappedのnegative matrixを既存TST-004 / TST-061で追跡する。focused pgTAPはproduction constraintを弱めず、duplicate / contradictory behaviorをhelperがfalseとなる既存boundaryとして扱い、corruption fixtureを作成しない。Database apply / reset / start / stop / test、linked / remote、Production、formal staging、real dataは未実行・別承認であり、local static artifactをM2またはactual RLS全体の合格証拠にしない。

## Accessibility requirements

基準：WCAG 2.2 AAを最低目標とする。https://www.w3.org/TR/WCAG22/

| ID | Requirement |
|---|---|
| ACC-001 | 通常文字は4.5:1以上、大きな文字は3:1以上のcontrastを目標。 |
| ACC-002 | 操作targetは最低24×24 CSS pxを下回らず、主要操作は44×44相当を内部目標。 |
| ACC-003 | 色だけで選択、Error、lock、approvalを表さない。 |
| ACC-004 | Icon buttonに意味のあるaccessibility labelを付ける。 |
| ACC-005 | Dynamic Type / 文字拡大で主要contentとbuttonを失わない。 |
| ACC-006 | safe area、notch、home indicatorへ主要操作を重ねない。 |
| ACC-007 | Keyboard表示時に入力・submit・closeを操作できる。 |
| ACC-008 | Swipe / drag / pinchに必要なtap代替を提供する。 |
| ACC-009 | Reduced MotionでParallaxと非必須Motionを停止する。 |
| ACC-010 | Data SaverでVideo preload / autoplayを停止する。 |
| ACC-011 | Screen readerのfocus orderを視覚順と一致させる。 |
| ACC-012 | 日本語 / 欧文、Theme、username、Pageを理解可能な順で読み上げる。 |
| ACC-013 | Direct DoodleとSticker Placementは固定pen、Undo / Redo、layer全消去、保存、Move / Scale / Rotate、Photo処理状態をgestureだけに依存させず、screen readerで状態と該当する作者を理解できるようにする。 |

## Manual device matrix

βはiOSのみ。具体機種は参加者端末一覧をM0で記録する。

- 最小画面の現役参加端末。
- 標準画面。
- 大きな文字。
- VoiceOver。
- Reduced Motion。
- Low Data Mode / Data Saver相当。
- Light / Darkは採用方針TBD。
- poor network、offline、background復帰。

## Traceability

この表は要件本文を複製せず、正本ID同士を接続する。

| Concern | Principle / Scope | Flow / Screen | State | Data | Permission / Security | Event | Test |
|---|---|---|---|---|---|---|---|
| Private Group | PRN-004、SCP-004 | FLW-001、FLW-009、SCR-GRP-001 | STA-001、STA-011〜012 | DAT-003〜006、DAT-029〜031 | PER-001〜002、PER-021〜024、PER-031、SEC-001〜004、SEC-014〜015 | ANL-GRP-001、ANL-GOV-001 | TST-001〜004、TST-039〜041、TST-055〜058、TST-062〜067 |
| Public ZINE | SCP-010 | FLW-007、SCR-RDR-001 | STA-007 | DAT-020〜021 | PER-013 | ANL-PUB-001 | TST-022〜024、TST-044 |
| Group / Solo | SCP-006〜007 | SCR-GRP-001、SCR-SOLO-001 | STA-001、STA-006 | DAT-003、DAT-007 | PER-001、PER-019 | ANL-WSP-001 | TST-033〜034 |
| Theme / Other / Free | PRN-003、SCP-006 | FLW-002、SCR-TOD-001〜002 | STA-002 | DAT-008〜009 | PER-003〜004 | ANL-PST-001 | TST-005〜009 |
| Photo / Video | SCP-006、SCP-008 | FLW-003〜004、SCR-CAP-001 | STA-003〜004 | DAT-009〜012 | PER-003、PER-006 | ANL-MED-001 | TST-010、TST-025〜029、TST-052〜054、TST-081〜085 |
| Post削除 | PRN-004 | FLW-008 | STA-008 | DAT-009〜010、021 | PER-005、PER-017 | ANL-DEL-001 | TST-011〜013、TST-045〜046 |
| ZINE参照 / Asset保持 | PRN-003 | FLW-008、SCR-RDR-001 | STA-008 | DAT-015、021 | PER-006、PER-017 | ANL-DEL-001 | TST-012〜013、TST-045〜046 |
| Editor lock | SCP-007 | FLW-005、SCR-EDT-001 | STA-005 | DAT-014〜016、DAT-028 | PER-008〜009 | ANL-EDT-001 | TST-014〜016、TST-049〜051 |
| Doodle / Sticker Editor | SCP-007、SCP-011 | FLW-005、FLW-010、SCR-EDT-001 | STA-005、STA-013 | DAT-014〜016、DAT-028、DAT-032〜034 | PER-008〜009、PER-028〜030、SEC-017〜018 | ANL-EDT-001 | TST-070〜080 |
| Final Review | SCP-007 | FLW-006、SCR-REV-001 | STA-006 | DAT-017〜018、DAT-027 | PER-010〜012 | ANL-ZIN-001 | TST-017〜020、TST-043、TST-047〜048 |
| Primary Theme | SCP-007 | SCR-REV-001 | STA-006 | DAT-019 | PER-020 | ANL-ZIN-001 | TST-035、TST-047 |
| Theme correction | SCP-006 | SCR-ADM-001 | STA-010 | DAT-022 | PER-014 | ANL-ADM-001 | TST-036 |
| Time zone | SCP-006 | FLW-002 | STA-002 | DAT-002、006、008〜009 | PER-003〜004 | ANL-PST-001 | TST-009、TST-042 |
| Platform Admin | SCP-009 | SCR-ADM-001 | Platform role / incident access | DAT-023、026 | PER-014〜018、PER-025〜027、SEC-009、SEC-016 | ANL-ADM-001 | TST-030〜031、TST-068〜069 |
| Data削除 | PRN-004 | FLW-008 | STA-008 | DAT-009〜010、021、026 | PER-017 | ANL-DEL-001 | TST-011〜013、TST-045〜046 |
| Core funnel | β仮説 | FLW-001〜006 | STA-001〜006 | DAT-003〜020、DAT-027〜028 | PER-001〜012、PER-019〜021 | ANL-GRP-001、ANL-PST-001、ANL-EDT-001、ANL-ZIN-001 | TST-037〜043、TST-047〜058 |
| Backup / Rollback | Safety gate | Operations | restore / rollback手順 | 全Entity | Platform Admin / 人間承認 | OPS-BKP-001〜012 | TST-032、TST-059〜061 |

## Traceability gaps

- Theme correctionの基本stateはSTA-010、Group governanceはSTA-011〜012で定義済み。Platform AdminのIncident UI詳細はM7のvisual acceptanceで補う。
- PHASE 5 PASS 3の機械検査で、相対Link切れと正本側Requirement ID未定義は0件。
- Page直接Doodleと固定同梱StickerはM4へ接続済み。Photo切り抜きはTECH GATE、他作者Sticker再利用はREV-004と取消し後の既存Placement決定までOFF。
- DEC-041は既存のTST-004、TST-014〜016、TST-025、TST-037、TST-044、TST-049〜051、TST-075〜079へ接続し、新しいTest IDを作らない。独立Asset Library画面・routeはβ scopeに含めない。

## Visual acceptance

人間が以下を確認する。

- TodayのTheme hierarchy。
- Groupの安心感。
- Editorのlock理解。
- GroupからEditorへ入り、Group-scoped PhotoをEditor内Asset trayで選択でき、独立Asset Library画面・routeに見えないこと。
- EditorでPage直接Doodle / StickerがPhotoを意図せず隠さず、固定pen・全消去・選択Sticker・配置状態・該当する作者を理解できること。
- Final Reviewの責任感。
- Readerの静けさ。
- Feedの密度と余白。
- Profileが人気競争に見えないこと。

## TBD

- Device実機一覧。
- Test runner / E2E command。
- Solo Completion / Publicの最終rule決定後にTST-034を具体化する。

## Risks

- 成功ケースだけをテストし、Permission denialと復旧を省略すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Acceptance / Accessibility / Traceability初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5で受け入れテストと中核追跡行を追加 |
| 0.1.2 | 2026-07-21 | DEC-008〜010のAuth、timezone、Completion testsを追加 |
| 0.1.3 | 2026-07-21 | DEC-011〜013のPublic拒否、Retention、Completion testsを追加 |
| 0.1.4 | 2026-07-21 | DEC-014〜017のEditor、Video、Auth、Invite testsを追加 |
| 0.1.5 | 2026-07-21 | DEC-018〜020のRecovery、Group governance、Platform Role testsと追跡を追加 |
| 0.1.6 | 2026-07-22 | DEC-022のDoodle / Sticker権限・保持・Accessibility testsと追跡を追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜き・同一Group再利用GateのTST-070〜080を追加 |
| 0.1.8 | 2026-07-31 | DEC-028 / DEC-030のVideo identity、worker再検証、二object promotion / cleanup GateをTST-026、052〜054へ反映 |
| 0.1.9 | 2026-08-03 | DEC-031のproduction staging、hash / job順序、foreground retry、local cleanup、Video aggregate ownershipをTST-081〜085へ追加 |
| 0.1.10 | 2026-08-03 | DEC-032に基づきTST-004のactive-only Private read、object差替え / 不存在のmetadata-free NOT_FOUND、Public OFF境界とPER-031追跡を明確化 |
| 0.1.11 | 2026-08-03 | DEC-033に基づきTST-033の4resource、operation分離、owner evidence、active-only、metadata-free NOT_FOUND、ID差替えnegative caseを具体化 |
| 0.1.12 | 2026-08-03 | DEC-034に基づきTST-058のactor / target Group / active Membership / active Group allow case、固有NOT_FOUND negative cases、Invite発行除外を具体化 |
| 0.1.13 | 2026-08-04 | DEC-035に基づきTST-034の最小Private Solo Completion、recipient-bound Invite lifecycle、RLS / Server negative integration、migration / rollback追跡を既存Test ID内で具体化 |
| 0.1.14 | 2026-08-08 | DEC-036の現在Membership一件・履歴分離、重複・矛盾fail-closed、domain User tombstone、active-only / nonactive保持境界を既存Test IDへ同期 |
| 0.1.15 | 2026-08-08 | DEC-037の複数Group所属、exact-one、Auth mapping、helper / grant / denial、negative matrix、additive migration境界を既存Test IDへ同期 |
| 0.1.16 | 2026-08-08 | DEC-038のidentity、Auth detach、delete action、active-only、local-only guard境界を既存Test IDへ同期 |
| 0.1.17 | 2026-08-09 | DEC-039のcloud structural test補助証拠、local検証負債、actual RLS／M2非合格境界を既存Test IDへ同期 |
| 0.1.18 | 2026-08-10 | DEC-040の三relation、最小constraint／index、safe structural test、target明示、別Gate境界をTST-003／046／061へ同期 |
| 0.1.19 | 2026-08-15 | DEC-041のEditor内Asset tray判断を既存Test IDへ接続し、独立画面・route・新規Test ID非追加を明示 |
| 0.1.20 | 2026-08-26 | DEC-042のhelper behavior、SECURITY DEFINER、ACL、owner / apply分離Gateを既存TST-004 / TST-061だけへ追跡 |
| 0.1.21 | 2026-08-28 | DEC-042 helperの3file static validation、local-only owner / apply / 27-test evidenceと未合格RLS境界を既存IDへ同期 |
| 0.1.22 | 2026-08-28 | DEC-043のid-only public Group identity SELECT RLSと最小ACLを既存TST-004 / TST-061へ追跡 |
| 0.1.23 | 2026-08-30 | DEC-043 local-only apply、31-test / corrected 27-test PASS、assertion repairと未検証corruption / remote境界を既存IDへ同期 |
| 0.1.24 | 2026-09-07 | DEC-044のGroup Post 3-column、SELECT-only RLS、ACL、negative matrixを既存TST-004 / TST-061へ追跡 |
