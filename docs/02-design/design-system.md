# Design System

**Status:** DRAFT  
**Version:** 0.1.4
**Last updated:** 2026-08-15
**Owner:** Product Owner / Visual Design  
**Canonical responsibility:** Design原則、semantic token、component、motion、視覚一貫性  
**Related documents:** [Screens](../01-experience/screens.md)、[Accessibility](../04-verification/acceptance-accessibility-traceability.md)  
**Source references:** SRC-001〜SRC-003  
**Decision references:** DEC-007、DEC-022〜DEC-023、DEC-041
**Requirement IDs:** DSN-001〜DSN-008、CMP-001〜CMP-013

## Design命題

**PROVISIONAL**

> 明快な器の中で、異なる感性が衝突する。

> Editorial Playground / 編集された遊び場。

## 画面人格

| Area | Personality | Visual implication |
|---|---|---|
| Today / Group | センスのよい友人 | 明るい、直接的、広い余白 |
| Feed / Public ZINE | 若い独立系雑誌の編集部 | 密度と余白、異文化の隣接 |
| Editor | 自由な共同アトリエ | 操作性優先、制作物を邪魔しない |
| Reader | 静かに作品を渡す閲覧空間 | 控えめなChrome、作品優先 |
| Settings / Admin | 明快な道具 | 装飾を減らし誤操作を防ぐ |

## Design原則

| ID | Principle |
|---|---|
| DSN-001 | 作品表現が変化しても、操作位置と意味は予測可能にする。 |
| DSN-002 | Culture感を読みにくさや不安定さで作らない。 |
| DSN-003 | Todayは一つのTheme、Feedは編集された多様性を中心にする。 |
| DSN-004 | 色だけでStateを表さない。 |
| DSN-005 | Photo / Videoを装飾UIより優先する。 |
| DSN-006 | Reduced MotionとData Saverを基本状態として設計する。 |
| DSN-007 | 小画面、safe area、Keyboardを後付けにしない。 |
| DSN-008 | 人間が視覚比較で最終判断できるようにする。 |

## Semantic color tokens

具体的な色値は人間のDesign Sprint後に確定する。現在は役割だけを正本化する。

| Token | Role | Status |
|---|---|---|
| color-accent | 主操作 | TBD |
| color-on-accent | Accent上の文字・Icon | TBD |
| color-accent-muted | 選択補助・淡い面 | TBD |
| color-focus-ring | Keyboard / accessibility focus | TBD |
| color-surface | 基本面 | PROVISIONAL |
| color-surface-raised | Sheet / floating UI | PROVISIONAL |
| color-text-primary | 本文 | PROVISIONAL |
| color-text-secondary | 補足 | PROVISIONAL |
| color-danger | 破壊的操作・重大Error | PROVISIONAL |
| color-success | 完了 | PROVISIONAL |
| color-today-theme | 日ごとのTheme背景 | PROVISIONAL |
| color-group | Group identity | PROVISIONAL |

Platform Accent候補は黒、深い赤 / 赤紫、Cobalt、紫を含む青、Ink blue、Ultramarine。現在の黄色を正式Brand Colorとみなさない。

Today Color：

- Themeごとに変化。
- 単色＋固定Noise。
- 12〜20色の事前Palette候補。
- アプリ内AIによる自動選定はしない。

Group Color：

- Group作成時に一色を設定。
- Today Colorと独立。
- βではNoiseやかすれの調整を作らない。

## Typography

| Token | Use | Status |
|---|---|---|
| type-ui | Navigation、button、status、settings | TBD |
| type-theme | Today Theme、ZINE title | TBD |
| type-body | 説明、Comment、補足 | TBD |
| type-metadata | 日付、Group、Page、progress | TBD |

未決：

- 日本語 / 欧文Font。
- Theme用Font set数。
- Handwrittenを使う範囲。
- License、Web font、fallback。
- Long titleとDynamic Type。

文字サイズを固定して切り捨てず、端末設定拡大と小画面で検証する。

Product Owner選択（2026-10-20、[調査と監査](design-principles-research.md)の比較画像から）：

- 本文（`ui.type.body`／`bodyStrong`）は15px／行の高さ23px（1.53倍）。日本語の本文は1.5倍以上。
- 下のページ名（`ui.type.micro`）は12px／16px。
- 写真のないアイコンの頭文字は白。背景の8色は、白字とのコントラストが4.5:1以上になる濃さにする（`src/ui/kit.tsx`の`avatarColors`）。

## Space / Shape / Shadow

- Today：広い余白。
- Feed：密度と余白を交互にする。
- Editor：操作性とhit areaを優先。
- Group：安心感。
- Radius候補：10〜16px。具体値はcomponentごとに固定する。
- Shadowは通常使わない。
- Floating UIのみ薄いShadow。
- Offset Shadowは演出限定。

間隔tokenの具体値は画面Prototype比較後に確定する。任意の値を画面ごとに増やさない。

## Components

| ID | Component | Required states |
|---|---|---|
| CMP-001 | Primary Camera CTA | default、pressed、disabled、permission error |
| CMP-002 | Media thumbnail | photo、video、loading、failed、deleted-reference |
| CMP-003 | Upload status | processing、uploading、validating、failed、retrying |
| CMP-004 | Group progress | empty、partial、complete |
| CMP-005 | Page lock badge | free、mine、other、expired、completed |
| CMP-006 | Approval control | pending、approved、changes requested、invalidated |
| CMP-007 | Reader controls | back、previous、next、sound、replay |
| CMP-008 | Feed block | Hero、Pair、Shelf、Interlude、Friend Feature |
| CMP-009 | Bottom Sheet | closed、open、keyboard、error |
| CMP-010 | Destructive confirmation | warning、confirmation、pending、failed |
| CMP-011 | Direct Doodle tool | idle、drawing、saving、failed、read-only。固定pen、Undo / Redo、layer全消去 |
| CMP-012 | Sticker tray and Placement | bundled、own-photo-cutout、reuse-allowed、permission-checking、blocked、selected、placed |
| CMP-013 | Photo cutout Sticker maker | source-selecting、processing、preview、unsupported、failed、saved。TECH GATE通過前は非表示 |

全操作componentは、表示名、screen reader label、disabled理由、loading状態を持つ。

`SCR-EDT-001`のAsset trayは新しいComponent IDや独立画面を作らず、Editor layout内で`CMP-002` Media thumbnailを使う。対象GroupのGroup-scoped Photoだけを選択対象とし、loading、empty、failed、permission deniedをEditor内で伝える。Public、Video、Photo切り抜きSticker、他作者Sticker reuseは既存Gate通過前に表示せず、Page単位lockと非破壊Placementを維持してreal-time共同編集へ拡張しない。

## Touch / Gesture

- WCAG 2.2の最低24×24 CSS pxを下回らない。
- 主要操作は内部Design目標として44×44相当以上。
- Swipe、pinch、dragだけで完結させず、必要なtap代替を用意する。
- 横Swipeと縦Scrollの開始方向を判定し、FeedとNavigationを競合させない。
- ReaderのPage tapよりVideo controlを優先する。
- Doodle toolは固定pen、描画中、Undo / Redo、layer全消去、保存状態を色以外でも示す。Brush / palette / eraser / stroke単位選択をβ UIへ追加しない。
- StickerのMove / Scale / Rotateには数値・button等のtap代替を用意し、gestureだけに依存しない。
- Freehand drawing自体の支援方法はM4でAccessibility reviewerと実機検証し、Undo / Redo・全消去・保存はscreen readerから操作可能にする。

## Motion

- TransitionはFade＋軽い移動を基本候補とする。
- Parallaxは一部だけ。
- Reduced MotionでParallax、非必須Animation、Autoplayを停止する。
- Feedの強い変化は全体の一部に限定する。
- MotionでしかStateを伝えないことを禁止する。

## Photo / Video

- 不要な枠、Gradient overlay、Shadowで素材を均一化しない。
- CropはPlacementで非破壊的に行う。
- Videoはloopさせず、終了後Thumbnailへ戻す。
- Gridでは自動再生最大1本、初期mute。
- Data Saverではpreload / autoplayを停止する。

## Doodle / Sticker

- DoodleとStickerはPhoto / Videoを置き換える装飾ではなく、Page上で素材同士をつなぐ表現として扱う。
- DoodleはPageへ直接描く固定pen layerとし、白紙backgroundや独立Placementに見せない。
- Sticker sourceとPlacementを分け、Move / Scale / Rotateでsourceを変更しない。
- 他作者Stickerは作者名と同一Private Group内の再利用可否をtrayと選択状態で理解できるようにする。
- 固定同梱Sticker setとPhoto切り抜きedge品質は、人間のvisual acceptanceと権利確認を通過したものだけ採用する。

## Today仮サンプルの扱い

採用候補：

- 広い余白。
- Themeを主役にするHierarchy。
- 文化的だが読める日本語。
- 紙・印刷物を連想するtexture。

非確定：

- Pink / purple自体。
- Gradientに見える背景。
- Outline Camera。
- 下矢印。
- Headerの具体配置。

## Design確認手順

1. 1画面につきA/B/C最大3案。
2. 同じiPhone frame、同じcontent、同じstateで比較。
3. 画面の印象、情報優先順位、コピー、余白、動き、色、文字、icon、mediaを確認。
4. 選択理由をScreenのChange historyまたはDecisionへ記録。

## TBD

- Accent、Font、Logo、wordmark、spacing scale。
- Feed background palette。
- Today paletteとNoise asset。
- Icon library。

- Photo切り抜きedgeの許容品質・対応端末、fixed pen Doodleのfreehand drawing Accessibility支援。
## Risks

- Style参照の表層だけを模倣すること。
- 未確定tokenをCodexが任意の値で確定すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Design原則とsemantic token初稿 |
| 0.1.1 | 2026-07-22 | DEC-022のDoodle tool、Sticker tray、非破壊PlacementとAccessibility Gateを追加 |
| 0.1.2 | 2026-07-22 | DEC-023の固定pen直接描画、固定Sticker、Photo切り抜き技術Gateを反映 |
| 0.1.3 | 2026-08-15 | DEC-041のEditor内Asset trayを既存Editor layout・Media thumbnailへ接続し、独立画面・新規Componentを追加しない境界を反映 |
| 0.1.4 | 2026-10-20 | PO選択：本文の行の高さ1.53倍、ページ名12px、アイコン頭文字のコントラスト4.5:1以上 |
