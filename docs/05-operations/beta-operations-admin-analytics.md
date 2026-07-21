# Beta Operations, Admin, Analytics, and Distribution

**Status:** DRAFT  
**Version:** 0.1.4  
**Last updated:** 2026-07-21  
**Owner:** Founder / Operations / Research  
**Canonical responsibility:** β運用、Admin / Researcher、分析Event、観察、配布、停止  
**Related documents:** [Security](../03-architecture/access-privacy-security.md)、[Recovery](recovery-migrations-rollbacks.md)、[Delivery](../06-delivery/milestones-and-work-packages.md)  
**Source references:** SRC-001、Apple / Google / Supabase公式資料  
**Decision references:** DEC-002〜DEC-004、DEC-011、DEC-016〜DEC-020  
**Requirement IDs:** OPS-001〜OPS-020、ANL-GRP-001、ANL-GOV-001、ANL-PST-001、ANL-MED-001、ANL-EDT-001、ANL-ZIN-001、ANL-PUB-001、ANL-DEL-001、ANL-ADM-001、ANL-WSP-001

## β計画

| Item | Plan | Status |
|---|---|---|
| Platform | iOS | CONFIRMED |
| Distribution | TestFlight | CONFIRMED |
| Participants | 10〜20人 | CONFIRMED |
| Group size | 3〜5人 | CONFIRMED |
| Duration | 4週間推奨 | BETA TEST / approval TBD |
| Initial feature | Photo core flow | CONFIRMED direction |
| Video | M5通過後、限定Groupから | CONFIRMED direction |

Apple公式：

- TestFlight: https://developer.apple.com/testflight/
- TestFlight overview: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/

Developer Program登録、契約、課金、TestFlight upload / inviteは人間承認後に行う。

## Operations requirements

| ID | Requirement |
|---|---|
| OPS-001 | iOS / TestFlightで10〜20人の招待制βを行う。 |
| OPS-002 | Cohort単位で段階配布し、Videoは別Gateにする。 |
| OPS-003 | Test GroupをAnalytics集計から識別・除外できる。 |
| OPS-004 | Platform AdminとResearcherの権限をServerで分離する。 |
| OPS-005 | 重要Platform Admin操作をAuditする。 |
| OPS-006 | Core funnelをFirst ZINEとSecond+に分ける。 |
| OPS-007 | Client EventをCompletion / Permission成功の正本にしない。 |
| OPS-008 | Analytics payloadをallowlistで制限する。 |
| OPS-009 | Observation Noteをpseudonymousにし、Accessを限定する。 |
| OPS-010 | Critical報告を通常Feedbackから分離する。 |
| OPS-011 | Push Notificationを中核Flowの前提にしない。 |
| OPS-012 | Monitoringと費用alertなしでVideoを有効化しない。Publicは別Decisionと法務・Privacy・Security Reviewなしに有効化しない。 |
| OPS-013 | β開始前ChecklistをProduct Ownerが確認する。 |
| OPS-014 | Critical時に対象機能と配布を停止する。 |
| OPS-015 | TestFlight操作、契約、課金を人間承認とする。 |
| OPS-016 | βの期間・cohort・停止・再開判断を記録する。 |
| OPS-017 | 7bam全体の運営RoleをPLATFORM_ADMIN / RESEARCHERの2種類に限定し、Operationsを前者へ統合する。 |
| OPS-018 | Platform AdminのPrivate Media AccessをIncident単位の理由・対象・期限付きにし、readをAuditする。 |
| OPS-019 | Group設定変更、Member除外、Group削除をDEC-019のMember同権限・承認ruleで運用する。 |
| OPS-020 | 外部β前に日次DB / Storage Backup、3回連続copy、初回restore、RPO / RTO記録を確認する。 |

## β Cohort案

- Cohort A：Founderを含むTest Group。staging / production smoke。
- Cohort B：最初の1〜2 Group。Photo coreのみ。
- Cohort C：残りの招待者。
- Video cohort：M5通過後の同意済み小Group。

実人数配分はTBD。

## Platform Admin / Researcher

ここでいうAdminは、7bam全体の障害・不正利用・β運用を担当する運営Roleであり、Group内の上下関係を示す`Group Admin`ではない。β版のGroup Member間には管理Role差を設けず、通常のInviteはすべてのactive Memberが作成できる。

### Platform Admin

- Group Inviteの緊急取消とabuse対応。通常のInvite作成はGroup Member全員の操作とする。
- Member / Group状態確認。
- β monitoring。
- Theme correction Review。
- Test Group除外。
- Analytics summary。
- Audit参照。
- 障害、不正利用、Account停止、feature停止、復旧開始。
- Incident時の理由・対象・期限付きPrivate Media Access。

Production restore、data削除、role変更、外部公開はRoleがあっても自動許可されず、15分以内の再認証と人間承認を必要とする。

### Researcher候補

- pseudonymous user / group単位の行動傾向。
- Observation Note。
- usernameは初期非表示。表示が必要な調査だけ別途範囲を承認する。
- 管理操作なし。
- Private Media、Email、Secretへの標準Accessなし。

Operations専用Roleはβでは作らずPlatform Adminへ統合する。

## Platform Admin safety

- Server-side role check。
- 最後のPlatform Admin保護。
- role変更履歴。
- 重要操作Audit。
- Private Media一時Accessの自動失効とread Audit。
- delete / publish / role changeの再確認。
- Production data削除は明示承認。
- Researcherから管理操作を分離。

## Core funnel

~~~text
invite_claimed
→ group_joined
→ first_media_posted
→ editor_opened
→ review_proposed
→ zine_completed
→ completed_zine_read
~~~

First ZINEとSecond+を区別する。

## Event catalog

Event名はsnake_case、versionを必須とする。

| ID | Event | Source of truth | Required properties |
|---|---|---|---|
| ANL-GRP-001 | group_joined | Server | user、group、cohort、version |
| ANL-GOV-001 | group_governance_action | Server | action、result、settings_mode、approval_count。name / color / icon値は含めない |
| ANL-PST-001 | post_completed | Server | media_type、post_type、group_local_date |
| ANL-MED-001 | media_upload_result | Server / Client pair | media_type、result、error_code |
| ANL-EDT-001 | editor_opened / page_saved | Mixed | zine、page、first_zine |
| ANL-ZIN-001 | review_proposed / zine_completed | Server | zine、revision、approval_count |
| ANL-PUB-001 | snapshot_published / read | Server / Client | snapshot、source_screen |
| ANL-DEL-001 | post_hidden / asset_deleted | Server | reason_code、reference_state |
| ANL-ADM-001 | admin_action | Server audit | action、result |
| ANL-WSP-001 | workspace_opened | Client | group / solo |

Video detail：

- video_selected。
- clip_range_selected。
- thumbnail_selected。
- video_processing_started。
- video_upload_started / completed / failed。
- video_replayed。
- video_sound_changed。

Client Eventは行動参考であり、CompletionやPermission成功の正本にしない。

## Common properties

- pseudonymous_user_id。
- group_id / zine_id / post_id。
- media_type / post_type。
- group_local_date / timezone。
- source_screen。
- app_version。
- beta_cohort。
- event_version。
- test_group flag。

## 計測禁止

- Photo / Video内容。
- Comment本文。
- Email、Invite token、session。
- 不要な位置情報。
- 個人人気Ranking用data。
- センスの数値化。

## Event quality

- dedupe key。
- idempotent append。
- Test Group除外。
- server / client source区別。
- event schema version。
- timezoneとlocal date。
- retention。
- Dashboard definition。
- QA fixture。

## Observation Note

目的：

- Themeが投稿の助けになったか。
- 未完成を出しやすかったか。
- Editorで迷ったか。
- ZINEを再読したか。
- Group内の心理的負担。

Observationへ不要な診断、推測、機微情報を書かない。username表示範囲とretentionはTBD。

## Feedback運用

- App内または指定Channelで、画面、操作、結果、端末、時刻を収集。
- ScreenshotにPrivate MediaやEmailが含まれる場合は共有範囲を確認。
- Critical報告は通常Feedbackと分離して即時停止判断。
- 同じ問題をIssueへ重複登録しない。

## Notifications

- β初期はPush Notificationを中核Flowの前提にしない。
- Invite、Upload結果、Page lock、Review request等は、まずApp内状態で確認できるようにする。
- 「素材が使われた」通知はShould候補であり、M0〜M4では実装しない。
- Pushを導入する場合は、許可要求の時点、token保持、失効、本文へのPrivate内容混入、外部Provider、費用を別Decisionで承認する。
- Notificationが届かなくても、CompletionやPermissionの正本状態は変わらない。

## β開始前Checklist

- PHASE 6で実装開始可能。
- Core E2E成功。
- Critical / High 0。
- RLS negative tests成功。
- Backup / Restore / Rollback rehearsal成功。
- 日次Storage copyが3回連続成功し、月次restore scheduleとownerが記録済み。
- Privacy Policy / Terms / consent Review。
- TestFlight buildのstaging / production接続確認。
- Platform Admin連絡手段とincident owner。
- Monitoringと費用alert。
- Video feature flag OFFで開始可能。

## β停止条件

- Private data公開。
- Auth / Permission bypass。
- Data lossまたは復旧不能。
- Public snapshotがPrivate assetを参照。
- 予算上限を越える急増。
- Critical未解決。
- 重要な法務 / Privacy違反疑い。

停止時：

1. 該当feature flag / distributionを止める。
2. 追加削除をせず証拠を保全。
3. Incident ownerへ連絡。
4. 影響範囲、開始時刻、対象dataを確認。
5. Recovery文書に従う。

## 概算費用

固定候補：

- Apple Developer Program年額。
- 必要ならEmail送信Service。
- Supabase有料Backup対象Plan。
- 独立した暗号化Storage Backup。

変動：

- Supabase compute / DB / Storage / egress。
- EAS build。
- Error monitoring。
- Video validation worker。

月額はquota、retention、Video容量、public trafficがTBDのため確定しない。費用alertなしでVideo / Publicを有効化しない。

## TBD

- β期間、cohort、連絡手段。
- Event retention、Dashboard、Researcher username表示範囲。
- Monitoring、費用上限。
- Push Notificationのβ採否。

## Risks

- Client Eventを成功の正本とみなすこと。
- β参加者が友人であることを理由にPrivacy手順を省略すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | β運用・Admin・Analytics初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5で通知境界・運用要件・分析イベントIDを補強 |
| 0.1.2 | 2026-07-21 | DEC-011のPublic途中導入Gateを運用要件へ反映 |
| 0.1.3 | 2026-07-21 | DEC-016〜017を反映し、7bam全体AdminとGroup内同権限を明確化 |
| 0.1.4 | 2026-07-21 | DEC-018〜020を反映し、Backup Gate、Platform Admin / Researcher、Group操作運用を確定 |
