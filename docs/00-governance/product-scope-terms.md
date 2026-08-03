# Product Principles, Beta Scope, and Terms

**Status:** DRAFT  
**Version:** 0.1.8
**Last updated:** 2026-08-03
**Owner:** Founder / Product Owner  
**Canonical responsibility:** Product原則、β目的・範囲、用語・命名  
**Related documents:** [Flows](../01-experience/flows-and-states.md)、[Screens](../01-experience/screens.md)、[Decisions](decisions-and-changes.md)  
**Source references:** SRC-001  
**Decision references:** DEC-004〜DEC-006、DEC-009〜DEC-023、DEC-032
**Requirement IDs:** PRN-001〜PRN-005、SCP-001〜SCP-011

## Product原則

| ID | Status | Principle |
|---|---|---|
| PRN-001 | CONFIRMED | 違う視点を持ち寄って、普通の日を一人では作れない作品に変える。 |
| PRN-002 | CONFIRMED | センスの高さではなく、センスの方向を見る。 |
| PRN-003 | CONFIRMED | 投稿は軽く、ZINEは深くする。 |
| PRN-004 | CONFIRMED | 制作はPrivateから始め、個人評価を中心にしない。 |
| PRN-005 | CONFIRMED | 明快な操作の中で、異なる感性が衝突できるようにする。 |

判断時には、個人競争を生んでいないか、普通の素材が作品になれるか、未完成を許せるか、公開性が心理的安全性を壊さないかを確認する。

## Targetとβ規模

| ID | Status | Requirement |
|---|---|---|
| SCP-001 | CONFIRMED | 優先Targetは、日常的に会う親しい友人、カップル、クリエイティブ仲間。 |
| SCP-002 | CONFIRMED | β参加者は友人10〜20人。 |
| SCP-003 | CONFIRMED | 1 Groupは3〜5人。 |
| SCP-004 | CONFIRMED | 招待制、Private Groupとし、active Member全員が招待できる。 |
| SCP-005 | CONFIRMED | β配布対象はiOSのみ。 |

## βで検証する仮説

- Themeが投稿負担を下げる。
- 少人数Privateなら未完成素材を投稿できる。
- 個人評価がなくても継続できる。
- 共同ZINEの完成が報酬になる。
- 順番制Editorを迷わず使える。
- Completed ZINEを再読したくなる。
- 写真と最大5秒Videoが共存できる。
- 変化するビジュアルと安定した操作を両立できる。
- DoodleとStickerが、写真だけでは作れない共同ZINEの表現を広げる。

## β Scope

| ID | Area | Status | Scope |
|---|---|---|---|
| SCP-006 | Core | CONFIRMED | Private Group、Today Theme、Photo、Theme / Other |
| SCP-007 | Creation | PROVISIONAL | Solo Workspace、Page-level Editor、Placement、Final Review、Completed ZINE、Reader |
| SCP-008 | Media | BETA TEST | 最大5秒Video。M5通過後に限定有効化 |
| SCP-009 | Discovery / Ops | PROVISIONAL | 最小Feed、最小Profile、最小Platform Admin、Analytics、Audit |
| SCP-010 | Public | OFF / PRE-DISTRIBUTION PREPARATION / ACTIVATION GATED | Public route、mutation、derivative生成、Public featureは現在OFF。友人10〜20人へのβ配布前に独立Work packageで実装準備するが、準備は有効化承認ではない。Activationには別の明示DecisionとReview Gateを必要とする |
| SCP-011 | Editor expression | CONFIRMED / TECH + REUSE GATE | DoodleはPageへ直接描画し、βは固定pen、Undo / Redo、layer全消去に限定する。Stickerは固定同梱setを配置する。自己所有Photo切り抜きStickerは技術Gate通過時だけ追加。他作者Sticker再利用は同一Private Group内、明示許可、username Credit、REV-004通過前はOFF |

Should / Scope再確認：

- Friend、ZINE全体へのReaction / Comment、Inspire、他作者StickerのGroup外再利用。
- Public Profile、Swipe Navigation、Full Editor。

FUTURE：

- Subscription、Lineage Feed、高度Recommendation、大規模Event。
- Commercial material、Marketplace、AI color selection。

Not in Beta：

- 個人Post Like / Comment / Ranking、貢献度Ranking。
- Reels型、Loop、複数Video同時Autoplay。
- Real-time共同編集、参加Request、複雑な公開範囲。
- Visual Seed自動抽出、Style類似判定、報酬、使用回数公開。
- Android / Web正式β。

## Product用語

| Term | Canonical meaning | Status |
|---|---|---|
| 7bam | 公開表示候補のProduct名 | PROVISIONAL |
| Mewri | 現行7bamとは別の旧Project。名称、skill、handoff、code、Package構成、Schema、Promptを現行7bamへ統合しない | SUPERSEDED |
| Group | 3〜5人でPrivate制作する招待制Workspace | CONFIRMED |
| Group Admin | βのGroup内Roleとしては設けない。active Member間に管理権限差を作らない | CONFIRMED for beta |
| Group settings mode | 作成時に作成者が`LOCKED`または`MEMBER_EDITABLE`を選ぶ。後者ではactive Member全員が名前・色・iconを変更できる。timezoneとmode自体はβ中固定し、作成後の作成者に特別権限はない | CONFIRMED for beta |
| Platform Admin | 7bam全体の障害・不正利用・復旧を担当する運営Role。Group内Roleではない | CONFIRMED for beta |
| Researcher | 仮名化AnalyticsとObservation Noteだけを扱い、管理操作・Email・Private Mediaの標準Accessを持たない運営Role | CONFIRMED for beta |
| Solo Workspace | 一人で投稿・編集・完成するWorkspace | PROVISIONAL |
| Theme | その日のThemeに応答する投稿分類 | CONFIRMED |
| Other | 本人が当日のTheme Postを完了後に使えるTheme外投稿 | CONFIRMED |
| Free | 主にSoloを想定するTheme制約なし投稿 | TBD |
| Post | Today / Group / Soloへ現れるMedia投稿 | CONFIRMED |
| Asset | Photo、処理済みVideo、Thumbnailの保存実体 | CONFIRMED |
| Placement | ZINE Page上でのCrop、Rotate、Position。元Assetは変更しない | CONFIRMED |
| Doodle | 有効なPage lock中に対象Pageへ直接描くPage-local drawing layer。白紙素材や再配置可能Assetではない | CONFIRMED for beta |
| Bundled Sticker | 7bamが固定同梱する再配置可能なEditor素材。Member作者・再利用grantは持たない | CONFIRMED for beta |
| Photo cutout Sticker | 本人が所有するPhotoの被写体を切り抜いたPrivate Sticker Asset。端末処理を第一候補とし、M4技術Gate通過時だけβへ追加 | TECH GATE |
| ZINE | Post Assetを配置して作る共同作品 | CONFIRMED |
| Completed ZINE | Primary Themeを選び、Proposal対象Member全員が承認した直後に編集LockされたZINE | CONFIRMED for beta |
| Public Snapshot | Private制作データから分離して作る公開専用表現 | PROVISIONAL |
| Inspire | 明示操作でZINE同士の影響関係をGroup単位で記録すること | CONFIRMED |
| Active member | Proposal作成時に`active`で、承認対象snapshotへ記録されたGroup Membership。Proposal後の新規MemberはそのProposalへ追加しない。対象Memberが離脱・削除された場合はProposalを取消す | CONFIRMED for beta |
| Group local date | Group作成時に固定したIANA timezoneを使いServerが算出・保存するTheme / 投稿gateの日付 | CONFIRMED for beta |

## 関係性

- Friend：相互の個人関係。β Scopeは未確定。
- Group Member：共同制作する関係。
- Subscription：公開Group / Artistを追う一方向関係。FUTURE寄り。

これらをFollow一語に統合しない。

## 評価

- 個人PostにLike、Comment、人気順、個人Ranking、貢献度Rankingを付けない。
- Completed ZINE全体へのReaction / Commentは候補だが、β Scopeは再確認する。
- 数値をFeedで過度に強調しない。

## TBD

- 正式名称、読み。
- SoloのPublic、Theme / Free、Group移行、Asset共有。
- Public Activationの具体的な承認者、取消し、Takedown、UI、schema、provider。実装準備とActivationを分離し、別の明示Decisionまでは有効化しない。
- Friend / Reaction / Comment / Inspireの最終β Scope。
- Photo切り抜きStickerの端末実装可否・対象端末・品質・処理時間・保存形式、他作者Sticker許可取消し後の既存Placement。

## Risks

- Should候補を実装時にMustへ自動昇格すること。
- Public機能がPrivate制作の心理的安全性を壊すこと。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | 現行Product原則とβ Scopeの初稿 |
| 0.1.1 | 2026-07-21 | DEC-009〜010に基づきGroup local dateとactive memberを定義 |
| 0.1.2 | 2026-07-21 | DEC-011〜013に基づき初期Public OFFとβCompletionを確定 |
| 0.1.3 | 2026-07-21 | DEC-017に基づきGroup Admin不採用、全Member招待、設定modeを定義 |
| 0.1.4 | 2026-07-21 | DEC-019〜020に基づきGroup設定対象とPlatform Role用語を確定 |
| 0.1.5 | 2026-07-21 | DEC-021に基づきMewriを別の旧Projectとして現行7bamから除外 |
| 0.1.6 | 2026-07-22 | DEC-022に基づきDoodle作成、Sticker配置、他作者再利用Gateをβ計画へ追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用を反映 |
| 0.1.8 | 2026-08-03 | DEC-032に基づきPublic現在OFF、友人β配布前の独立実装準備、Activation別GateをSCP-010へ反映 |
