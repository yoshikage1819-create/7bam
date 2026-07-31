# Open Items, Risks, and Expert Review

**Status:** DRAFT  
**Version:** 0.1.8
**Last updated:** 2026-07-31
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 未確定事項、矛盾、Risk、外部専門家Review地点  
**Related documents:** [Decisions](decisions-and-changes.md)、[Acceptance](../04-verification/acceptance-accessibility-traceability.md)  
**Source references:** SRC-001〜SRC-005  
**Decision references:** DEC-001〜DEC-030
**Requirement IDs:** RSK-001〜RSK-017、REV-001〜REV-007

## Severity定義

- Critical：個人情報流出、Private data公開、データ消失、認証・権限回避、復旧不能、β開始不能。
- High：中核Flow実装不能、重大矛盾、誤公開、保持不整合、重要Test欠落、Rollback不能。
- Medium：実装時に迷う、UI / Event / Error表現の未確定。
- Low：表現、軽微な重複、将来改善。

## Critical

PHASE 5の3PASS完了時点で、確認済みのCritical issueは0件。ただし、Highの未解決機能を有効化した場合は再判定する。

## High / 実装前に解決

PHASE 5の最終3PASS監査時点で、未解決High issueは0件。外部設定と実地演習を必要とする項目は、承認済み方針に従うMilestone Gateとして管理する。

## Resolved / 継続監視

| ID | Area | State | Resolution | Monitoring |
|---|---|---|---|---|
| RSK-001 | Public | RESOLVED FOR INITIAL BETA | DEC-011：Publicを初期OFF。途中導入は別Decision / Feature Gate / Expert Review必須 | Serverでもpublish mutationを拒否する。導入検討時に再OPEN |
| RSK-002 | Retention | RESOLVED / EXPERT REVIEW | DEC-012 / 018：即時非表示、未参照Assetは30日後Primaryから削除、参照中保持。Backup copyは最終copyから30日で失効し完全消去まで最大約60日 | 法務・Privacy Review、User説明、provider契約を確認 |
| RSK-003 | Editor | RESOLVED FOR BETA | DEC-014：60秒lease、20秒heartbeat、切断時read-only、revision一致時だけ復旧、20操作Undo、20 revision / 30日保持 | 実機poor networkと競合Test |
| RSK-004 | Video | RESOLVED AS ARCHITECTURE / M5 GATE | DEC-015 / 028 / 030：認証済みServerがopaque identityを発行し、workerが保存済みbytesを再計算する。processed Clipと選択済みThumbnailは一つのjobで結ぶ別objectとし、両方の合格後だけ同一object identityのまま論理昇格し、失敗時は一組でcleanupする | M5実機Spike、byte policy、provider / account / cost / Privacy / Secret / runtime approvalが未完了ならVideo OFFを維持 |
| RSK-005 | Auth | RESOLVED / EXTERNAL SETUP GATE | DEC-008 / 016：Email OTP + Resend、rate / expiry / session / re-authを確定 | Domain、DNS、Secret、Resend登録は人間承認。Deliverability Test必須 |
| RSK-006 | Recovery | RESOLVED AS POLICY / EXTERNAL SETUP GATE | DEC-018：毎日DB Backup + 暗号化Storage日次copy、30日Asset保持、月1回restore、RPO / RTO目標各24時間 | Provider・契約・Secretは人間承認。TST-032 / 059〜061未成功ならβ配布不可 |
| RSK-007 | Permission | RESOLVED FOR BETA | DEC-017 / 019 / 020：Group同権限、設定変更対象、破壊操作の承認、Platform Admin / Researcherを確定 | RLS negative test、Role test、Audit testをM2 / M7で実施 |
| RSK-008 | Time | RESOLVED | DEC-009：Group作成時のIANA timezoneをβ中固定し、Serverがgroup_local_dateを算出・保存 | DST・日付境界・Client時計差をTST-009 / TST-042で検証 |
| RSK-015 | Completion | RESOLVED FOR BETA | DEC-010 / 013：eligible member snapshot、Primary Theme必須、24時間待機なし、最後の承認で即時Completed | β結果を見て恒久ruleを再評価 |
| RSK-017 | Editor expression | RESOLVED AS PLAN / TECH + REUSE GATE | DEC-022 / 023：Page直接Doodleと固定同梱StickerをM4へ追加。Photo切り抜きは技術Gate、他作者Sticker再利用は同一Private Group・明示許可・Credit・REV-004前はOFF | M4で端末処理feasibility、権限negative test、保持、実機gesture / accessibilityを検証 |

## Medium

| ID | Area | State | Issue |
|---|---|---|---|
| RSK-009 | Brand | TBD | 正式名称、Accent、Typography、Logo |
| RSK-010 | Feed | TBD | Block layout、Friend比率、loading / empty / error |
| RSK-011 | Navigation | TBD | 横Swipeと縦Scroll、OS back gesture |
| RSK-012 | Solo | TBD | Free、公開、Primary Theme、Asset共有 |
| RSK-013 | Reader | TBD | END、progress、Reaction / Comment、Inspire入口 |
| RSK-014 | Scope | TBD | Friend、Reaction / Comment、Inspire、他作者StickerのGroup外再利用範囲 |
| RSK-016 | Group lifecycle | TBD | Member除外後の既存Post / Credit / 未参照Asset、Group action proposal期限、Group soft-delete復旧期間。確定までは除外・削除操作を有効化しない |

Doodleのβ操作は固定pen、Undo / Redo、layer全消去で確定し、brush / palette / eraser / stroke単位選択、白紙Doodle asset、Doodle再利用は対象外。残るTBDはPhoto切り抜きStickerの端末実装可否・対象端末・品質・処理時間・保存形式と、他作者Sticker許可取消し後のDraft / Completed Placement。Photo切り抜きは技術Gate、他作者再利用はREV-004 Gateを越えるまで有効化しない。

## Missing evidence

- MISSING：あおいちゃんタスク作成（旧ブランド壁打ち）のChat履歴。
- MISSING：ブランド壁打ち2のChat履歴。
- MISSING：実Repository、既存UI Code、database、deployment設定。
- MISSING：Slack原文、UI_BRAND_CONTEXT.md、その他Prototype。

これらが提供された場合は、単一文書を直さず横断影響を再監査する。

## Expert Review

| ID | Topic | Required before |
|---|---|---|
| REV-001 | Privacy Policy、利用目的、委託先、越境移転 | 外部β開始 |
| REV-002 | 利用規約、公開同意、Takedown、Account削除 | Public ZINE有効化 |
| REV-003 | 写真・動画の肖像権、著作権、第三者、未成年 | 投稿機能の外部β |
| REV-004 | 他作者Stickerの同一Private Group内再利用、Credit、許可取消し | 再利用機能有効化 |
| REV-007 | 固定同梱Sticker artworkの権利・license・配布条件 | Bundled Stickerを外部βへ配布 |
| REV-005 | RLS、Invite、Admin、Public snapshotのSecurity review | β配布前 |
| REV-006 | Backup / Restore / Migration / Rollback実地Review | Production data投入前 |

## β停止条件

- Critical発生。
- Highが未解決の対象機能を有効化しようとする。
- Private / Public境界をServerで検証できない。
- BackupまたはRollback不能。
- 法務・Privacy Reviewが必要な外部公開を、未Reviewで進めようとする。

## TBD

本書の各項目をDecisionまたはRequirementへ昇格する時期。

## Risks

- TBDを「後で決める」だけで担当・Blocking pointを失うこと。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | 初期Risk register |
| 0.1.1 | 2026-07-21 | PHASE 5でCompletion条件のHighリスクを追加 |
| 0.1.2 | 2026-07-21 | DEC-008〜010を反映し、RSK-008を解消、RSK-005 / 015を縮小 |
| 0.1.3 | 2026-07-21 | DEC-011〜013を反映し、RSK-001 / 002 / 015をHighから解消 |
| 0.1.4 | 2026-07-21 | DEC-014〜017を反映し、RSK-003 / 004 / 005をHighから解消、RSK-007を縮小 |
| 0.1.5 | 2026-07-21 | DEC-018〜020を反映し、RSK-006 / 007を解消。Critical 0 / High 0へ更新 |
| 0.1.6 | 2026-07-22 | DEC-022を反映し、Doodle / StickerをM4へ復帰。再利用権利と取消しをREV-004 Gateとして明示 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用を反映 |
| 0.1.8 | 2026-07-31 | DEC-028 / DEC-030のVideo quarantine identity、worker再計算、二object一体GateをRSK-004へ反映 |
