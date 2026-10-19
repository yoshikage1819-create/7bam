# Canonical Documentation Index

**Status:** IMPLEMENTATION BASELINE  
**Version:** 0.1.28
**Last updated:** 2026-09-07
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 正本文書の場所、責務、作業別ルーティング  
**Related documents:** [人間向け入口](../README.md)、[Codex入口](../AGENTS.md)  
**Source references:** SRC-001  
**Decision references:** DEC-007〜DEC-024、DEC-029〜DEC-045
**Requirement IDs:** —（すべてのRequirement IDへの入口。各IDの正本は下表）

## 正本一覧

| Area | Canonical document | Status |
|---|---|---|
| Product原則、β範囲、用語 | [Product / Scope / Terms](00-governance/product-scope-terms.md) | DRAFT |
| 意思決定、変更手順 | [Decisions / Changes](00-governance/decisions-and-changes.md) | DRAFT |
| TBD、Risk、外部Review | [Open items / Risks](00-governance/open-items-risks-review.md) | DRAFT |
| Flow、State、Error | [Flows / States](01-experience/flows-and-states.md) | DRAFT |
| 画面仕様 | [Screens](01-experience/screens.md) | DRAFT |
| Design原則、Token、Component | [Design system](02-design/design-system.md) | DRAFT |
| 技術構成、Service境界、環境 | [Technical decisions](03-architecture/technical-decisions-and-boundaries.md) | DRAFT |
| 論理・物理Data model | [Data model](03-architecture/data-model.md) | DRAFT |
| Auth、Permission、Privacy、Security | [Access / Privacy / Security](03-architecture/access-privacy-security.md) | DRAFT |
| Photo、Video、公開、保持、削除 | [Media lifecycle](03-architecture/media-publication-lifecycle.md) | DRAFT |
| Test、Accessibility、Traceability | [Acceptance / Traceability](04-verification/acceptance-accessibility-traceability.md) | DRAFT |
| β運用、Admin、Analytics、配布 | [Beta operations](05-operations/beta-operations-admin-analytics.md) | DRAFT |
| Backup、Restore、Migration、Rollback | [Recovery](05-operations/recovery-migrations-rollbacks.md) | DRAFT |
| Milestone、Codex Work package | [Delivery](06-delivery/milestones-and-work-packages.md) | DRAFT |
| 現在の実装状態 | [Project state](project/PROJECT_STATE.md) | CURRENT SNAPSHOT |
| 長期Chatの引き継ぎ | [Project handoffs](handoffs/README.md) | OPERATIONAL |

## Operational pilots

| Pilot | Document | Authority |
|---|---|---|
| Obsidian local-only閲覧 | [Obsidian local pilot](project/OBSIDIAN_LOCAL_PILOT.md) | PROPOSED PILOT / NOT SOURCE OF TRUTH |

## Decision inputs and explanatory snapshots

| Purpose | Document | Authority |
|---|---|---|
| M5 production two-object handoff | [M5 production handoff decision brief](project/M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-031 / NOT SOURCE OF TRUTH |
| TST-033 Solo owner boundary | [TST-033 Solo owner decision brief](project/TST033_SOLO_OWNER_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-033 / NOT SOURCE OF TRUTH |
| TST-058 Invite authorization boundary | [TST-058 Invite authorization decision brief](project/TST058_INVITE_AUTHORIZATION_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-034 / NOT SOURCE OF TRUTH |
| M2 Supabase boundary | [M2 Supabase boundary decision brief](project/M2_SUPABASE_BOUNDARY_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-035 / NOT SOURCE OF TRUTH |
| M2 Group membership safety boundary | [M2 Group RLS product decision brief](project/M2_GROUP_RLS_PRODUCT_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH |
| M2 Group RLS technical boundary | [M2 Group RLS technical decision brief](project/M2_GROUP_RLS_TECHNICAL_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-037 / NOT SOURCE OF TRUTH |
| M2 Group relation foundation | [M2 Group relation foundation technical decision brief](project/M2_GROUP_RELATION_FOUNDATION_DECISION_BRIEF.md) | PARTIALLY APPROVED INPUT / DECISIONS 1-6 RECORDED AS DEC-038 / DOCKER OPERATIONS SEPARATELY GATED / NOT SOURCE OF TRUTH |
| M2 Cloud development fallback | [M2 Cloud development fallback decision brief](project/M2_CLOUD_DEV_FALLBACK_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-039 / NOT SOURCE OF TRUTH |
| M2 Group relation foundation migration | [M2 Group relation foundation migration technical decision brief](project/M2_GROUP_RELATION_FOUNDATION_MIGRATION_DECISION_BRIEF.md) | APPROVED INPUT / RECORDED AS DEC-040 / NOT SOURCE OF TRUTH |
| 外部Design原則の調査と7bamへの当てはめ・実測監査 | [Design principles research](02-design/design-principles-research.md) | DECISION INPUT / NOT SOURCE OF TRUTH |
| 非技術者向け進捗・実装計画・デザイナー参加時期 | [Plain-language project progress](project/PROJECT_PROGRESS_PLAIN_LANGUAGE.md) | DERIVED SNAPSHOT / NOT SOURCE OF TRUTH |

## 作業別に読む順番

| 作業 | 読む正本 |
|---|---|
| Product / Scope変更 | Product → Decisions → Risks → Acceptance |
| Today / Group / Editor / Reader UI | Screens → Flows → Design → Acceptance |
| Photo / Video | Media → Flows → Data → Security → Acceptance |
| Auth / Invite / Permission | Access/Security → Data → Flows → Acceptance |
| Public ZINE / Feed | Media → Access/Security → Screens → Operations → Acceptance |
| Admin / Analytics | Operations → Access/Security → Data → Acceptance |
| Database変更 | Data → Access/Security → Recovery → Acceptance |
| Deploy / β配布 | Technical decisions → Operations → Recovery → Acceptance |

## 状態ラベル

- CONFIRMED：明示確定。
- PROVISIONAL：暫定採用。
- BETA TEST：βで検証する判断。
- TBD：未確定。
- FUTURE：将来構想。
- SUPERSEDED：撤回済み。
- CONFLICT：未解決の矛盾。
- MISSING：資料不足。
- EXPERT REVIEW：外部専門家の確認が必要。

## 現時点の重要判断

- CONFIRMED：Expo / React Native / TypeScript + Supabase。
- CONFIRMED：クローズドβはiOS / TestFlight。
- CONFIRMED：Otherは本人が当日のTheme Postを完了後に解放。
- CONFIRMED：Editor lockはPage単位。
- CONFIRMED：βログインはEmail OTP。
- CONFIRMED：Group timezoneは作成時に設定し、β中は固定。
- CONFIRMED：Completion Proposalの承認対象Memberは作成時snapshotで固定し、対象Member離脱時は取消す。
- CONFIRMED / DEC-032：Private Group contentは権威あるGroup帰属と対象Groupの正確に`active`なMembershipだけでreadを許可し、unauthorized / nonexistentは同一のmetadata-freeな`NOT_FOUND`とする。
- CONFIRMED / DEC-033 / LOCAL CONTRACT ONLY：TST-033のSolo accessは要求contextから権威あるSoloWorkspace ownerを解決し、read / create / update / removeを分離して、正確に`active`なWorkspaceのowner本人だけへ許可する。unauthorized / nonexistent / unknownは同一のmetadata-freeな`NOT_FOUND`とし、Solo Workspace全体はPROVISIONALのままとする。
- CONFIRMED / DEC-034 / LOCAL AUTHORIZATION ONLY：TST-058のInvite作成要求は、認証済みactor、requested target Group、両者を結ぶ正確に`active`なMembershipと正確に`active`なGroupだけで許可する。作成者 / Group Admin相当 / Platform Roleは代替evidenceにせず、unauthorized / nonexistent / invalid / internal exceptionはTST-058固有のmetadata-freeな`NOT_FOUND`とする。token、Invite record、Email、Membership作成とactual RLSは対象外で、M2は未合格のままとする。
- CONFIRMED / DEC-035 / LOCAL PREPARATION ONLY / EXTERNAL SETUP DEFERRED：Private Solo Completionのowner明示操作とrevision固定、Email recipient-bound one-time Invite lifecycle、Private row readのRLSと複数row mutationの認証済みServer transaction分担、Git migrationによるlocalからisolated stagingへの段階準備を確定する。物理schema、SQL、RLS policy、Server function、dependency、Supabase / Resend接続は未実装で、actual RLSは`NOT READY`、M2は未合格のままとする。
- CONFIRMED / DEC-036 / GROUP MEMBERSHIP SAFETY BOUNDARY / IMPLEMENTATION DEFERRED：Auth削除時はLogin / Sessionを即時失効し、作品・Membership・Auditとの整合に必要なdomain Userを個人情報最小化tombstoneとして必要期間保持する。UserとGroupの現在Membershipは一つだけとし履歴と分離する。重複・矛盾を自動選択せず、正確に`active`な現在Membershipだけをauthorization evidenceとして許可する。物理schema、完全なlifecycle、修復実装は未確定で、`DEC-012`、`RSK-016`、M2とactual RLSのGateを変更しない。
- CONFIRMED / DEC-037 / GROUP RLS TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED：stable domain Userとnullable unique Auth mapping、User／Group組合せごとのcurrent Membership一件と別history／Audit、write重複防止とread exact-one、non-exposed boolean helper第一候補、最小grantとinternal境界、metadata-free denial、既存Test IDでのnegative matrix、additive first migrationを技術境界とする。Userは複数Groupへ所属できる。DEC-037時点で未確定だったrelation foundationとhelper security / implementationは、後続DEC-040／DEC-042のlocal-only checkpointで実装・検証済みである。RLS policy / enablement、`authenticated` grant、actual RLS negative integration、linked / remote、external setupは未完了で、actual RLSは`NOT READY`、全Gateを維持する。
- CONFIRMED / DEC-038 / GROUP RELATION FOUNDATION TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED：Database生成random UUID v4、domain User内nullable unique Auth mapping、認証済みServer detachと`SET NULL`相当の二層防御、Membership→domain User／Groupの`RESTRICT`相当とAuth mapping→Auth identityの`SET NULL`相当、最小active／nonactive marker、existing Supabase CLI＋pgTAP第一候補とremote／linkedで実行不能なlocal-only guardを確定する。User／Group組合せごとのcurrent一件、複数Group所属、User単独unique禁止、statusをunique keyへ含めない境界を維持し、物理名、SQL、migration、RLS、function、pgTAP file、commandは未実装とする。Dockerのinstalled-state読み取り確認は完了したがDocker未検出は未installの可能性を示すだけで断定せず、install／起動／image download／container・volume作成／cleanupは別承認のままとする。
- CONFIRMED / DEC-039 / CLOUD DEVELOPMENT FALLBACK / IMPLEMENTATION AND CONNECTION SEPARATELY GATED：`7bam-dev`をProduction、正式staging、友人βと兼用しないdisposableなisolated development専用環境とし、synthetic dataだけを候補にする。DEC-038のDocker-compatible local runtime先行条件はrelation foundationのadditive構造検証に限り例外化するが、RLS、helper、grant、history／Audit、他Entityへ拡張せず、local再現、corruption、restore等を未完了の検証負債として維持する。CLI login／link、Secret、migration作成・preview・適用、Project変更は別承認とし、cloud結果だけでactual RLSやM2を合格にしない。
- CONFIRMED / DEC-040 / GROUP RELATION FOUNDATION MIGRATION TECHNICAL BOUNDARY / IMPLEMENTATION SEPARATELY GATED：非公開`private` schemaの`domain_users`、`groups`、`current_memberships`、最小column、nullable unique Auth mapping、User／Group pair unique、非cascade FK、Group lookup index、structural pgTAP範囲、local／linked target明示、file作成からpreview／apply／testまでの別Gateを技術境界とする。migration file、SQL、preview、apply、Database test、Project変更は未実行・別承認で、actual RLSは`NOT READY`、M2は未合格のままとする。
- CONFIRMED / DEC-041 / EDITOR ASSET TRAY / NO NEW SCREEN OR ROUTE：βのGroup-scoped Photo Asset選択は`SCR-GRP-001`から入る`SCR-EDT-001` Editor内のAsset trayで行う。独立Asset Library画面・route・Product scope、新しいScreen ID・Test ID・Work package IDを追加せず、Public、Video、Photo切り抜きSticker、他作者Sticker reuse、real-time共同編集を有効化しない。Figma書込みと実装は別Gateとする。
- CONFIRMED / DEC-042 / LOCAL HELPER CHECKPOINT COMPLETE / RLS STILL GATED：`4d4d494655222fd992199a1e0bcbdb9b8741647b` (`feat: add Group membership helper migration`) は承認済みの正確な3file static implementationを追加し、2026-08-27にisolated Codespaceのlocal-only Postgresでprospective owner `postgres`の別承認、migration apply、actual-owner一致、focused helper pgTAP 27/27まで完了した。既存foundation migration / 54-test artifactは不変。RLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integration、corruption fixture / behavior、linked / remote Supabase、Production、formal staging、real dataは未実施・不変で、M2は未合格、actual RLSは`NOT READY`のままとする。
- CONFIRMED / DEC-043 / LOCAL-ONLY MINIMUM GROUP IDENTITY READ RLS CHECKPOINT COMPLETE / OVERALL RLS STILL GATED：`705fc5f2bbafe2cedf0813c68853d5dccdba05c5`はid-only `public.groups`、`private.groups(id)`へのRESTRICT FK、RLS enablement、`private.is_active_group_member(id)`だけのauthenticated SELECT policy、table `SELECT`とhelper `EXECUTE`だけの最小ACLを実装した。isolated local Postgresではversion `20260828000000` recorded、actual owner `postgres`一致、focused RLS pgTAP 31/31 PASSを確認した。helper pgTAPの初回2/27 failureはACL不整合ではなくassertion反転で、`ef48983f9964df0c07b8ace6a5c556505dfe0afa`がtest / repository guardだけを修正し、corrected 27/27 PASSとなった。private schema USAGE / private relation直接権限、write、Group settings / content、corruption fixture / behavior、HTTP `NOT_FOUND`、linked / remote Supabase、Production、formal staging、real dataは未実施・不変で、M2は未合格、actual RLS全体は`NOT READY`のままとする。
- CONFIRMED / DEC-044 / GROUP POST PHYSICAL FOUNDATION / LOCAL-ONLY EXECUTION GATED：`public.posts`はGroup Postだけを置くbase tableとして、DEFAULTなしの`id uuid NOT NULL PRIMARY KEY`、`private.groups(id)`へRESTRICT FKを持つ`group_id uuid NOT NULL`、`group_local_date date NOT NULL`だけを持つ。authenticated SELECTは`private.is_active_group_member(group_id)`だけをallow条件とし、write、helper ACL変更、private直接権限、Solo、author、Asset、content、lifecycleを含めない。local pgTAP実行、linked / remote、Production、formal staging、real dataは別承認で、M2とactual RLS全体は未合格・`NOT READY`のままとする。
- CONFIRMED / ACTIVATION GATED：Publicは現在OFF。友人10〜20人へのβ配布前の独立実装準備対象だが、Activationには別の明示Decisionと人間Review Gateが必要。
- PROVISIONAL / EXPERT REVIEW：未参照Assetは30日復旧期間後に物理削除し、ZINE参照中は保持。
- CONFIRMED：Primary Theme必須、24時間待機なし、最後の承認で即時Completed。
- CONFIRMED：Editorは60秒lease / 20秒heartbeat、切断時read-only。
- CONFIRMED / M5 GATE：Videoは端末処理済みClipだけをServer検査し、再圧縮しない。
- CONFIRMED：Email OTPはResend custom SMTP。
- CONFIRMED：Group Adminなし、全active Memberが招待可能。設定modeは作成時に選ぶ。
- CONFIRMED：MEMBER_EDITABLEでは全Memberが非破壊設定を変更し、除外・Group削除は合意を必要とする。
- CONFIRMED：毎日DB Backup + 暗号化Storage日次copy、Asset copy 30日保持、月1回restore。
- CONFIRMED：7bam全体の運営RoleはPlatform Admin / Researcherの2種類。
- CONFIRMED：DoodleはPageへ直接描画し、βは固定pen、Undo / Redo、layer全消去に限定する。Stickerは固定同梱setを非破壊配置する。他作者Stickerの再利用は同一Private Group内に限定し、明示許可・Credit・REV-004通過前はOFF。
- TECH GATE：自己所有Photoの被写体切り抜きStickerは、端末処理の品質・速度・Privacy・Accessibility・DependencyをM4で検証し、Gate通過時だけβへ追加する。
- BETA TEST：Completed Group ZINEは、βでは全active memberの明示承認が必要。
- BETA TEST：Videoは写真βを先行し、M5安全検証通過後に限定有効化。
- M5 GATE：Video quarantine identityは認証済みServerが発行し、isolated workerが保存済みbytesから再検証する。processed Clipと選択済みThumbnailは別objectを一つのjobで結び、両方の合格または一体cleanupを要求する。
- M5 LOCAL CONTRACT：measurementとproduction preparationを分離する。job-private local stagingは両Upload receipt確認まで保持し、discard時は即時、未完了時は最大24時間で一体cleanupする。初期βはforeground retryだけとし、一つのVideo Asset aggregateがprimary Clipとimmutable Thumbnail derivativeを所有する。

## Referenceの扱い

[reference](../reference/README.md)は根拠確認用です。現行仕様がreferenceと矛盾する場合、docs配下と最新Decisionを優先します。

## 現行Project境界

- 現行7bamと旧Mewri / 旧7bamは別Projectであり、名称、skill、handoff、code、Package構成、Schema、Promptを統合しない。
- Global skill `mewri-ship-beta`と`docs/mewri_*`系の旧文書は、現行7bamの正本ルートに含めない。
- `reference/handoffs`とArchive内の旧資料は、現在のユーザーがlegacy監査・比較・移行を明示依頼した場合だけ読む。
- 詳細な作業境界は[AGENTS.md](../AGENTS.md)、Decisionは[DEC-021](00-governance/decisions-and-changes.md)を正本とする。

## 現在の監査状態

- 最終Decision Sprintと3PASS監査後：Critical 0、High 0。
- 全正本文書は実装Baselineとして使用できる。TBDの対象機能は推測で実装しない。
- PHASE 6は条件付き実装開始可能。外部書込み・契約・Secret・Production・配布は人間承認Gateを維持する。

## Risks

- 同じルールを複数文書で正本化しない。関連文書ではRequirement IDとLinkだけを参照する。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | GPT-5.6 Sol向け文書ルーティング初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5の監査状態とID入口の責務を明示 |
| 0.1.2 | 2026-07-21 | DEC-008〜010とHigh再集計を反映 |
| 0.1.3 | 2026-07-21 | DEC-011〜013とHigh再集計を反映 |
| 0.1.4 | 2026-07-21 | DEC-014〜017とHigh再集計を反映 |
| 0.1.5 | 2026-07-21 | DEC-018〜020、Critical 0 / High 0、PHASE 6判定を反映 |
| 0.1.6 | 2026-07-21 | DEC-021に基づき現行7bamと旧Mewri / 旧7bamの文書ルートを分離 |
| 0.1.7 | 2026-07-22 | DEC-022に基づきEditorのDoodle / Sticker実装計画と再利用Gateを追加 |
| 0.1.8 | 2026-07-22 | DEC-023に基づきDoodle / Stickerのβ操作、Photo切り抜きGate、再利用scopeを確定 |
| 0.1.9 | 2026-07-23 | DEC-024に基づき現在状態と長期Chat handoffのRepository内ルートを追加 |
| 0.1.10 | 2026-07-30 | DEC-029に基づくObsidian local-only閲覧pilotへの非正本ルートを追加 |
| 0.1.11 | 2026-07-31 | DEC-030に基づくVideo quarantine identityと二object一体Gateを重要Decisionへ追加 |
| 0.1.12 | 2026-08-01 | M5 production handoff判断資料と非技術者向け進捗・実装計画への非正本ルートを追加 |
| 0.1.13 | 2026-08-03 | DEC-031のM5 production preparation、local staging、foreground retry、Video Asset aggregate判断を反映 |
| 0.1.14 | 2026-08-03 | DEC-032のPrivate visibility、metadata-free NOT_FOUND、Public配布前準備 / Activation別Gateを重要判断へ追加 |
| 0.1.15 | 2026-08-03 | DEC-033のTST-033 Solo owner evidence、operation分離、metadata-free NOT_FOUND、active-only accessを重要判断へ追加 |
| 0.1.16 | 2026-08-03 | DEC-034のTST-058 Group / Membership evidence、active-only Group、固有NOT_FOUND、Invite発行分離を重要判断とbrief routeへ追加 |
| 0.1.17 | 2026-08-04 | DEC-035のPrivate Solo Completion、Invite lifecycle、RLS / Server責任、migration / environment境界を重要判断とbrief routeへ追加 |
| 0.1.18 | 2026-08-08 | DEC-036のdomain User tombstone、現在Membership / 履歴分離、重複・矛盾fail-closed、active-only lifecycle境界とbrief routeを追加 |
| 0.1.19 | 2026-08-08 | DEC-037のGroup RLS technical boundary、承認済みbrief route、implementation-deferred Gateを追加 |
| 0.1.20 | 2026-08-08 | DEC-038のGroup relation foundation技術境界、Docker読み取り確認結果と別操作Gate、partial-approved brief routeを追加 |
| 0.1.21 | 2026-08-09 | DEC-039のdisposable cloud development fallback、限定local-first例外、接続・適用別Gate、検証負債を重要判断とbrief routeへ追加 |
| 0.1.22 | 2026-08-10 | DEC-040のrelation foundation物理名、最小column、constraint／index、structural test、target明示、preview／apply分離境界と承認済みbrief routeを追加 |
| 0.1.23 | 2026-08-15 | DEC-041のEditor内Asset tray、独立画面・route非追加、既存ID利用、非有効化scopeを重要判断へ追加 |
| 0.1.24 | 2026-08-26 | DEC-042のGroup Membership helper Security Review境界とowner / apply分離Gateを重要判断へ追加 |
| 0.1.25 | 2026-08-28 | 2026-08-27 DEC-042 local helper static implementation、owner承認、local apply、27-test checkpointと未実施RLS / remote境界を同期 |
| 0.1.26 | 2026-08-28 | DEC-043のid-only public Group identity read、SELECT-only RLS、authenticated最小grantと未承認実装境界を重要判断へ追加 |
| 0.1.27 | 2026-08-30 | DEC-043 local-only migration apply、owner一致、31-test / corrected 27-test PASS、assertion repair、未実施remote / broader RLS境界を同期 |
| 0.1.28 | 2026-09-07 | DEC-044のGroup Post 3-column physical foundation、SELECT-only RLS、最小ACL、local-only実行Gateを重要判断へ追加 |
