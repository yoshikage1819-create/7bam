# Acceptance, Accessibility, and Traceability

**Status:** DRAFT  
**Version:** 0.1.5  
**Last updated:** 2026-07-21  
**Owner:** QA / Product Owner / Accessibility reviewer  
**Canonical responsibility:** Acceptance Test、Accessibility基準、Requirement追跡表、品質Gate  
**Related documents:** [Product](../00-governance/product-scope-terms.md)、[Flows](../01-experience/flows-and-states.md)、[Security](../03-architecture/access-privacy-security.md)  
**Source references:** SRC-001、W3C WCAG 2.2  
**Decision references:** DEC-001〜DEC-020  
**Requirement IDs:** TST-001〜TST-069、ACC-001〜ACC-012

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
| TST-001 | 有効な未使用Inviteで本人認証すると、Membershipが一つだけ作成される。 |
| TST-002 | expired / revoked / used InviteではGroup情報を表示せず参加できない。 |
| TST-003 | 同じInvite claimを再送しても二重Membershipを作らない。 |
| TST-004 | 非MemberはGroup、Post、Current ZINE、Private Assetの存在をreadできない。 |
| TST-039 | 有効なEmail OTPで認証でき、OTP・session tokenがlog / analytics / URLへ残らない。 |
| TST-040 | incorrect / expired / used OTPを拒否し、AccountやInviteの存在を推測できる詳細Errorを返さない。 |
| TST-041 | OTP request / verifyの反復が承認済みServer rate limitで拒否され、無制限にEmail送信・試行できない。 |
| TST-055 | Resend custom SMTPから招待済みTest addressへ6桁OTPを送信・認証でき、非招待Userを自動作成しない。 |
| TST-056 | OTPは10分で失効し、同一Emailの60秒以内再送とProject 30通/時超過を拒否する。 |
| TST-057 | Sessionは最大30日で、重要操作は15分以内の再認証を要求し、Account停止・削除で全Sessionが失効する。 |
| TST-058 | active Group Memberは全員Inviteを作成でき、作成者だけのInvite権限やGroup Admin Roleを要求しない。 |
| TST-062 | LOCKED Groupでは作成者を含む全Memberの設定変更を拒否し、MEMBER_EDITABLEでは全active Memberがname / color / iconを変更できる。 |
| TST-063 | Group設定saveはexpected revision不一致で上書きせず、成功時はrevision / Auditと全Member向けApp内通知を作る。 |
| TST-064 | Group timezoneとsettings modeの変更をUIだけでなくServerでも拒否する。 |
| TST-065 | active Memberは本人だけを直接退出でき、退出時に進行中Completion / Group action proposalを取消・再計算する。最後のactive Member退出は再認証付きGroup soft deleteとして扱う。 |
| TST-066 | 他Member除外はtarget以外の提案時active Member全員の承認なしに実行できず、Membership集合が変わると既存承認を無効化する。 |
| TST-067 | Group削除は提案時active Member全員の承認と再認証なしに実行できず、soft delete後も参照中ZINE Assetを物理削除しない。 |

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
| TST-046 | Account停止でsessionを即時失効し、Profileを非表示にする。30日以内の削除・匿名化後も参照中ZINE Assetを壊さない。 |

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
| TST-026 | processed clipだけをuploadし、original long VideoをServerへ送らない。 |
| TST-027 | Server inspectionが6秒以上、偽MIME、上限超過fileを拒否する。 |
| TST-028 | failed / retryで一つのVideo Postだけがcompletedになる。 |
| TST-029 | Reduced Motion / Data SaverではVideoを自動再生しない。 |
| TST-052 | iPhoneで処理した1〜5秒Clipだけがquarantineへ送られ、選択元の長尺VideoをServerへ送らない。 |
| TST-053 | Server inspection合格Clipを再圧縮せず同一検査済みobjectとしてprivate Assetへ昇格する。 |
| TST-054 | duration / signature / bytes / codec検査に失敗したClipはPost / 正規Assetを作らずcleanup対象になる。 |

### Admin / Recovery

| ID | Given / When / Then |
|---|---|
| TST-030 | Researcherは仮名化Analytics / Observation以外をreadできず、Email、Private Media、Secret、Member変更、公開、削除、role変更を拒否される。 |
| TST-031 | 最後のPlatform Adminを削除・降格できず、role変更は15分以内の再認証とAuditを要求する。 |
| TST-032 | 承認済みBackupからstagingへ復元し、検証後にRollback判断できる。 |
| TST-059 | Database Backupが毎日成功し、最終成功時刻・利用可能世代・pre-migration確認を記録できる。 |
| TST-060 | Private Storage objectの日次暗号化copy、inventory / checksum、各copyの30日retention、Appとは別Access keyを検証し、Primary削除済みcopyが通常Appからreadできないことを確認する。 |
| TST-061 | isolated stagingへDBとStorageを復元し、Asset照合、RLS negative test、Core readを実行してRPO / RTO各24時間以内を記録する。 |
| TST-068 | Platform AdminのPrivate Media Accessはreason / incident ID / target / expiryなしでは発行できず、readをAuditし、期限後は拒否する。 |
| TST-069 | Platform AdminであってもProduction restore / deleteを人間承認なしに実行できない。 |

### Solo / Primary Theme / Correction / Core

| ID | Given / When / Then |
|---|---|
| TST-033 | User AはUser BのSolo Workspace、Post、ZINE、Assetをread / writeできない。 |
| TST-034 | Solo ownerはGroup member Approvalなしで、承認済みSolo Completion ruleに従って完了できる。Public化は別途TBDのまま無効とする。 |
| TST-035 | Primary ThemeがProposal対象revisionに保存され、未選択ではCompletion Proposalを作成できない。 |
| TST-036 | Theme Correctionは許可RoleだけがReviewでき、requester、target、reason、reviewer、結果をAuditへ残す。 |
| TST-037 | InviteからPhoto Theme Post、Group progress、Page edit、全員Approval、Completed Readerまでを一つのE2Eで完了できる。 |
| TST-038 | Analytics payloadにMedia内容、Comment本文、Email、Invite token、不要な位置情報が含まれない。 |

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
| Private Group | PRN-004、SCP-004 | FLW-001、FLW-009、SCR-GRP-001 | STA-001、STA-011〜012 | DAT-003〜006、DAT-029〜031 | PER-001〜002、PER-021〜024、SEC-001〜004、SEC-015 | ANL-GRP-001、ANL-GOV-001 | TST-001〜004、TST-039〜041、TST-055〜058、TST-062〜067 |
| Public ZINE | SCP-010 | FLW-007、SCR-RDR-001 | STA-007 | DAT-020〜021 | PER-013 | ANL-PUB-001 | TST-022〜024、TST-044 |
| Group / Solo | SCP-006〜007 | SCR-GRP-001、SCR-SOLO-001 | STA-001、STA-006 | DAT-003、DAT-007 | PER-001、PER-019 | ANL-WSP-001 | TST-033〜034 |
| Theme / Other / Free | PRN-003、SCP-006 | FLW-002、SCR-TOD-001〜002 | STA-002 | DAT-008〜009 | PER-003〜004 | ANL-PST-001 | TST-005〜009 |
| Photo / Video | SCP-006、SCP-008 | FLW-003〜004、SCR-CAP-001 | STA-003〜004 | DAT-009〜012 | PER-003、PER-006 | ANL-MED-001 | TST-010、TST-025〜029、TST-052〜054 |
| Post削除 | PRN-004 | FLW-008 | STA-008 | DAT-009〜010、021 | PER-005、PER-017 | ANL-DEL-001 | TST-011〜013、TST-045〜046 |
| ZINE参照 / Asset保持 | PRN-003 | FLW-008、SCR-RDR-001 | STA-008 | DAT-015、021 | PER-006、PER-017 | ANL-DEL-001 | TST-012〜013、TST-045〜046 |
| Editor lock | SCP-007 | FLW-005、SCR-EDT-001 | STA-005 | DAT-014〜016、DAT-028 | PER-008〜009 | ANL-EDT-001 | TST-014〜016、TST-049〜051 |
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

## Visual acceptance

人間が以下を確認する。

- TodayのTheme hierarchy。
- Groupの安心感。
- Editorのlock理解。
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
