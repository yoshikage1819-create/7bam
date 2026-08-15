# Screen Specifications

**Status:** DRAFT  
**Version:** 0.1.9
**Last updated:** 2026-08-15
**Owner:** Product Owner / UX / Visual Design  
**Canonical responsibility:** 画面の目的、情報優先順位、操作、表示状態  
**Related documents:** [Flows](flows-and-states.md)、[Design system](../02-design/design-system.md)、[Acceptance](../04-verification/acceptance-accessibility-traceability.md)  
**Source references:** SRC-001、SRC-003  
**Decision references:** DEC-004〜DEC-006、DEC-009〜DEC-023、DEC-031、DEC-041
**Requirement IDs:** SCR-TOD-001〜002、SCR-CAP-001、SCR-GRP-001、SCR-SOLO-001、SCR-EDT-001、SCR-REV-001、SCR-RDR-001、SCR-FED-001、SCR-PRF-001、SCR-NAV-001、SCR-ADM-001

## 共通画面状態

すべての主要画面は、必要に応じてLoading、Empty、Error、Offline、Permission denied、Retryingを持つ。画面が空白のままにならない。

## SCR-TOD-001 Today / 投稿前

**目的:** Themeを日常観察の入口として一つだけ強く提示する。

表示優先順位：

1. Current user / Group context。
2. Day / Theme。
3. Theme説明。
4. 残り時間。
5. Camera CTA。

確定：

- Themeを中央に大きく、Poster的に表示。
- Themeごとに背景色。
- 単色＋固定Noise。
- 情報量を極端に減らす。
- Camera CTAは塗りつぶし。
- 下方向に追加Contentと下矢印を置かない。

Today仮サンプルのピンク〜紫の質感、広い余白、Themeの強さは比較参照に使う。Gradient風の背景、outline Camera、下矢印は確定仕様にしない。

必要状態：

- Theme loading / error。
- Camera / Photo permission。
- Group timezone設定不備時はTheme / 投稿をfail closedにし、再試行可能なErrorを表示。
- 小画面、safe area。

## SCR-TOD-002 Today / 投稿後

表示：

- 自分の当日Post。
- Group進捗。
- Thumbnail。
- 小さい再撮影 / 追加入口。
- Other解放状態。

本人のTheme PostがcompletedになるまでOtherを解放しない。Upload失敗は完了として見せない。

## SCR-CAP-001 Capture / Preview

- Photo / Video選択。
- Preview、classification、post、retake、discard。
- Videoは最大5秒範囲とThumbnailを選ぶ。
- Processing、Uploading、Validating、Failed、Retryingを区別する。
- Data Saver、残容量、通信状態を必要に応じて示す。
- 初期βのVideo Upload失敗はforegroundで明示Retry / Discardを選ばせ、backgroundで自動再開したように見せない。
- Video discardまたは24時間期限cleanupではClip / Thumbnailが一組で削除対象になったことを示し、片方だけの完了を表示しない。

VideoはM5通過前に表示しない。

## SCR-GRP-001 Group

**人格:** センスのよい友人。

表示：

- Group name / color。
- Member。
- 当日の進捗。
- Post grid。
- Current ZINEとEditor入口。
- Invite / Group Settings。

Rules：

- 参加者以外へGroup存在を漏らさない。
- active Member全員がInviteを作成できる。Group Admin表示は設けない。
- Group作成時に作成者が設定を`固定`または`Member変更可能`から選ぶ。選択前に差を平易に説明し、作成後の作成者を特別扱いしない。
- `固定`では設定をread-only表示する。`Member変更可能`では全active Memberがname、color、iconを編集でき、保存後に変更者と内容を全員へ表示する。
- timezoneと設定modeはβ中固定と表示し、変更Buttonを出さない。
- 本人退出、他Member除外提案、Group削除提案を分ける。除外 / 削除では対象、影響、承認待ちMember、取消・否決状態を表示する。
- Group削除は即時物理削除と表現せず、全員承認と復旧・保持方針を確認する。
- Group Colorは作成時に設定し、Today Colorと分離。
- βでは単一色。Noise調整機能は作らない。
- 同時に自動再生するVideoは最大1本、初期mute、loopなし。
- Asset Libraryの独立入口やrouteは設けない。Group-scoped Photo Assetの選択はCurrent ZINEのEditor入口から`SCR-EDT-001`へ進んだ後に行う。

## SCR-SOLO-001 Solo Workspace

- 一人でPost、Edit、Completeできる。
- 他者承認は不要。
- Group画面の単純コピーにはしない。
- Public、Free、Primary Theme、Group移行、Asset共有はTBD。

未確定操作は表示せず、実装前にDecisionを得る。

## SCR-EDT-001 Editor

**人格:** 自由な共同アトリエ。

表示：

- Page一覧と現在Page。
- 各Pageのlock状態と編集中member。
- 対象Groupに属するPhoto Assetを選択するAsset tray。
- Placement操作。
- Page上へ直接描く固定penのDoodle tool、Undo / Redo、Doodle layer全消去、作成中 / 保存中 / failed状態。
- 固定同梱Stickerのtrayと非破壊Placement。
- 技術Gate通過後だけ、自己所有Photoの被写体切り抜きSticker作成と、同一Private Group内の再利用許可済みStickerの作者・Credit・再利用状態。
- 保存状態。
- Final Review入口。

Rules：

- Page単位lock。
- Asset trayはEditorの一部とし、独立Asset Library画面・route・Product scopeや新しいScreen IDを作らない。
- Asset trayは権威あるprivate parent reference pathと対象Groupの正確に`active`なMembershipで許可されたPhoto Assetだけを表示し、bare Asset IDや別Group参照だけでは選択させない。
- Public、Video、Photo切り抜きSticker、他作者Sticker reuseは既存Gate通過前にAsset trayへ表示せず、real-time共同編集へ拡張しない。
- lock残り時間と接続状態を表示し、lease確認不能時は即座にread-only表示へ切り替える。
- 再接続時に同じrevisionなら再保存、他者更新済みなら自動mergeせずlatest表示 / discardを選ばせる。
- Undo / Redoは直近20操作。保存済みrevisionから復旧できる状態を示す。
- 自分がlockしていないPageはread-only。
- Crop、Rotate、PositionはPlacementに保存し、元Assetを変更しない。
- 他者の素材内容を改変しない。
- DoodleはPage lockを保持する本人が現在Pageへ直接描き、Page revisionのdrawing layerへ保存する。白紙背景のDoodle assetやDoodle Placementを作らない。
- βのDoodleは固定pen、Undo / Redo、layer全消去だけ。Brush / palette / eraser / stroke単位選択は表示しない。全消去はUndo可能な一操作とする。
- StickerはPlacementとしてMove / Scale / Rotateし、素材本体とMember作者Creditを変更しない。固定同梱StickerにはMember Creditを付けない。
- Photo切り抜きStickerは自己所有Photoだけを対象とし、端末内処理の技術Gate通過前は入口を表示しない。
- 他作者Stickerは同一Private Group内に限り、明示的な再利用許可をServerで確認できる場合だけtrayと配置操作を有効にする。
- 許可確認不能、取消し、接続断では新規再利用をfail closedにする。
- Doodleの固定pen、Undo / Redo、全消去、Sticker選択、Move / Scale / Rotateに理解可能なlabelとgesture以外の操作経路を用意する。
- 完了済みZINEはread-only。
- Swipe、drag、pinchにはbutton等の代替操作を検討する。

## SCR-REV-001 Final Review

- 固定されたrevisionをPage順で確認する。
- Primary ThemeをProposal作成前に必須選択し、Review中に確認する。
- 自分のApproval状態と他memberの未回答状態を表示する。
- Approve / Request changes / Cancel proposal。
- Proposal作成時に固定したeligible member全員の承認がCompletion条件。
- Proposal後に参加したMemberは現在の承認対象へ追加しない。対象Memberが離脱した場合はProposal取消しを表示する。
- 内容変更時に承認が無効になったことを明示する。
- Primary Theme未選択ではProposalを開始できない。
- 最後のeligible member承認で即時Completed / read-onlyへ移り、24時間待機表示は設けない。

## SCR-RDR-001 Reader

**人格:** 静かに作品を渡す閲覧空間。

- Completed ZINE専用。
- 左右TapでPage移動。
- Backは固定位置。
- Video PageではVideo操作をPage tapより優先。
- Screen reader向けにPage順、画像説明、操作labelを提供。

Video：

- 1 sessionにつき自動再生最大1回。
- OS許可後に限り音声ON。制約時はUser interaction後。
- Replay、Sound icon右下、loopなし。
- Reduced Motion / Data Saverでは自動再生しない。

TBD：Page番号、progress、END、Reaction / Comment、Inspire、Credit、Web history。

## SCR-FED-001 Feed

**定義:** 編集された出版物の棚。  
**人格:** 若い独立系雑誌の編集部。

初期クローズドβではPublic Feedを無効にする。以下はβ途中でPublic導入Decisionが承認された場合の候補であり、初期実装Scopeではない。

Block候補：

- Hero。
- Pair。
- Shelf。
- Interlude。
- Friend Feature。

Rules：

- 自由scroll。一部Heroだけ軽いsnap。
- layoutは1日または一定時間固定。
- 同形式・強い背景を連続させない。
- 高密度の後に余白。
- Friend参加ZINEを序盤に置きつつ、未知作品も混ぜる。
- 人気順を中心にしない。
- 通常表示はCover、ZINE名、Group名。
- Tap後にReaction / Comment / Inspire / Reader入口の候補。
- 停止時間だけで自動展開しない。

TBD：各Block layout、Card / Bottom Sheet、Friend比率、pagination、固定期間。

## SCR-PRF-001 Profile

**目的:** 人気ではなく、何を見てきたかを示すArchive。

初期βでは本人と参加中Private Groupから許可された最小情報だけを扱い、Public ZINE / Public Group表示は無効にする。

候補：

- 本人が明示公開した素材。
- 参加したPublic ZINE。
- Public Group。
- Doodle / Sticker。
- 編集Page、最近のTheme。

Follower数、人気数値、個人実績Rankingを中心にしない。β最小範囲はTBD。

## SCR-NAV-001 Navigation

基本順序：

~~~text
Today ⇄ Group ⇄ ZINE ⇄ Feed ⇄ Profile ⇄ Today
~~~

- 横Swipeと小さいDot。
- Profileの次はToday。
- Feedの縦Scroll、Editor gesture、OS backとの競合を検証する。
- 専用Index、Navigation人格、loop animationはTBD。

## SCR-ADM-001 Platform Admin

**人格:** 装飾を減らした明快な道具。

Platform Admin最小機能：

- 緊急Invite取消 / Member / Group状態。通常Invite作成はGroup画面で全Memberが行う。
- β monitoring。
- Theme correction。
- Test Group除外。
- Analytics summary。
- Audit。
- 障害・不正利用・Account停止・復旧開始。
- 理由・対象・期限付きのPrivate Media incident access。

重要操作は15分以内の再認証とAuditを必要とする。Researcher画面は仮名化AnalyticsとObservation Noteだけで、Email、Private Media、管理操作を表示しない。Platform AdminはGroup Adminではない。

## Bottom Sheet

- 内容と閉じ方を明示する。
- swipe-downだけでなくclose buttonを持つ。
- Keyboard表示時に主要操作を隠さない。
- Feed Card詳細で採用するかはTBD。

## TBD

- Typography、Accent、Feed layout、Navigation、Profile最小範囲。
- Reader END / Reaction / Comment。
- Platform Admin画面のvisual detail、Researcherのusername表示範囲（初期非表示）。

- Photo切り抜きStickerの対応端末・品質・処理時間・保存形式、同一Private Group内の再利用許可取消し後の既存Placement。
## Risks

- 見た目の変化に合わせてNavigationや基本操作位置まで変えること。
- Loading / ErrorをPrototypeから省略し、成功画面だけを仕様化すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | 主要画面初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5で画面要件IDとCompletionの暫定条件を明示 |
| 0.1.2 | 2026-07-21 | DEC-009〜010のtimezone errorと承認対象snapshot表示を反映 |
| 0.1.3 | 2026-07-21 | DEC-011〜013の初期Public OFFとCompletion表示を反映 |
| 0.1.4 | 2026-07-21 | DEC-014 / 017のEditor復旧表示とGroup同権限を反映 |
| 0.1.5 | 2026-07-21 | DEC-019〜020のGroup設定・承認操作とPlatform Admin / Researcher表示境界を反映 |
| 0.1.6 | 2026-07-22 | DEC-022のDoodle作成、Sticker / Doodle配置、再利用GateをEditorへ追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜きGate、同一Group再利用を反映 |
| 0.1.8 | 2026-08-03 | DEC-031のVideo foreground retry、discard、二object cleanup表示境界をCapture / Previewへ反映 |
| 0.1.9 | 2026-08-15 | DEC-041のGroupから入るEditor内Asset tray、独立画面・route非追加、Group-scoped Photo限定を反映 |
