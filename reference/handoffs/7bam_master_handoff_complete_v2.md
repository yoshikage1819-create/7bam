# 7bam Master Handoff — 壁打ち・Product・UX/UI・Brand・Team・AI導入・Implementation Work 統合完全版

**Status:** Master working handoff  
**Version:** 2.0  
**Updated:** 2026-07-20  
**Purpose:** 7bamプロジェクトの次のChatGPT Project / Work / Deep Research / Codexセッションへ、現在地・決定・未決・実施履歴を漏れなく引き継ぐ  
**Primary audience:** Founder / Product Owner、非エンジニア協力メンバー、ChatGPT、Deep Research、Codex、将来のEngineer / Designer / Reviewer  
**Source coverage:**  
- このチャット全体で明示された判断と修正  
- `7bam_wall_workshop_handoff_complete.md`  
- `7bam_new_work_handoff_complete.md`  
- `7bam_ui_brand_handoff.md`  
- このチャットで作成・修正されたWork指示方針  
- このチャットで判明した過去成果物の不足と訂正

---

# 0. この文書の位置づけ

この文書は、現在参照可能な情報を一つに統合した**Master handoff**である。

ただし、以下を区別する。

1. **現行判断の統合本文**  
   最新判断を優先し、重複を整理した実務用の正本候補。

2. **出典別の原文付録**  
   既存Markdownの情報を省略せず保持するため、原文を付録として収録する。

3. **今後の正式な仕様正本**  
   Work / Deep Researchで資料監査と技術調査を行い、承認されたドキュメント構成に移行した後に成立する。  
   本書をそのまま実装仕様とみなしてはならない。

## 0.1 この統合版が解決する問題

過去の引き継ぎでは、以下が起きていた。

- Product / UX中心の情報と、Team / AI導入中心の情報が分離
- 「完全版」と呼んだ文書にも、元資料の細部が一部欠落
- 確定・暫定・未決・撤回済みの境界が弱い
- 会話内で決まったWork / Deep Research運用がファイルに反映されていない
- Local fixtureや既存UIを正式仕様と誤認する危険
- 吉田葵さんの役割案を確定役割として扱った誤り
- 固定ファイル構成を先に決める案が、後に撤回された

本版では、これらを明示的に統合・訂正する。

## 0.2 状態ラベル

- **CONFIRMED**：ユーザーが明示的に確定
- **PROVISIONAL**：暫定採用
- **BETA TEST**：β版で検証
- **TBD**：未決
- **FUTURE**：将来構想
- **SUPERSEDED**：後の判断で修正・撤回
- **CONFLICT**：資料間で衝突
- **MISSING**：情報不足
- **TECHNICAL FACT**：コード・監査資料で確認済み
- **ACTION DONE**：実施済み
- **ACTION NEEDED**：次に必要
- **EXPERT REVIEW**：法務・セキュリティ等の外部確認が必要

## 0.3 情報源の優先順位

1. このチャット内の最も新しい明示判断
2. 最新の統合ハンドオフ
3. `7bam_new_work_handoff_complete.md`
4. `7bam_wall_workshop_handoff_complete.md`
5. `7bam_ui_brand_handoff.md`
6. 過去の決定ログ・要件
7. UI画像・Prototype・コードから確認できる事実
8. 旧案・仮案
9. 一般論

### 重要

- コードや現在のUIは、**Technical truth**にはなり得るが、Product specificationの正本とは限らない。
- Local fixtureやMock dataを、Shared featureまたは正式仕様とみなさない。
- 外部ベストプラクティスで、7bam固有の思想を上書きしない。
- 後の会話で変更された内容は、後の判断を採用する。

---

# 1. このチャットで追加・修正された重要判断

## 1.1 固定ファイル構成の撤回

**SUPERSEDED**

事前に固定したファイル一覧へ仕様を当てはめる方法。

**CONFIRMED**

固定するのはファイル名やファイル数ではなく、成果物が果たす責務である。

固定するもの：

- 仕様の正本が一意
- Traceability
- Coverage
- Safety
- 非エンジニアの可読性
- Codexが推測せず使えること
- 変更管理
- Acceptance Testへの接続

固定しないもの：

- ファイル数
- ファイル名
- Directory構造
- 分割粒度
- 追跡表を独立させるかどうか

## 1.2 ドキュメント構成は調査後に提案

**CONFIRMED**

Work / Deep Researchは以下を行う。

1. 資料アクセス監査
2. 時系列・矛盾監査
3. 技術・Security・Privacy・Accessibility・AI支援開発の調査
4. 技術構成比較
5. ドキュメントArchitectureを最大3案で提案
6. Directory tree、各Fileの責務、必要領域との対応表、読む順番、移行計画を提示
7. 人間が承認
8. 承認済み構成だけを生成

構成案提示後は、ファイルを作らず停止する。

## 1.3 WorkのPhase構成

```text
PHASE 0
アクセス監査

PHASE 1
資料監査・時系列・矛盾表

PHASE 2
Deep Research・技術比較・β構築計画

PHASE 3
ドキュメント構成の提案

PHASE 4
承認済み構成で初稿作成

PHASE 5
最大3PASS監査

PHASE 6
実装開始判定
```

## 1.4 最大3PASS監査

### PASS 1：完全性

- 必要領域
- Screen
- State
- Entity
- Permission
- Event
- Test
- TBD
- Risk
- 外部Review地点

### PASS 2：整合性・安全性

- 正本重複
- 用語
- Group / Solo
- Photo / Video
- Theme / Other / Free
- UI / Data / Permission
- Retry
- Idempotency
- Delete / Retention
- Public / Private
- Backup / Restore
- Migration / Rollback
- Production safety

### PASS 3：追跡可能性・利用可能性

- Product principleからAcceptance Testまで追える
- 非エンジニア入口
- Codex入口
- 相対Link
- 巨大すぎる文書
- 推測が必要な箇所
- TBD
- 変更容易性

## 1.5 実装前の停止条件

実装開始可能と判断する条件：

- Critical = 0
- High = 0
- 技術構成承認済み
- ドキュメント構成承認済み
- 正本が明確
- 重要TBDが明示
- Codex向け入口
- 非エンジニア向け入口
- Acceptance Test
- Backup
- Restore
- Rollback
- Security停止条件
- 外部専門家Review地点

## 1.6 Codexの安全境界

Codexが自動実行可能な候補：

- File読取
- 承認済み範囲のLocal編集
- lint
- typecheck
- unit test
- non-destructive build
- 静的解析
- Local link検査
- test fixture生成

人間承認が必要：

- 外部書込み
- Deploy
- 課金
- Secret / API key
- Production DB
- Migration適用
- Data削除
- main merge
- Public設定変更
- Scope拡大
- 新規Service導入
- 大きなDependency追加

## 1.7 以前の「完全版」についての訂正

**SUPERSEDED**

先に作成された短い統合版を、完全版として扱うこと。

**CONFIRMED**

先の`7bam_wall_workshop_handoff_complete.md`は、Product / UXの詳細統合としては有用だが、以下が不足していた。

- Team分業
- 吉田葵さん導入
- Slack実施履歴
- AI支援環境
- Technical facts
- Work / Deep Research運用
- 固定ファイル構成撤回
- 出典別原文保持
- 完全性検査

本Master handoffは、これらを補う。

---

# 2. Executive Summary

## 2.1 Product

7bamは、親しい少人数が日常のPhotoや短いVideoを持ち寄り、共同ZINEへ編集するProduct。

中心思想：

> **違う視点を持ち寄って、普通の日を一人では作れない作品に変える。**

比較原則：

> **センスの高さではなく、センスの方向を見る。**

体験原則：

```text
Posting is light.
ZINE is deep.
Theme is the daily entry point.
ZINE is the accumulated reward.
Start from private groups.
AI assists; people create meaning.
```

## 2.2 β版

- 友人10〜20人
- 1 Group 3〜5人
- 招待制
- Private Group
- Photo
- 最大5秒Video
- Theme / Other
- Solo Workspace
- 順番制共同編集
- Completed ZINE
- Reader
- 最小Feed
- 個人Post評価なし
- ZINE全体へ評価を集約

## 2.3 現在の大きな未完了

- β Scope最終表
- Critical Flow
- Completion / Final Review
- Editor Lock / Undo / Version
- Public approval
- Permission Matrix
- Data Model
- Technical architecture
- Acceptance Test
- Typography
- Design System
- Feed Block詳細
- Navigation Prototype
- Team運用の正式化

## 2.4 現在の実装判断

**まだアプリ本体を本格実装する段階ではない。**

先に、正本・Scope・Flow・State・Data・Permission・Test・Technical architecture・Documentation architectureを確定する。

---

# 3. Productの核

## 3.1 中心思想

**CONFIRMED**

> **違う視点を持ち寄って、普通の日を一人では作れない作品に変える。**

7bamは、Photoの上手さ、人気、投稿数、個人のセンスの大小を競うSNSではない。

比較したいもの：

- 同じThemeに対して誰が何を見るか
- 同じ日をどの距離・角度・感情から見るか
- 自分と他人の視点がどこで似ていて違うか
- 単体素材ではなく、複数人の素材が並ぶと何が生まれるか

## 3.2 二層の体験

### 投稿時

- 軽い
- 明るい
- 気軽
- 考えすぎない
- 日常観察の入口

### Completed ZINE

- 深い
- 静か
- 編集的
- 保存・再読したい
- 他者を通して自分の感性を知る

## 3.3 体験循環

```text
日常を観察
↓
Photo / 短いVideoを持ち寄る
↓
共同でZINEを編集
↓
視点の差に気づく
↓
次の日常を少し違う目で見る
```

## 3.4 判断基準

```text
1. センスの大小を競わせていないか
2. 普通の素材でも作品になれるか
3. 親しい人の未完成を許せるか
4. 評価が個人より共同作品へ向くか
5. 多様な世界観を均一化していないか
6. 見た目が変化しても操作は予測可能か
7. Studio Yukikoの表層ではなく編集思想を取り入れているか
8. β版に不要な複雑さを持ち込んでいないか
9. 公開性が制作時の心理的安全性を壊していないか
10. 次の日常の見え方を変える体験につながるか
```

---

# 4. Targetとβ版

## 4.1 Target

**CONFIRMED**

1. 日常的に会う親しい友人
2. カップル
3. クリエイティブ仲間

## 4.2 β規模

**CONFIRMED**

- 友人10〜20人
- 1 Group 3〜5人
- 招待制
- Private Group
- 大規模Communityを初期基準にしない

## 4.3 βで検証する仮説

- Themeが投稿負担を下げる
- 少人数Privateなら未完成素材を出せる
- 個人評価なしでも継続できる
- 共同ZINE完成が報酬になる
- Editorが難しすぎない
- Completed ZINEを再読したい
- Photoと最大5秒Videoが共存できる
- UIの変化と操作の安定を両立できる

---

# 5. 名称・Brand

## 5.1 名称

- 公開表示候補：7bam
- 想定読み：セブンバム
- 旧・内部名称：Mewri

**TBD**

- 正式名称
- 読み
- 意味
- Mewriを内部名として残すか

## 5.2 Technical facts

**TECHNICAL FACT**

- Package / Domain type / RequirementsにMewriが残る
- 既存Preview / UIには7bam表示
- 恒久Rename決定は未確認
- Visible UIはBrowser Local State中心
- Shared Feed実データではない
- Profile数値・Joined Group等にFixtureがある

## 5.3 Brand命題

> **明快な器の中で、異なる感性が衝突する。**

または：

> **明快な道具、予測できない作品。**

**PROVISIONAL**

> **Editorial Playground / 編集された遊び場**

---

# 6. 関係性

## 6.1 Friend

個人と個人の相互関係。

候補：

- 本人が公開した素材
- 参加した公開ZINE
- 公開Group
- 作成したDoodle / Sticker
- 明示的に公開した活動

β Scopeは再確認する。

## 6.2 Group Member

共同制作する関係。

- 投稿
- 編集
- 完成
- 公開判断

## 6.3 Subscription

公開Group / Artistを追う一方向関係。

**FUTURE寄り / β Scope要確認**

## 6.4 原則

```text
Friend = 親しい人
Group = 一緒に作る関係
Subscription = 公開作品を追う関係
```

Follow一語へ統合しない。

---

# 7. Public / Privacy / Evaluation

## 7.1 Private制作

**CONFIRMED**

- Groupの存在はPrivate
- 未完成ZINEを外部公開しない
- 他人の素材を個人が勝手に公開しない
- Completed ZINEだけ任意公開
- 参加Requestなし
- 招待 / 招待Link

## 7.2 Public構造

**PROVISIONAL**

```text
Private production data
↓ Completion / Approval
Public ZINE snapshot
↓
Public Reader / Feed
```

Public画面がPrivate途中データを直接参照しない。

## 7.3 個人Post評価

**CONFIRMED**

- Likeなし
- Commentなし
- 人気順なし
- 個人ランキングなし
- 貢献度ランキングなし

## 7.4 Completed ZINE評価

- ZINE全体へのReaction
- ZINE全体へのComment
- 数値をFeedで過度に強調しない
- 人気順中心にしない
- Commentは自由入力
- 入力補助Promptは置かない

---

# 8. Inspire / Material Rights

## 8.1 Inspire

**CONFIRMED**

- 明示的Inspire時のみ引用
- 似ているだけでは引用しない
- 引用元は個人ではなくGroup
- `Inspired by @groupname`
- Original ZINE名を表示
- β版は関係保存と表示
- Visual Seed自動抽出なし

Visual Seedの理想：

- 自動抽出
- 作者承認

ただしβ版では費用・実装負荷のため不要。

## 8.2 文化的な位置づけ

法的なStyle所有権ではなく、7bam内の文化的な発信元Credit。

候補語：

- Visual Origin
- 表現の起点
- 発信元Credit

## 8.3 Sticker / Doodle

- 作者許可時のみ再利用
- Creditは`@username`
- Tapで作者情報
- 作者以外の内容改変禁止
- Move / Scale / Rotateは許可候補
- 色、線、一部削除、Text変更、切抜き、再配布は禁止
- 使用回数を過度に表示しない
- β版Profileには使用回数を載せない
- 内部集計は可
- 「素材が使われた」通知は候補
- β版は非商用のみ
- 初期公開版では作者が商用可否を選択する構想
- 将来は報酬・Credit・利用履歴を検討
- 新規利用停止は可能
- 既存Completed / Public ZINEでは原則継続
- 権利侵害・規約違反は既存作品から削除可能

---

# 9. Today / Theme / Post

## 9.1 Today

人格：

> センスのよい友人

**CONFIRMED**

- Themeを中央に大きく表示
- Poster的
- Themeごとに背景色
- 単色 + 固定Noise
- Camera CTAは塗りつぶし
- 情報量を極端に減らす
- 下方向に追加Contentなし
- 下矢印なし

投稿後：

- 自分の投稿
- Group進捗
- Thumbnail
- 小さい再撮影Button

## 9.2 Theme / Other / Free

投稿分類：

- `THEME`
- `OTHER`
- `FREE`

概念：

- Theme：その日のThemeへの投稿
- Other：Theme外
- Free：Solo等のTheme制約なし

**TBD**

- Otherの解放条件
- 1日上限
- Group内の誰かの投稿で解放するか
- SoloでのFree
- 日付境界
- Timezone変更時

## 9.3 Photo

- 個別評価なし
- Theme / Other / Freeを持つ
- ZINE素材として再利用
- Post削除とAsset物理削除を分離

## 9.4 Post削除

**CONFIRMED**

削除すると：

- Todayから消える
- Groupから消える
- Profileから消える
- 素材一覧から消える
- 既存ZINE参照は維持
- 参照中Assetは保持

---

# 10. Video

## 10.1 Source / Clip

**CONFIRMED**

- 元動画は最大60秒
- 投稿前に最大5秒区間を選択
- 1〜5秒ならそのまま利用可能
- Uploadするのは処理済みClipのみ
- 元の長尺動画はServer保存しない
- PostとZINEは同一Clip参照
- Loopなし

## 10.2 Create flow

```text
動画選択
↓
元動画長検証
↓
1〜5秒ならそのまま
↓
5秒超なら区間選択
↓
Thumbnail位置
↓
処理
↓
処理済みClipだけUpload
↓
Post作成
```

## 10.3 States

- processing
- uploading
- completed
- failed
- retrying
- discarded

必要：

- Idempotency
- 二重投稿防止
- Retry
- Discard
- Disconnect復旧
- Temporary file cleanup

## 10.4 Playback

### Today / Group Grid

- 1本だけ自動再生
- 最大表示率の動画
- 初期Mute
- Loopなし
- 終了後Thumbnail

### Post Viewer

- 自動再生1回
- 初期Mute
- Replay
- Loopなし

### Reader

- 1 sessionにつき自動再生1回
- 初期音声ON
- Replay
- Sound icon右下
- Loopなし
- Reduced Motion / Data Saverで自動再生無効
- OS / Browser制約時はUser interaction後に音声ON

## 10.5 Video TBD

- 端末側処理技術
- Codec
- Compression
- Resolution
- File size
- Thumbnail失敗
- Background復帰
- Offline retry
- Upload中離脱
- 音声設定保持
- Processing UI

---

# 11. Group / Solo

## 11.1 Group

- 3〜5人
- Private
- 招待制
- 投稿
- 進捗
- Current ZINE
- 共同編集
- 完成
- Group Settings

Group Color：

- 作成時に設定
- Today Colorと独立
- β版は単一色
- Noise / かすれ調整なし

## 11.2 Solo Workspace

- 一人で投稿・編集・完成
- 他者承認不要
- Free Postとの関係
- Groupと完全に同一UXにしない

**TBD**

- Public可否
- Primary Theme
- Theme / Other / Free
- Group移行
- Asset共有

---

# 12. Editor / Completion / Reader

## 12.1 Editor

人格：

> 自由な共同アトリエ

**CONFIRMED**

- Real-time同時編集なし
- 順番制
- Page Lock
- 一人が編集、他は閲覧
- Saveして解放
- Final Review
- Primary Theme

必要状態：

- 誰が編集中
- 保存中
- 保存済み
- 編集終了
- Timeout
- Disconnect
- Recovery
- History
- Undo
- Completed lock

## 12.2 Placement

- Crop / Rotate / PositionはZINE Placement
- 元Assetを直接変更しない
- 作者以外が素材内容を変更しない
- Pageから外す権限はTBD

## 12.3 Completion

存在する要素：

- Completion proposal
- 多数承認または全員承認
- 24時間の取消・修正余地
- Final Review
- Completed lock
- Primary Theme

**TBD**

- 全員一致 / 過半数
- 24時間の開始点
- 取消権限
- CompletionとPublic approvalの分離
- SoloのCompletion

## 12.4 Reader

- 左右TapでPage
- Back固定
- Video PageはVideo操作優先
- Completed ZINE専用
- 静かに作品を渡す閲覧空間

**TBD**

- Page番号
- Progress
- END画面
- Reaction / Comment
- Inspire入口
- Credit
- Web履歴

---

# 13. Feed

## 13.1 定義

> **編集された出版物の棚**

> **表示する作品だけでなく、作品の並べ方そのものを編集する。**

人格：

> 若い独立系雑誌の編集部

## 13.2 Studio Yukiko

取り入れる：

- Scrollごとの高揚
- 密度と余白
- 異文化の隣接
- 多様な刊行物
- 配置そのものの編集

避ける：

- 表層模倣
- 常時高密度
- 読めない小文字
- 操作位置の不安定化
- 見にくさをCulture感と誤認

## 13.3 Scroll / Motion / Background

**CONFIRMED**

- 自由Scroll
- Hero等だけ軽いSnap
- 無限Scroll
- Layoutは1日または一定時間固定
- 後日編集順変更
- Fade + 軽い移動
- 一部Parallax
- Reduced MotionでParallax無効
- Blockごとに背景色
- 基本は明確な境界
- 一部Heroのみ滑らかに接続
- β版は運営 / 開発側が設定

## 13.4 Block

- Hero
- Pair
- Shelf
- Interlude
- Friend Feature

## 13.5 並び

- 同形式を連続させない
- 強い背景を連続させない
- 高密度後に余白
- Friend参加ZINEを序盤へ
- Friendだけにしない
- 未知作品を混ぜる
- 人気順中心にしない
- 一定時間順序固定
- 同一ZINE重複回避

概念比率：

```text
50% 安定
30% Layout変化
20% 強い驚き
```

## 13.6 通常表示 / Tap

通常：

- Cover
- ZINE名
- Group名

Tap後：

- Reaction
- Comment
- Inspire
- Reader入口

停止時間で自動展開しない。

**TBD**

- Card内展開 / Bottom Sheet
- Readerへ入る操作
- 各Block Layout
- Friend / 未知比率
- Pagination
- Loading / Empty / Error
- 固定期間

---

# 14. Navigation / Profile

## 14.1 Navigation

**CONFIRMED**

```text
Today
⇄
Group
⇄
ZINE
⇄
Feed
⇄
Profile
⇄
Today
```

- 横Swipe
- Profileの次はToday
- 小さいDot
- 上部Icon / 下端SwipeからNavigation構想

**TBD**

- 専用Index
- Navigation画面人格
- Editor内Swipe
- Feed縦Scroll競合
- Browser Back / OS Gesture
- Loop Animation

## 14.2 Profile

人気ではなく、何を見てきたかを示すArchive。

候補：

- 本人の公開素材
- 参加した公開ZINE
- 公開Group
- Doodle / Sticker
- 編集Page
- 最近のTheme

感性・趣味例：

- Graffiti
- 女子高生
- 大学生
- Outdoor
- Subculture
- Music
- Fashion

避ける：

- Follower数中心
- 人気数値中心
- 個人実績Ranking

---

# 15. UI / Brand System

## 15.1 画面人格

- Today / Group：センスのよい友人
- Feed / Public ZINE：若い独立系雑誌の編集部
- Editor：自由な共同アトリエ
- Reader：静かに作品を渡す閲覧空間
- Settings：装飾を減らした明快な道具

## 15.2 Color

現在の黄色：

- 暫定
- 正式Brand Colorではない

役割：

```text
Platform Accent = 操作
Today Color = Theme
Group Color = Group identity
ZINE Cover = 各号固有
```

Platform Accent候補：

- 黒
- 深い赤 / 赤紫
- 青
- Cobalt
- 紫を含む青
- Ink blue
- Ultramarine

Token化：

```text
accent
on-accent
accent-hover
accent-muted
focus-ring
```

Today Color：

- Themeごとに変化
- 単色 + 固定Noise
- 12〜20色の事前Palette
- アプリ内AI自動選定なし

## 15.3 Shape / Space / Shadow

- Todayは広い余白
- Feedは密度と余白
- Editorは操作性
- Groupは安心感
- Settingsは静か
- Radius 10〜16px
- Shadowは基本使わない
- Floating UIのみ薄いShadow
- Offset Shadowは演出限定

## 15.4 Typography

**TBD**

- 共通UI Font
- Theme用Font Set数
- 日本語 / 欧文
- Handwritten範囲
- Web Font
- License
- Long title
- Fallback

---

# 16. Accessibility

必須：

- Reduced Motion
- Data Saver
- 十分なTap領域
- 色だけで状態を表さない
- Contrast
- Screen reader label
- 日本語 / 欧文読み上げ
- Safe area
- Small screen
- Keyboard表示
- Gesture競合
- Upload失敗 / Retry
- Loading / Empty / Error

Video：

- Reduced Motion / Data SaverでAutoplayなし
- Thumbnail
- User actionで再生
- Sound state
- Replay

---

# 17. Time Zone / Theme Correction / Admin

## 17.1 Time Zone

影響：

- Today Theme
- Group local date
- Post gate
- Analytics
- 日付変更

必要概念：

- user timezone
- group timezone
- group local date
- timezone history
- effective date
- theme date

**TBD**

- Group timezone決定
- 旅行
- 変更回数
- 過去Post
- 境界直前投稿

## 17.2 Theme Correction

必要候補：

- request
- requester
- target
- reason
- status
- reviewer
- audit log
- count
- notification

**TBD**

- 対象
- 回数
- Adminのみか
- Analytics更新

## 17.3 Admin / Researcher

候補Role：

- Admin
- Researcher
- Operations

Admin候補：

- β monitoring
- Member / Group
- Theme correction
- Test Group除外
- Analytics
- Audit
- 障害
- 不正利用
- Account対応

Researcher：

- 観察メモ
- 必要最小限username
- 管理操作なし / 限定
- 個人情報への過剰Access禁止

安全原則：

- Server-side permission
- Role change history
- 最後のAdminを保護
- 重要操作はAudit
- Production data削除は明示承認

---

# 18. 概念Data Model

## User / Profile

- User
- Profile
- timezone
- status
- created_at
- deleted_at

## Group

- Group
- Membership
- Invite
- Settings
- Color
- Local Date

## Solo

- Solo Workspace
- Solo Settings
- Solo ZINE

## ZINE

- ZINE
- Page
- Page Lock
- Placement
- Completion Proposal
- Approval
- Final Review
- Primary Theme
- Public Snapshot

## Media

- Media Post
- Photo Asset
- Video Asset
- Thumbnail
- Processing Job
- Upload Attempt
- Asset Reference

## Social / Discovery

- Friend
- Subscription
- Reaction
- Comment
- Inspire
- Feed Impression
- Recommendation Impression

## Operations

- Notification
- Theme
- Theme Correction Request
- Timezone Change
- Admin Role
- Observation Note
- Analytics Event
- Audit Record

## 原則

- media_type
- post_type
- Video最大5秒
- Source長尺を保存しない
- ZINE参照中Asset保持
- Post削除とAsset削除を分離
- Completed ZINE lock
- Public Snapshot分離
- Idempotency
- Optimistic concurrency等
- Migration
- Backup
- Restore
- Retention

---

# 19. Permission

Role候補：

- 未ログイン
- 通常User
- Group参加者
- Group作成者
- Solo所有者
- Post投稿者
- ZINE参加者
- 完成提案者
- Researcher
- Admin
- Operations

対象操作：

- Group閲覧
- Post閲覧 / 作成 / 削除
- Theme / Other / Free
- Media取得
- ZINE閲覧 / 編集
- Page Lock
- Placement
- Final Review
- Approval
- Completion
- Primary Theme
- Theme Correction
- Public
- Comment / Reaction
- Admin Dashboard
- Observation Note
- Role変更
- Data削除
- Audit

原則：

- UI非表示だけで守らない
- Server-side validation
- Private dataを直接Publicへ出さない
- Public Snapshot
- Role変更記録
- 最後のAdmin保護
- Fail closed
- Delete rule明文化
- ZINE参照中Assetを物理削除しない

---

# 20. Analytics / β検証

## 20.1 Core funnel

```text
Group created
↓
First media posted
↓
Editor opened
↓
Review proposed
↓
ZINE completed
```

First ZINEとSecond+を分ける。

## 20.2 Property候補

- pseudonymous_user_id
- group_id
- zine_id
- post_id
- media_type
- post_type
- group_local_date
- timezone
- source_screen
- app_version
- beta_cohort
- event_version

## 20.3 Video Event

- video_selected
- clip_range_selected
- thumbnail_selected
- video_processing_started
- video_upload_started
- video_upload_completed
- video_upload_failed
- video_replayed
- video_sound_changed

## 20.4 計測しない

- Media内容
- Comment本文
- 不要な個人情報
- 個人人気Ranking用データ
- センスの数値化
- 不要な位置情報

## 20.5 必要

- 重複排除
- Idempotency
- Test Group除外
- Retention
- Event version
- QA
- Dashboard definition
- Observation tag

---

# 21. β Scope

## Must候補

- Private small Group
- Today Theme
- Photo
- 最大5秒Video
- Theme / Other
- Solo Workspace
- 順番制Editor
- Placement
- Final Review
- Completed ZINE
- Reader
- 最小Feed
- Profile最小
- Admin最小
- Analytics
- Audit
- Backup / Restore
- Acceptance Test

## Should / Scope再確認

- Friend
- Reaction / Comment
- Inspire
- Sticker再利用
- Public ZINE
- Public Profile
- Swipe Navigation
- Full Editor

## Could / Future

- Subscription
- Lineage Feed
- 高度Recommendation
- 大規模Event
- Commercial material
- Marketplace
- AI color selection

## Not in β

- 個人Post Ranking
- Reels型Video
- Loop Video
- Real-time同時編集
- 参加Request
- 複雑な公開範囲
- Visual Seed自動抽出
- Style類似判定
- 報酬
- 使用回数公開

---

# 22. Team分業

## 22.1 Founder / Product Owner

保持するもの：

- Product purpose
- β Scope
- Priority
- Brandの核心
- Feedの高揚感
- Studio Yukikoの影響範囲
- Public / Evaluation / Inspire文化設計
- 重要UI最終選択
- High-risk承認

## 22.2 分業しやすい具体Task

- 決定 / 暫定 / TBD / Future整理
- 画面仕様化
- Today初見観察
- Test手順
- Screenshot比較
- Copy確認
- Low-fi Prototype
- Codex Prompt
- Local Mock小変更
- Test / 差分 / Handoff記録

## 22.3 最初から任せない

- Auth
- DB
- Storage
- Migration
- Production Deploy
- Permission
- Secret
- Payment
- Production data削除
- Public Snapshot
- 広すぎるProject Management
- 新規事業 / 資金調達同時進行

## 22.4 Role名

**TBD**

候補：

- Product Operations Coordinator
- AI Prototype Assistant
- Product Research Coordinator
- Product Operations & Prototype Lead

**SUPERSEDED**

吉田葵さんの正式Roleを`AI Project Operations Lead`と確定すること。

---

# 23. 吉田葵さんの導入

## 23.1 前提

**CONFIRMED**

- 本業はネイリスト
- AI初心者
- Programming初心者
- ChatGPT / Codexを一から学ぶ
- 最初からCode実装を任せない
- 一手ずつ説明する支援が必要

## 23.2 活かせる強み

- 見た目の小差比較
- 違和感を拾う
- 要望を具体化
- 完成像との差を見る
- 接客視点で初見UX評価

## 23.3 導入順

```text
ChatGPTで理解
↓
自分の言葉で説明
↓
画面を観察・記録
↓
決定事項整理
↓
ChatGPTでCodex指示
↓
Codexで小さなLocal変更
↓
人間が差分・画面・Test確認
```

### Phase 1

- 7bam理解
- 用語
- Today初見
- 事実 / AI推測分離
- Handoff memo

### Phase 2

- 決定整理
- 画面観察
- Copy
- Test手順
- Screenshot
- Issue report

### Phase 3

- ChatGPTでTask分解
- 変更範囲
- 禁止範囲
- 完了条件
- 不明点を質問へ

### Phase 4

- 文言
- 余白
- Dummy data
- Static UI state
- Screenshot
- Test
- Handoff

## 23.4 評価基準

```text
分からない時に止まれたか
目的を自分の言葉で説明できたか
AIをそのまま信じなかったか
変更範囲を守ったか
証拠付きで報告できたか
再開可能なメモを残したか
```

---

# 24. AI支援環境

## 24.1 推奨

```text
Slack / Shared Docs
= 正式記録

ChatGPT Project
= 初心者向けCoach・整理・Prompt

Codex
= 限定Code作業

GitHub専用Branch
= 戻せる作業場所

Founder / Reviewer
= 最終確認
```

## 24.2 吉田さん向けProject候補

```text
00_START_HERE.md
01_PRODUCT_CONTEXT.md
02_CURRENT_TASK.md
03_SAFETY_RULES.md
04_GLOSSARY.md
05_HANDOFF_TEMPLATE.md
06_DECISIONS.md
07_COMPLETED_TASKS.md
```

これは吉田さん向け初心者Projectの**候補構成**であり、Implementation Handoff全体の固定ファイル構成ではない。

## 24.3 Codex入口

短い入口文書または公式仕様に沿った指示ファイルへ含める。

- 初心者が操作
- 変更前にPlan
- 一度に一Task
- Production / Auth / DB / Storage / Migration / Secretを変更しない
- Mock data優先
- Test
- Changed files
- Test result
- Remaining questions
- 曖昧なら停止

## 24.4 Automation

最初は完全自動Agentを作らない。

候補：

- 作業開始Reminder
- Handoff Reminder
- 週次整理

3〜5回人間とChatGPTで安定した作業だけ自動化。

---

# 25. Slackで実施済み

## 25.1 最初のDM

**ACTION DONE / SUPERSEDED**

吉田さんへAI Project Operations Leadとして30日Taskを送信。

問題：

- 参考案を確定役割として扱った
- 初心者前提が弱かった
- Scopeが広すぎた

## 25.2 Start Guide

**ACTION DONE**

`aoi_chatgpt_start_guide.md`をSlack DMへ送信済み。

## 25.3 補足連絡

**ACTION NEEDED**

伝えること：

- Role名は確定でない
- 最初は広い成果を求めない
- Codeはまだ行わない
- ChatGPTと7bam理解から開始
- 分からないことの報告もTask
- 適性を見てRoleを決める

---

# 26. 未完了作業

## Product / UX High

- Video最終監査
- Feed Block詳細
- Reader最終監査
- Editor Lock / Version / Undo
- Completion / Final Review
- Public approval
- Permission Matrix
- Data Model
- Acceptance Test

## Product / UX Medium

- Today投稿後Layout
- Navigation Prototype
- Profile最小Scope
- Friend / Subscription β Scope
- Solo
- Reaction / Comment
- Inspire Flow
- Sticker権限

## UI / Brand

- Accent Color
- UI Font
- Theme Font
- Feed背景Palette
- Navigation人格
- Loop Motion
- Card Tap
- Error / Empty / Loading
- Accessibility
- Design Token
- Logo / Wordmark
- Naming

## Technical

- Repository再監査
- Local UI / Shared API接続
- Auth
- Invite
- Media upload
- Video processing
- Public snapshot
- DB schema
- Migration
- RLS / Permission
- Logging
- Analytics
- Monitoring
- Rollback
- Test strategy

## Documentation

- 正本
- Requirement ID
- Decision Log
- Relative link
- TBD管理
- Codex Instructions
- Safety Rules
- Handoff
- Acceptance criteria
- Traceability

## Team

- 第3Memberの得意分野
- 稼働
- Reviewer
- 吉田さんProject
- Codex開始時期
- GitHub Access
- Branch rule
- Weekly goal
- Task board
- DMだけで決定しない運用

---

# 27. 次のWork

## Work 1：正本と差分

成果物：

- Current decisions
- TBD
- Superseded
- Missing evidence
- Archive候補

## Work 2：β Scope最終表

```text
Must
Should
Could
Not in Beta
```

## Work 3：Critical Flow

```text
Invite
↓
Join Group
↓
See Today Theme
↓
Post Photo / Video
↓
See Group Progress
↓
Edit ZINE
↓
Final Review
↓
Read Completed ZINE
```

各Step：

- User action
- Screen
- Data
- Permission
- Loading
- Error
- Empty
- Completion criteria

## Work 4：Prototype

1. Today投稿前 / 後
2. Navigation
3. Feed 5 Block
4. Reader
5. Editor Lock

## Work 5：吉田さんPhase 1

- 7bam理解
- Today初見
- 分からないこと最大5件
- Handoff memo

---

# 28. 壁打ちの再開方法

## 28.1 回答形式

1. 今回決まったこと
2. 注意点・矛盾
3. 次の質問

質問は最大3問を基本とする。  
旧UI / Brand handoffでは4〜6問だったが、長期会話で精度が落ちた反省から、現在は最大3問を優先する。

## 28.2 次に優先する判断

1. β Scope最終表
2. Critical Flow
3. Completion
4. Theme / Other / Free
5. Editor Lock
6. Solo / Group差
7. Video例外
8. Feed Block
9. Navigation
10. Typography
11. Accent Color
12. Admin / Research
13. Public / Delete
14. Technical research
15. Documentation architecture

## 28.3 Product壁打ちの質問候補

### Completion

A. 全員一致  
B. 過半数  
C. 過半数 + 拒否権

### Other解放

A. 本人がTheme投稿後  
B. Group内の誰かがTheme投稿後  
C. 時間経過でも解放

### Editor Lock

A. ZINE全体  
B. Page単位  
C. Object単位

## 28.4 UI壁打ち候補

Typography：

- 無機質 / 文化的 / 親しみ
- Theme Font Set数
- 日本語 / 英字の人格差
- Handwritten範囲

Feed：

- Heroの占有率
- Pairの関係性
- ShelfのTitle
- Interlude内容
- Card内展開 / Bottom Sheet

Navigation：

- Index / Poster / ZINE Shelf
- Dot表示
- 縦Scroll / 横Swipe競合

---

# 29. Documentation Workの完全指針

## 29.1 固定する責務

最終成果物は少なくとも以下をCoverする。

- Product principles
- β purpose / Scope
- Terminology
- UX / Screen
- Design system / Token / Component
- Flow / State
- Logical / Physical Data Model
- Auth / Authorization / Permission
- Privacy / Retention / Security / Threat
- Photo / Video pipeline
- API / Service boundary
- Error / Retry / Idempotency
- Backup / Restore / Migration / Rollback
- Analytics / β validation
- Acceptance Test
- Accessibility
- Admin / Operation / Audit
- Milestone
- Codex rules
- Non-engineer guide
- Local / Staging / Production / Distribution
- Change management
- Decision history
- TBD / Risk / Expert review

## 29.2 構成提案時の必須出力

1. Directory tree
2. 各Fileの責務
3. Canonical source一覧
4. 必要領域との対応
5. 読み手別の順番
6. 最大3案比較
7. 推奨
8. Overengineering確認
9. Existing資料移行
10. Requirement ID
11. Decision history方式
12. Traceability方式

## 29.3 Traceability

```text
Product principle
↓
Beta requirement
↓
Screen / User flow
↓
State transition
↓
Data entity
↓
Permission
↓
Analytics
↓
Acceptance test
```

必須対象：

- Private Group
- Public ZINE
- Group / Solo
- Theme / Other / Free
- Photo / Video
- Post削除
- ZINE参照
- Asset保持
- Editor lock
- Final Review
- Primary Theme
- Theme correction
- Time zone
- Admin
- Data削除
- Core funnel
- Backup
- Rollback

---

# 30. Change Management

新条件を受け取ったら：

1. 要約
2. Product影響
3. UX
4. Screen
5. State
6. Data
7. Permission
8. Analytics
9. Test
10. Operation
11. Security
12. Privacy
13. Cost
14. Migration
15. 正本文書
16. 原則との衝突
17. 最大3問
18. 承認
19. Link更新
20. Test更新
21. Version更新
22. 横断監査

Product principle変更が必要なら：

```text
PRINCIPLE CHANGE REVIEW REQUIRED
```

として停止。

---

# 31. Superseded / 再導入禁止

- 個人Post Like / Comment / Ranking
- Photo単体Ranking
- Contribution Ranking
- Reels型Video
- Video Loop
- 複数Video同時Autoplay
- Source長尺VideoのServer保存
- 大規模Eventをβ UI基準にする
- Real-time同時編集
- 参加Request
- 複雑な公開範囲
- Studio Yukiko表層模倣
- 操作位置を作品ごとに変える
- βとFuture混在
- TBDの推測確定
- Implementation docsの固定File構成
- 無制限Codex loop
- 吉田さんへ最初から広範なRole
- `AI Project Operations Lead`を確定役職として扱う
- Local fixtureをShared production featureと扱う

---

# 32. 現在地

```text
Product思想                 高い確度
Target                      高い確度
Today基本UX                 高い確度
Video基本挙動               高い確度
Feed思想                    高い確度
Feed具体Layout              未完了
Navigation思想              中程度
Navigation具体挙動          未完了
Editor基本方式              中程度
Completion                  未完了
Reader基本方式              中程度
Public / Permission         未完了
Data Model                  未完了
Acceptance Test             未完了
Typography                  未完了
Design System               未完了
Admin / Research            未完了
Technical Architecture      未完了
Team分業                    方針修正済み
吉田さんAI導入              Phase 1準備済み
Documentation Architecture  調査後に決定
Codex本格実装               まだ早い
```

---

# 33. 次のAIへの開始指示

```text
このMaster handoffを7bamの現在地として扱ってください。

1. 最新の明示判断を優先する
2. CONFIRMED / PROVISIONAL / TBD / SUPERSEDEDを混同しない
3. 決定済み事項を再質問しない
4. 質問は最大3問
5. β版とFutureを分ける
6. Technical factは証拠を確認する
7. 現在UIを正式仕様とみなさない
8. Local fixtureをShared featureとみなさない
9. 吉田葵さんの確定Roleはまだない
10. 吉田さんはAI / Programming初心者として支援する
11. 固定File構成を先に決めない
12. Implementation本体を先に作らない
13. まず正本・差分・Scope・Critical Flowを整理する
14. 不明なら停止する
15. Product Ownerの美的判断をAIへ丸投げしない

最初に以下を提示してください。

- Current decisions
- TBD
- Superseded
- Missing evidence
- 次に作るべき一つの成果物
```

---

# 34. 完全性について

本統合本文は、現在参照可能な3つの主要Markdownと、このチャット内の明示判断を統合した。

情報の省略を避けるため、以下の付録へ各Source文書の原文をそのまま収録する。

- Appendix A：`7bam_wall_workshop_handoff_complete.md`
- Appendix B：`7bam_new_work_handoff_complete.md`
- Appendix C：`7bam_ui_brand_handoff.md`

統合本文と付録が衝突する場合は、統合本文の状態ラベルと情報源優先順位に従う。

今後、未参照のProject chat、画像、Repository、Slack thread、`UI_BRAND_CONTEXT.md`、Today画像等が追加された場合は、完全性監査を再実行する。

---

# Appendix A — 7bam_wall_workshop_handoff_complete.md（原文）

# 7bam 壁打ち完全版ハンドオフ
## Product / UX / UI / Brand / Beta Implementation Context

**Status:** Integrated working source  
**Version:** 1.0  
**Last updated:** 2026-07-20  
**Primary use:** 次のChatGPT / Work / Codexセッションへの引き継ぎ  
**Scope:** 現在参照可能なプロジェクト内Markdownと、このチャットで確定・更新された内容の統合  
**Important:** この文書は実装コードではない。現行判断、未決事項、壁打ち進行方法を保持するためのハンドオフである。

---

# 0. この文書の使い方

この文書は、7bamの壁打ちで決まったことを再質問せず、次の未決領域から作業を再開するための統合版である。

次のアシスタントは、まず本書を読み、必要に応じてプロジェクト内の最新チャット、画像、UI案、技術資料を確認する。

## 0.1 情報源の優先順位

仕様が衝突する場合は、次の順で優先する。

1. 時系列上もっとも新しいチャットで、ユーザーが明示的に確定した内容
2. その直前の壁打ちチャットで確定した内容
3. この統合版ハンドオフ
4. 既存のUI / Brand handoff
5. 古いMarkdown、旧案、仮案
6. 外部の一般的なベストプラクティス

外部の一般論で、7bam固有の思想や明示的なユーザー判断を上書きしない。

## 0.2 状態ラベル

本書では必要に応じて、以下の状態を使う。

- **CONFIRMED**：確定
- **PROVISIONAL**：暫定確定
- **BETA TEST**：β版で検証する
- **TBD**：未決
- **FUTURE**：将来構想
- **SUPERSEDED**：後の判断で撤回・変更済み
- **EXPERT REVIEW**：法務・セキュリティ等の外部確認が必要

## 0.3 壁打ちの進行方法

次のアシスタントは、原則として以下の順で回答する。

1. **今回決まったこと**
2. **注意点・矛盾がある場合のみ短く指摘**
3. **次の質問を最大3問**

### 質問ルール

- 1回に最大3問
- 既に確定した事項を再質問しない
- 同じ判断を別表現で繰り返さない
- デザイン判断はA / B / Cの比較で提示する
- 推奨案と理由を明示する
- 専門的な実装判断は、可能な限り調査に基づく推奨案を先に出す
- 人間には、専門知識を必要としない判断を求める
- β版と将来構想を混同しない
- 仕様が不明なら推測せずTBDにする

---

# 1. プロダクト概要

## 1.1 プロダクト名

**現在の呼称:** 7bam  
**想定読み:** セブンバム  
**旧・別案:** Mewri

名称の最終的な関係、正式な読み、意味の説明はTBD。

## 1.2 中心思想

> **違う視点を持ち寄って、普通の日を一人では作れない作品に変える。**

7bamは、写真の上手さやセンスの大小を競うサービスではない。

比較したいのは以下。

- 同じテーマに対して、誰が何に注目したか
- 同じ日を、どの距離・角度・感情から見たか
- 自分と他人の視点が、どこで似ていてどこで違うか
- 写真単体ではなく、複数人の素材を並べたときに何が生まれるか

### 比較原則

> **センスの高さではなく、センスの方向を見る。**

## 1.3 体験の二段階

### 投稿時

- 軽い
- 明るい
- 気軽
- 考えすぎなくてよい
- 日常を観察する入口

### 完成ZINE

- 深い
- 静か
- 編集的
- 作品として読める
- 他者の視点を通して自分の感性を知る

## 1.4 体験循環

```text
日常を観察する
↓
写真や短い動画を持ち寄る
↓
ZINEとして編集する
↓
他者との視点の違いに気づく
↓
次の日常を少し違う目で見る
```

## 1.5 最重要判断基準

今後のUI・機能・技術判断は、最低限以下で確認する。

```text
1. センスの大小を競わせていないか
2. 普通の写真でも作品になれるか
3. 親しい人の未完成を許せるか
4. 個人より共同作品へ評価が向いているか
5. 多様な世界観を均一化していないか
6. 見た目が変化しても操作は予測できるか
7. Studio Yukikoの外見ではなく編集思想を取り入れているか
8. β版に不要な複雑さを持ち込んでいないか
9. 公開性が制作時の心理的安全性を壊していないか
10. 次の日常を違う目で見る体験につながっているか
```

---

# 2. ターゲットとβ版前提

## 2.1 優先ターゲット

1. 日常的に会う親しい友人
2. カップル
3. クリエイティブ仲間

## 2.2 β版の規模

- 友人10〜20人程度の限定共有
- 1グループ3〜5人程度
- 少人数の親しい関係が前提
- 招待制
- 大規模コミュニティは初期UI基準にしない

## 2.3 β版の目的

β版は、機能を大量に載せることが目的ではない。

検証したい中心仮説は次のとおり。

- 親しい少人数で、日常写真や短い動画を持ち寄る行為が継続するか
- 個人投稿への評価がなくても、共同ZINE完成が動機になるか
- Theme / Otherの構造が投稿のきっかけになるか
- ZINE編集が難しすぎず、共同制作感を生むか
- 完成作品を見ることで、次の日常の見え方が変わるか
- Photoと最大5秒のVideoが同じプロダクト思想の中で成立するか

---

# 3. 関係性モデル

7bam内の関係は、概念上3種類に分ける。

## 3.1 Friend

個人と個人の相互関係。

候補として見せられるもの：

- 本人が公開した素材
- 本人が参加した公開ZINE
- 本人が参加している公開グループ
- 本人が作成した落書き・ステッカー
- 本人が明示的に公開した活動

**BETA:** Friendの最小実装範囲は、最終βスコープで再確認する。

## 3.2 Group Member

一緒にZINEを作る関係。

- 投稿
- 素材共有
- 共同編集
- 完成判断
- 公開判断

## 3.3 Subscription

公開グループやアーティストを追う一方向関係。

- 新しい公開ZINE
- 完成作品
- 将来のイベント案内

**FUTURE寄り。** β版では優先度を再確認する。

## 3.4 原則

```text
Friend = 親しい人との関係
Group = 一緒に作る関係
Subscription = 公開作品を追う関係
```

「Follow」という一語にすべてをまとめない。

---

# 4. 公開・プライバシー

## 4.1 β版の基本方針

- グループの存在は非公開
- 未完成ZINEはグループ外へ公開しない
- 他メンバーの投稿を個人が勝手に公開できない
- 完成したZINEのみ任意公開できる
- 参加リクエスト機能は作らない
- 参加は直接招待または招待リンク
- 公開範囲の制御を細かくしすぎない

## 4.2 公開データと制作データの分離

推奨する概念構造：

```text
非公開制作データ
↓ 完成・承認
公開用ZINEスナップショット
↓
一般閲覧
```

公開画面が、非公開グループの途中状態を直接参照しない構造を優先する。

## 4.3 参加リクエストを作らない理由

- 参加拒否が心理的に重い
- 誰が拒否したかが人間関係トラブルにつながる
- 承認フローが複雑になる
- β版は既存の関係を持ち込む設計にする

## 4.4 公開同意

以下はTBD。

- 完成時に全員同意が必要か
- 多数決か
- 完成承認と公開承認を分離するか
- 公開後の取り下げ
- グループ解散時
- アカウント削除時

これらは権限、データ保持、法務へ影響するため、実装前に確定する。

---

# 5. 評価・リアクション

## 5.1 個人投稿

個別のPhoto / Video Postへ第三者評価を表示しない。

- いいね数なし
- コメント数なし
- 人気順なし
- 個人投稿ランキングなし
- 貢献度ランキングなし

## 5.2 完成ZINE

完成ZINE全体には、将来的またはβ版範囲として以下を持てる。

- ZINE全体へのリアクション
- ZINE全体へのコメント
- リアクション数
- コメント数

ただし、一覧上で数値を過度に強調しない。

## 5.3 評価設計の理由

```text
自分の写真が評価された
ではなく
みんなで作ったZINEが届いた
```

承認欲求の対象を個人写真ではなく、共同制作の成果へ移す。

---

# 6. Inspire / 引用

## 6.1 基本思想

明示的にInspire機能を使って新しいZINEを作った場合のみ、引用関係を記録する。

```text
似た表現を独立して作った
→ 引用なし

元ZINEを見てInspireから制作した
→ 引用あり
```

## 6.2 表示単位

スタイル引用元は、個人ではなくグループ。

例：

```text
Inspired by @groupname
Original ZINE: “TITLE”
```

## 6.3 β版

- Inspire関係を保存
- `Inspired by @groupname`を表示
- 専用の系譜セクションは作らない
- Visual Seed自動抽出はしない

## 6.4 将来

- Origins / Visual Lineage
- 派生マップ
- 引用伝播を発見アルゴリズムへ反映
- 異なるグループへの広がりを評価
- 単純引用数ランキングは避ける

---

# 7. 落書き・ステッカー

## 7.1 再利用

作者が許可した場合のみ、他ユーザーも使用可能。

## 7.2 クレジット

- スタイル引用：`@groupname`
- ステッカー・落書き作者：`@username`

## 7.3 作者表示

常時表示しない。

素材をタップすると、情報パネルまたはBottom Sheetを表示する。

例：

```text
Sticker
“Broken Star”
Created by @username
Commercial / artist event use: Not allowed
```

## 7.4 改変

作者以外は内容改変不可。

許可候補：

- 移動
- 拡大・縮小
- 回転

許可しない：

- 色変更
- 線変更
- 一部削除
- テキスト変更
- 切り抜き
- 元データ再配布

詳細権限はTBD。

## 7.5 利用停止

- 作者は新規利用を停止できる
- 検索から消える
- 既に完成・公開されたZINEでは原則継続
- 権利侵害・規約違反の場合は既存作品からも削除可能

---

# 8. プロダクト構造

## 8.1 主要領域

- Today
- Group
- Current ZINE
- Editor
- Reader
- Feed
- Profile
- Solo Workspace
- Settings
- Admin / Research

## 8.2 基本ナビゲーション

```text
Today
⇄
Group
⇄
ZINE
⇄
Feed
⇄
Profile
```

- 横スワイプが基本
- Profileの次はTodayへループする構想
- 現在地表示は小さなドット
- Navigation画面を独立した画面群として扱う構想あり

## 8.3 Editor内の例外

Editorでは横スワイプが素材操作と衝突するため、通常画面と別扱いにする。

候補：

- Editor内の画面遷移スワイプを無効化
- 明示的な退出操作
- 画面端スワイプのみ

**TBD:** 最終方式。

---

# 9. Todayと投稿ゲート

## 9.1 Todayの役割

Todayは、その日のテーマと投稿行動を最小情報で示す。

画面人格：

> **センスのよい友人**

- 押し付けない
- 普通のものを面白がる
- 未完成を許す
- 短く誘う

## 9.2 Today画面の確定方針

- テーマを中央に大きく表示
- ポスターのような構成
- 背景は単色＋固定ノイズ
- カメラCTAは大きく、塗りつぶし
- 情報量は極端に少なくする
- 下方向に追加コンテンツを置かない
- 下矢印は不要
- 投稿後は自分の投稿とグループ進捗を表示
- 投稿後CTAはサムネイル＋小さな再撮影導線

## 9.3 Theme / Other / Free

投稿は少なくとも次の分類を持つ。

- `THEME`
- `OTHER`
- `FREE`

### 概念

- Theme：その日のテーマに対する投稿
- Other：テーマ外の投稿
- Free：Solo等でテーマ制約を持たない投稿に使う可能性

### Theme gate

Theme投稿を先に促し、Otherをすぐに解放しない設計が採用されている。

ただし、以下の具体条件は実装資料で再確認する。

- Otherがいつ解放されるか
- 1日の投稿上限
- ThemeとOtherの並び
- SoloでFreeをどう扱うか
- 日付境界
- タイムゾーン変更時の扱い

---

# 10. Photo Post

## 10.1 基本

- PhotoはTodayまたは関連投稿導線から作成する
- PostはTheme / Other / Freeのいずれかに属する
- 個別Postに人気指標を付けない
- ZINEの素材として再利用できる

## 10.2 削除

Post削除時：

- Todayから消える
- Groupから消える
- Profileから消える
- 素材一覧から消える
- 既存ZINE内の参照は維持される
- ZINE参照が残る間、assetは保持される

これはVideoにも共通する。

## 10.3 データ原則

PostとAssetを概念的に分ける。

- Post：ユーザーが投稿として扱う記録
- Asset：Photo / Videoの実ファイル
- ZINE Placement：ZINE内での配置情報
- ZINEはPostまたはAssetを参照する
- Post削除とAsset物理削除は同一ではない

---

# 11. Video Post

## 11.1 β版の中心仕様

**CONFIRMED**

- 元動画は最大60秒
- ユーザーは投稿前に最大5秒の区間を選択
- 1〜5秒の動画は、そのまま利用できる
- サーバーへアップロードするのは処理済みクリップのみ
- 元の長尺動画はサーバーへ保存しない
- 同じクリップをPostとZINEで再利用する
- ループ再生しない

## 11.2 想定データ

```text
media_type: PHOTO | VIDEO
post_type: THEME | OTHER | FREE
duration_ms: 1000–5000
source_duration_ms: <= 60000
thumbnail_position_ms
```

必要に応じて以下も持つ。

- processing_state
- upload_state
- thumbnail_asset
- width
- height
- codec
- file_size
- created_at
- deleted_at
- reference_countまたは参照テーブル

## 11.3 Video作成フロー

```text
動画を選択
↓
元動画長を検証
↓
1〜5秒ならそのまま進む
↓
5秒超なら区間選択
↓
サムネイル位置選択
↓
端末側または採用技術に適した場所で処理
↓
処理済みクリップだけupload
↓
Post作成
```

## 11.4 Upload失敗

必要な状態：

- processing
- uploading
- completed
- failed
- retrying
- discarded

必要要件：

- 二重投稿防止
- idempotency
- retry
- discard
- 通信切断からの復旧
- 途中ファイルの掃除
- 失敗時に元動画を勝手に再uploadしない

## 11.5 Today / Groupでの再生

**CONFIRMED**

- 画面内で1本だけ自動再生
- 初期ミュート
- ループなし
- 再生終了後はサムネイルへ戻る
- 同時に複数動画を自動再生しない
- もっとも表示率が高い対象を再生する設計が有力

## 11.6 Post Viewerでの再生

**CONFIRMED**

- 自動再生は1回
- 初期ミュート
- replay可能
- ループなし

## 11.7 Readerでの再生

**CONFIRMED**

- 1セッションにつき自動再生1回
- 初期音声はON
- replayボタンあり
- soundアイコンは右下
- ループなし
- Reduced MotionまたはData Saver時は自動再生を無効化

## 11.8 削除と参照保持

Video Postを削除した場合：

- Today / Group / Profile / 素材一覧から消える
- 既存ZINE参照は維持される
- 参照中assetは保持される
- 参照がなくなった後の物理削除条件はTBD

## 11.9 明示的に避けるもの

- Reels型の連続視聴
- 無限ループ
- 複数動画の同時自動再生
- 自動的な音声ONの一覧再生
- 動画の人気ランキング
- 元の長尺動画のサーバー保存
- ZINE用に別動画を再uploadさせること

---

# 12. Group

## 12.1 前提

- 少人数
- 非公開
- 3〜5人
- 親しい関係
- 招待制

## 12.2 Groupの役割

- メンバー確認
- 進捗確認
- 素材投稿
- Current ZINEへの入口
- 共同編集
- 完成判断
- Group Settings

## 12.3 Group画面の人格

Todayと同様に、安心感のある「センスのよい友人」。

## 12.4 グループカラー

- 作成時にメンバーが設定
- Todayカラーとは独立
- β版では単一色
- ノイズ・かすれ・強度調整なし
- 将来カスタム色追加の可能性

---

# 13. Solo Workspace

## 13.1 役割

一人でも7bamの制作循環を試せる領域。

- Groupがなくても投稿・編集・完成が可能
- 他者承認は不要
- Free Postの扱いに関係する
- 共同制作ではないため、Groupと完全に同一UXにしない

## 13.2 Groupとの差

- 承認者が一人
- 共同編集ロックは不要または簡略化
- 完成判断が即時
- 投稿分類にFreeを使用する可能性
- 公開方針は独立検討

## 13.3 TBD

- Solo ZINEの公開可否
- SoloのPrimary Theme
- SoloのTheme / Other / Freeの詳細
- Groupへの移行
- Solo素材をGroupで使えるか

---

# 14. ZINEと共同編集

## 14.1 少人数共同編集

- 全員が同じZINEを編集できる
- Photo、Video、文字、落書き、ステッカーを配置
- 複数人の痕跡が残る
- 完成形を一つに限定しない

## 14.2 β版の編集方式

リアルタイム同時編集は行わない。

順番制編集：

```text
ページを開く
↓
編集権を取得
↓
一人が編集
↓
他メンバーは閲覧
↓
保存
↓
ロック解放
```

## 14.3 必要状態

- 誰が編集中か
- 保存中
- 保存済み
- 編集終了
- タイムアウト
- 通信切断
- 復旧
- 変更履歴
- Undo
- 完成後ロック

## 14.4 原素材と配置

- 元Postの完全削除は投稿者のみ
- ZINEページから外す操作は、他メンバーにも許可する候補
- トリミング・回転・配置はZINE Placementとして保存
- 元Asset自体を直接変更しない
- 作者以外が素材内容を改変しない

## 14.5 表紙

ZINE表紙は自由構成。

- Photo
- Video
- 落書き
- タイポグラフィ
- ステッカー
- 色面

Groupカラーは初期案に使えるが、強制しない。

完成・公開後の表紙は固定する方向。

---

# 15. Completion Proposal / Final Review / Primary Theme

## 15.1 完成提案

共同ZINEは、誰かが完成を提案する。

必要な概念：

- proposal creator
- proposed_at
- approval state
- cancel window
- final review
- completion

## 15.2 多数承認

複数人グループでは、完成に一定の承認を必要とする。

**TBD:** 全員一致か多数決か。  
既存会話では「多数承認」「24時間取消」の要素が存在するため、実装仕様化前に正確な閾値を確認する。

## 15.3 24時間

完成後または提案後に24時間の取消・修正余地を持たせる仕様が存在する。

**TBD:** 正確な開始点と取消権限。

## 15.4 Final Review

- 公開前または完成前の最終確認
- ページ順
- 表紙
- Primary Theme
- 権利・公開
- 動画再生
- クレジット
- Inspire
- コメント可否

## 15.5 Primary Theme

完成ZINEにはPrimary Themeを持たせる。

目的：

- 作品の主軸
- Feed表示
- 発見
- 管理上の分類

**TBD:** 自動候補、手動選択、変更権限、訂正回数。

---

# 16. Reader

## 16.1 役割

完成ZINEを、作品として深く読む画面。

画面人格：

> **若い独立系雑誌の読書体験**

## 16.2 基本操作

- 左右タップでページ移動
- Backは固定
- 動画ページでは動画操作を優先
- UIは作品を邪魔しない
- ただし操作は予測可能

## 16.3 Video page

- 自動再生1回
- 初期音声ON
- replay
- soundアイコン右下
- ループなし
- Reduced Motion / Data Saverでは自動再生しない

## 16.4 Readerでの注意

- ZINE内の動画は、FeedやPost Viewerより深い鑑賞文脈にある
- そのためReaderのみ初期音声ON
- ただし端末仕様、ブラウザ制約、OSポリシーで自動音声再生できない場合のフォールバックが必要
- その場合はユーザー操作後に音声ONとする

---

# 17. Feed

## 17.1 目的

一般的なSNSの均一カード一覧ではなく、編集された刊行物の棚。

> **表示する作品だけでなく、作品の並べ方そのものを編集する。**

画面人格：

> **若い独立系雑誌の編集部**

## 17.2 原則

- 人気だけで並べない
- 個人写真の評価を使わない
- 異なる文化を隣接させる
- Friend作品を優先しすぎない
- 未知作品も混ぜる
- 同じ形式を連続させない
- 高密度の後に余白
- 強い背景を連続させない
- 一定時間は順序を固定

## 17.3 刺激の比率

概念比率：

```text
50% 安定して読める
30% レイアウト変化
20% 強い驚き
```

## 17.4 ブロック候補

- Hero
- Pair
- Shelf
- Interlude
- Friend Feature

## 17.5 発見優先順位の暫定案

1. Friendが参加した新しいZINE
2. 購読中グループのZINE
3. 新しく公開されたZINE
4. 編集的に選ばれた未知のZINE
5. リアクションや引用を補助的に使う作品

## 17.6 通常表示

中心情報：

- 表紙
- ZINE名
- グループ名

リアクション・コメント・Inspire等は、β版ではタップ後に展開する方向。

## 17.7 タップ

Readerへ即遷移せず、Feed内で情報を展開し、その後別操作でReaderへ入る案が存在する。

**TBD:** カード内拡張かBottom Sheetか。

## 17.8 モーション

- 基本はフェード＋軽い移動
- Hero / Interludeのみ限定的パララックス
- Reduced Motion時はパララックス無効
- 通常移動は必要最小限残す

---

# 18. Profile

プロフィールは人気を見せる場所ではなく、その人が何を見てきたかを見せる個人アーカイブ。

候補：

- 本人が公開した素材
- 参加した公開ZINE
- 公開グループ
- 作成した落書き・ステッカー
- 編集したページ
- 最近参加したテーマ

避ける：

- フォロワー数中心
- 人気ランキング
- 個人投稿の反応数中心
- 貢献度ランキング

---

# 19. UI / Brand

## 19.1 中心命題

> **明快な器の中で、異なる感性が衝突する。**

または：

> **明快な道具、予測できない作品。**

## 19.2 ビジュアルコンセプト

**Editorial Playground / 編集された遊び場**

### Editorial

- 写真の順序に意味
- ページ間のリズム
- Feed全体も編集物
- 出典やグループ文化を記録

### Playground

- 完璧でなくてよい
- 落書きやステッカー
- 複数人の痕跡
- 正しいセンスを決めない

## 19.3 Studio Yukikoの扱い

表層模倣をしない。

取り入れるもの：

- スクロールのテンポ
- 多様な世界観を一つに置く編集力
- 密度と余白の落差
- 予想外の隣接
- 多様な刊行物が並ぶ感覚
- 配置自体で差を作ること

避ける：

- 常に高密度
- 小さすぎる文字
- 操作を作品へ溶かす
- ナビゲーション位置の不安定化
- 特定作品の直接模倣
- 見にくさをカルチャー感と混同

### UI原則

> **見た目は予測できないが、操作は予測できる。**

---

# 20. 色・形状・余白

## 20.1 色の役割

```text
共通アクセント色
→ 操作

Todayカラー
→ 今日のテーマ

Groupカラー
→ グループのアイデンティティ

ZINE表紙
→ その号固有の世界観
```

## 20.2 共通アクセント色

TBD。

候補：

- 黒
- 深い赤 / 赤紫
- 青
- コバルト
- 紫を含む青
- インクのような濃い青
- ウルトラマリン

実装ではデザイントークン化する。

例：

```text
accent
on-accent
accent-hover
accent-muted
focus-ring
```

## 20.3 Todayカラー

- テーマごとに変える
- β版は単色＋固定ノイズ
- 12〜20色程度の事前パレット候補
- アプリ内AI自動選定は不要

## 20.4 余白

- Today：広い
- Feed：密度と余白を交互
- Editor：作業性重視
- Group：安心感
- Settings：静かで明快

## 20.5 角丸

中程度、10〜16pxの範囲が暫定。

## 20.6 影

基本はほぼ使わない。

階層は以下で作る。

- 枠線
- 色面
- 重なり
- 余白
- タイポグラフィ

限定的に薄い影を使う候補：

- カメラボタン
- Bottom Sheet
- 編集ツール
- ドラッグ中素材

---

# 21. タイポグラフィ

未決領域が多い。

## 21.1 決まっている方向

- Todayテーマは数種類の書体セットから変更可能
- 違和感が強い場合は固定太字サンセリフへ戻せる
- UI本文は可読性優先
- 手書き要素はUI全体ではなく、作品内へ限定する方向が有力
- 日本語と欧文の人格差を持たせる可能性

## 21.2 未決

- 共通UIフォント
- 日本語フォント
- 欧文フォント
- Today用書体数
- 書体選択規則
- 数値・時刻の書体
- Feed見出し
- Reader UI
- Admin UI
- ライセンス

---

# 22. Accessibility / Reduced Motion / Data Saver

## 22.1 必須方針

- Reduced Motionを尊重
- Data Saverを尊重
- 動画自動再生を無効化できる
- タップ領域を十分確保
- 色だけで状態を示さない
- コントラスト確保
- スクリーンリーダー用ラベル
- 日本語と欧文の読み上げ確認
- safe area対応
- 小画面対応
- キーボード表示時の崩れ防止

## 22.2 動画

Reduced MotionまたはData Saver有効時：

- 自動再生しない
- サムネイルを表示
- ユーザー操作で再生
- 音声状態が分かる
- replayが分かる

---

# 23. Time Zone

タイムゾーンは、Todayテーマ、Group local date、投稿ゲート、日付変更に影響する。

必要な概念：

- user timezone
- group timezoneまたはgroup local date
- timezone change history
- effective date
- theme date
- analytics上のlocal date

**TBD:**

- Group timezoneの決定方法
- 個人とGroupの不一致
- 旅行時
- 変更回数制限
- 過去Postの扱い
- 日付境界直前の投稿

---

# 24. Theme Correction

テーマ訂正機能または運営訂正フローが存在する。

必要な要素：

- correction request
- requester
- target theme
- reason
- status
- reviewer
- audit log
- correction count
- notification

**TBD:**

- ユーザーが1回だけ申請できるのか
- Adminのみ変更できるのか
- Primary Themeと日次Themeのどちらが対象か
- 変更後のFeed / Analytics更新

---

# 25. Admin / Research

## 25.1 必要な役割候補

- Admin
- Researcher
- Operations

## 25.2 Admin機能候補

- βモニタリング
- メンバー管理
- Group確認
- Theme correction
- テストGroup除外
- Analytics確認
- Audit log
- 障害確認
- 不正利用対応
- アカウント対応

## 25.3 Researcher

- 観察メモ
- β行動の確認
- 必要最小限のusername表示
- 個人情報への過剰アクセス禁止
- 管理操作は不可または限定

## 25.4 Admin安全原則

- UI非表示だけで権限を守らない
- サーバー側検証
- 役割変更履歴
- 最低1人のAdminを維持
- 最後のAdminは降格不可
- 重要操作はAudit log
- production data削除は明示承認

---

# 26. 概念データモデル

以下は論理レベルの候補。物理モデルは技術選定後に確定する。

## 26.1 User / Profile

- User
- Profile
- timezone
- status
- created_at
- deleted_at

## 26.2 Group

- Group
- Group Membership
- Invite
- Group Settings
- Group Color
- Group Local Date

## 26.3 Solo

- Solo Workspace
- Solo Settings
- Solo ZINE

## 26.4 ZINE

- ZINE
- Page
- Page Lock
- ZINE Placement
- Completion Proposal
- Approval
- Final Review
- Primary Theme
- Public Snapshot

## 26.5 Media

- Media Post
- Photo Asset
- Video Asset
- Thumbnail
- Media Processing Job
- Upload Attempt
- Asset Reference

## 26.6 Social / Discovery

- Friend
- Subscription
- Reaction
- Comment
- Inspire
- Feed Impression
- Recommendation Impression

## 26.7 Operations

- Notification
- Theme
- Theme Correction Request
- Timezone Change
- Admin Role
- Observation Note
- Analytics Event
- Audit Record

## 26.8 必須データ原則

- Photo / Videoを明示
- Theme / Other / Freeを明示
- 動画は最大5秒
- 元の長尺動画はサーバーに残さない
- ZINE参照中assetは保持
- Post削除とasset物理削除を分離
- 完成ZINEは創作的にロック
- 公開用スナップショットを分離
- idempotency key
- optimistic concurrencyまたは同等
- migration
- backup
- restore
- retention

---

# 27. 権限原則

## 27.1 役割

- 未ログイン
- 通常ユーザー
- Group参加者
- Group作成者
- Solo所有者
- Post投稿者
- ZINE参加者
- 完成提案者
- Researcher
- Admin
- Operations

## 27.2 対象操作

- Group閲覧
- Post閲覧
- Post作成
- Theme / Other / Free投稿
- Post削除
- Media取得
- ZINE閲覧
- ZINE編集
- Page lock
- Media配置
- Media除去
- Final Review
- 承認
- 完成
- Primary Theme
- Theme correction
- 公開
- コメント
- リアクション
- Admin dashboard
- 観察メモ
- 権限変更
- データ削除
- Audit log

## 27.3 原則

- UIでボタンを隠すだけでは不十分
- サーバー側検証
- 非公開制作データを直接公開しない
- 公開スナップショットを使用
- 権限変更を記録
- 最後のAdminを保護
- 失敗時は安全側へ倒す
- 誰が何を削除できるかを明文化
- ZINE参照中assetを勝手に物理削除しない

---

# 28. Analytics / β検証

## 28.1 中核ファネル

```text
Group created
↓
First media posted
↓
Editor opened
↓
Review proposed
↓
ZINE completed
```

最初のZINEと2冊目以降を分ける。

## 28.2 共通プロパティ候補

- pseudonymous_user_id
- group_id
- zine_id
- post_id
- media_type
- post_type
- group_local_date
- timezone
- source_screen
- app_version
- beta_cohort
- event_version

## 28.3 Video event候補

- video_selected
- clip_range_selected
- thumbnail_selected
- video_processing_started
- video_upload_started
- video_upload_completed
- video_upload_failed
- video_replayed
- video_sound_changed

## 28.4 計測しないもの

- Photo / Video内容
- コメント本文
- 不要な個人情報
- 個人写真の人気ランキングに使うデータ
- 個人のセンスを数値化する指標
- 不要な位置情報

## 28.5 必要要件

- 重複排除
- idempotency
- test group exclusion
- retention
- event versioning
- QA
- Dashboard definition
- 観察メモタグ

---

# 29. β版で優先度が高いもの

現時点で価値が高い候補：

- 少人数非公開Group
- Today Theme
- Theme / Other投稿
- Photo Post
- 最大5秒Video Post
- Solo Workspace
- 順番制共同編集
- Photo / Video / 文字 / 落書き / ステッカー配置
- 自作素材再利用
- 作者情報表示
- 作者以外の内容改変禁止
- Final Review
- Primary Theme
- 完成ZINE
- Reader
- Feedの最小ブロック
- Profile
- 管理画面の最小機能
- Analytics
- Audit log
- Backup / Restore
- Acceptance Test

---

# 30. β版で後回しにするもの

- Visual Seed自動抽出
- 引用系譜専用Feed
- 高度な発見アルゴリズム
- 商用利用
- 素材作者への報酬
- 使用回数の公開
- 素材マーケット
- 大規模イベントグループ
- リアルタイム同時編集
- スタイル類似判定
- 複雑な公開範囲
- 参加リクエスト
- Group背景のノイズ・かすれ選択
- アプリ内AIによるテーマ色自動選定
- Reels型動画Feed
- 個人投稿ランキング
- 貢献度ランキング

---

# 31. 実装ハンドオフ方針

## 31.1 実装前

アプリ本体をすぐ作らない。

先に以下を完成させる。

1. 資料監査
2. 最新仕様の確定
3. 外部リサーチ
4. 技術構成選定
5. βスコープ
6. ドキュメント構成
7. 画面仕様
8. 状態遷移
9. データモデル
10. 権限
11. Analytics
12. Acceptance Test
13. Codex向けルール
14. 非エンジニア向けREADME

## 31.2 ドキュメント構成

ファイル構成は先に固定しない。

以下を満たす構成をリサーチ結果から提案する。

- 正本が一意
- 非エンジニアが読める
- Codexが推測しなくてよい
- Requirement ID
- 相対リンク
- 変更容易
- 追跡可能
- 過剰設計を避ける
- セキュリティ・運用・デザインを落とさない

## 31.3 Codex

Codexには以下を明示する。

- 最初に読む文書
- 変更禁止原則
- βスコープ
- 自動実行可
- 承認必須
- lint
- typecheck
- test
- build
- migration
- rollback
- 最大ループ回数
- 停止条件
- 差分報告
- スクリーンショット
- アクセシビリティ
- 仕様変更時の関連文書更新

## 31.4 ループ

無制限ループは禁止。

最大3PASS。

1. 完全性
2. 整合性・安全性
3. 追跡可能性・利用可能性

Critical / Highが残ったら停止する。

---

# 32. 非エンジニアの関与

人間が積極的に判断するもの：

- 画面の印象
- コピー
- 配置
- 余白
- 色
- タイポグラフィ
- 動き
- アイコン
- Today
- Group
- Editor
- Reader
- Feed
- Profile
- βスコープ
- プロダクト原則
- 技術案の最終選択

専門判断が必要な場合：

- AIは調査
- 最大3案
- 推奨案
- 費用
- 安全性
- 将来移行
- 人間が簡単に選べる形式

---

# 33. 現在の未決事項

## 33.1 Brand

- Mewriと7bamの関係
- 7bamの正式な読み
- 名称の意味
- 共通アクセント色
- ブランド人格の最終文言
- ミッション・ビジョン
- 禁止キーワード

## 33.2 Today

- 書体セット数
- 書体選択規則
- カメラCTAの具体サイズ・形
- 投稿後レイアウト
- テーマ説明の有無
- Theme / Other解放条件
- 1日投稿数

## 33.3 Navigation

- Navigation画面の見た目
- 上部アイコン
- ループ遷移アニメーション
- Editor内遷移
- Web履歴との整合
- 横スワイプ誤操作対策

## 33.4 Feed

- Hero / Pair / Shelf / Interlude詳細
- タップ展開
- Readerへ入る操作
- 背景パレット
- 無限スクロール重複回避
- Friendと未知作品の比率
- 引用・リアクションの使用時期
- 配信順固定時間

## 33.5 Editor

- ロック単位
- タイムアウト
- 他人の配置削除
- Undo範囲
- 変更履歴
- 完成提案の権限
- 表紙決定
- Final Review詳細

## 33.6 Completion

- 全員一致か多数決か
- 24時間の開始点
- 取消権限
- 完成と公開の分離
- Primary Theme変更
- Solo完成仕様

## 33.7 Public / Rights

- 公開同意
- 公開後取り下げ
- グループ解散
- アカウント削除
- 素材クレジット
- Inspire解除
- 複数引用
- Group名変更
- 権利侵害時削除

## 33.8 Video

- 端末側処理技術
- 圧縮仕様
- codec
- 最大解像度
- file size
- サムネイル選択UI
- upload中の離脱
- offline retry
- OS自動再生制約
- Reader音声ONのフォールバック

## 33.9 Solo

- 公開
- Theme / Other / Free
- Groupへの移行
- 素材共有
- Primary Theme
- Feed表示

## 33.10 Admin

- Researcherの閲覧範囲
- username表示条件
- 観察メモ権限
- Theme correction
- データ削除
- Audit retention

---

# 34. SUPERSEDED / 避けるべき旧方向

次の方向を再導入しない。

- 個人投稿へのいいね・人気表示
- 写真単体ランキング
- Reels型の動画体験
- 動画ループ
- 複数動画同時自動再生
- 元の長尺動画をサーバー保存
- 大規模イベントをβ版UI基準にする
- リアルタイム同時編集
- 参加リクエスト
- 複雑な公開範囲
- Studio Yukikoの表層模倣
- UIの操作位置を作品ごとに変える
- β版と将来構想の混在
- 未決事項の推測確定
- ファイル構成の事前固定
- 無制限のCodexループ

---

# 35. 次に進める壁打ち順

実装ハンドオフ前の推奨順：

1. **最新仕様監査**
2. **Theme / Other / Freeの最終確定**
3. **Completion Proposal / Final Review / 24時間の最終確定**
4. **Editor権限とロック**
5. **SoloとGroupの差**
6. **Video処理と再生の例外**
7. **Feedブロックの具体化**
8. **Navigation**
9. **Typography**
10. **共通アクセント色**
11. **Admin / Research**
12. **公開・削除・アカウント削除**
13. **技術構成リサーチ**
14. **ドキュメント構成**
15. **Codex実装計画**

---

# 36. 次のチャットで最初にすること

次のアシスタントは、最初に以下を行う。

1. この文書と最新チャットを確認
2. アクセス可能な画像・UI案を確認
3. 最新仕様との差分を確認
4. 未決事項を優先度順に整理
5. 既に決まった事項を再質問せず、最大3問で開始

## 推奨する最初の3問

### Q1｜Completion

共同ZINEの完成承認はどれにするか。

A. 全員一致  
B. 過半数  
C. 過半数＋投稿者全員の拒否権

推奨：小人数βではAまたはCを比較する。

### Q2｜Theme / Other

Otherをいつ解放するか。

A. Themeを1件投稿後  
B. Group内の誰かがTheme投稿後  
C. 時間経過でも解放

推奨：A。個人のTheme参加を維持しやすい。

### Q3｜Editor lock

編集ロックの単位。

A. ZINE全体  
B. ページ単位  
C. オブジェクト単位

推奨：B。β版の共同感と実装負荷のバランスがよい。

---

# 37. Work / Deep Researchへの移行

この壁打ち文書を元に、Workでは以下の順で進める。

```text
PHASE 0
アクセス監査

PHASE 1
時系列・矛盾監査

PHASE 2
Deep Researchと技術比較

PHASE 3
ドキュメント構成提案

PHASE 4
初稿作成

PHASE 5
最大3PASS監査

PHASE 6
実装開始判定
```

ファイル構成はリサーチ前に固定しない。

---

# 38. 変更管理

新しい条件が追加された場合は、次を行う。

1. 新条件を要約
2. Product影響
3. UX影響
4. Screen影響
5. State影響
6. Data影響
7. Permission影響
8. Analytics影響
9. Test影響
10. Operation影響
11. Security / Privacy影響
12. Cost影響
13. Migration影響
14. 影響する正本を特定
15. 人間判断
16. 承認後更新
17. 横断監査

プロダクト原則に衝突する場合：

```text
PRINCIPLE CHANGE REVIEW REQUIRED
```

として停止する。

---

# 39. 現在の進捗目安

```text
プロダクト思想             95%
ターゲット                 90%
β版中心体験                90%
公開・評価原則             85%
Today                      85%
Video                      90%
Reader                     85%
Group                      80%
Solo                       75%
Editor                     75%
Completion / Final Review  70%
Feed                       70%
Navigation                 65%
Profile                    70%
Brand                      70%
Typography                 30%
Admin / Research           55%
Data model                 55%
Permissions                50%
Analytics                  45%
Acceptance tests           35%
Technical architecture     20%
Implementation docs        15%
```

---

# 40. 最終注意

この文書は「今までの壁打ちをそのままコピーしたもの」ではなく、現時点で有効な判断を中心に統合した実務用ハンドオフである。

ただし、以下は引き続き一次資料で確認する。

- 最新チャットの明示的な変更
- 画像上で確定したUI
- 管理画面の詳細
- Completion / 24時間の正確な仕様
- Theme / Other / Freeの最終ルール
- Time Zone
- Theme Correction
- 公開同意
- アカウント削除
- 技術構成

不明点を推測で埋めない。

既に決定済みの内容を再質問せず、TBDだけを壁打ちする。

---

# Appendix B — 7bam_new_work_handoff_complete.md（原文）

# 7bam 新Work引き継ぎ完全版
## 会話経緯・決定事項・未完了作業・チーム分業・AI導入

**Status:** Working handoff  
**Version:** 1.0  
**Updated:** 2026-07-20  
**Purpose:** 新しいWork / ChatGPT / Codexセッションへ、現在地を正確に引き継ぐ  
**Scope:** この会話、プロジェクト内Markdown、Slackで実施した対応の統合

---

# 0. 使い方

新しいWorkでは、最初にこの文書を読み、次の順で進める。

1. 最新の確定事項を確認する
2. 旧案・暫定案・誤って確定扱いされた案を分ける
3. 未完了作業を優先順位順に確認する
4. 一度に一つの成果物へ絞る
5. 既に決まった事項を再質問しない

## 状態ラベル

- **CONFIRMED**：明示的に確定
- **PROVISIONAL**：暫定採用
- **BETA TEST**：β版で検証
- **TBD**：未決
- **FUTURE**：将来構想
- **SUPERSEDED**：後の判断で修正・撤回
- **TECHNICAL FACT**：コード・監査資料で確認済み
- **ACTION DONE**：実施済み
- **ACTION NEEDED**：次に必要

## 情報源の優先順位

1. このチャットの最新判断
2. 最新統合ハンドオフ
3. 過去の決定ログ・要件
4. UI / Brand監査資料
5. 旧案・仮案
6. 現在のコードからの推測
7. 一般論

一般論で7bam固有の思想を上書きしない。

---

# 1. この会話の経緯

## 1.1 UI・Brand壁打ち

主に以下を検討した。

- 7bamらしい画面体験
- 一般SNSとの差
- Studio Yukikoから取り入れる編集思想
- Today / Feed / Navigation
- β版と将来構想の分離

## 1.2 会話長期化による精度低下

ユーザーから、ラリー数が増えるほど回答精度が落ちているように感じると指摘があった。

認識した問題：

- 確定事項と暫定案の混同
- 同じ質問の再提示
- 直近論点への偏り
- 局所仕様への過度な集中

そのためMarkdownへ統合し、新しいWorkへ移行する方針になった。

## 1.3 引き継ぎMarkdown

作成済み：

- `7bam_ui_brand_handoff.md`
- `7bam_wall_workshop_handoff_complete.md`
- `7bam_UI_Product_Wall_Workshop_Handoff_Integrated.md`

## 1.4 チーム分業の相談

ユーザーは、一人で壁打ちと開発準備を進め、協力メンバーへ仕事を振れていないことを課題として提示した。

参考文には友人の役割案として `AI Project Operations Lead` が示されていたが、これは確定事項ではなかった。

## 1.5 最初の誤り

参考案を確定役割として扱い、吉田葵さんへSlack DMで以下を送信した。

- AI Project Operations Leadという役割
- 30日間の運営・AI学習計画
- Slack / 運営ボード管理
- 小規模なCoding作業

**SUPERSEDED**

- 吉田さんの正式役割をAI Project Operations Leadと確定すること
- 最初から運営・AI・実装を広く任せること

## 1.6 分業方針の再分析

現在のボトルネックはアイデア不足ではなく、以下の変換工程。

```text
壁打ち
↓
画面仕様
↓
UI案
↓
Local実装
↓
Test
↓
修正判断
```

分業効果が高い候補：

1. 決定ログ・仕様整理
2. Today投稿後状態のLocal UI
3. Navigation操作Prototype
4. Feed BlockのLow-fidelity Prototype
5. β Test準備・記録

## 1.7 吉田さんの前提

ユーザーから以下が明示された。

- 本業はネイリスト
- エンジニア知識なし
- 基本的なAI知識なし
- ChatGPT / Codexを一から学ぶ必要
- 継続支援AI環境が必要

これにより、最初からUI実装を任せる案を修正した。

## 1.8 現在の導入順

```text
ChatGPTで理解
↓
自分の言葉で説明
↓
画面を観察・記録
↓
決定事項を整理
↓
ChatGPTでCodex指示を作成
↓
Codexで小さなLocal変更
↓
人間が差分・画面・Testを確認
```

## 1.9 吉田さん向けGuide

`aoi_chatgpt_start_guide.md`を作成し、Slack個人DMへ送信済み。

内容：

- ChatGPTへ最初に貼るPrompt
- 7bam理解
- Today初見観察
- 事実とAI推測の分離
- 危険操作
- 引き継ぎメモ
- 最初の1週間Plan

---

# 2. プロダクトの核

## 2.1 中心思想

**CONFIRMED**

> **違う視点を持ち寄って、普通の日を一人では作れない作品に変える。**

7bamは、写真の上手さ・人気・投稿数を競うSNSではない。

> **センスの高さではなく、センスの方向を見る。**

## 2.2 体験循環

```text
日常を観察
↓
写真や短い動画を持ち寄る
↓
ZINEとして編集
↓
他者との視点の違いに気づく
↓
次の日常を少し違う目で見る
```

## 2.3 体験の二層

投稿時：

- 軽い
- 明るい
- 気軽
- 考えすぎない

完成ZINE：

- 深い
- 静か
- 編集的
- 保存・再読したくなる

## 2.4 最重要原則

```text
Posting is light.
ZINE is deep.
Theme is the daily entry point.
ZINE is the accumulated reward.
Start from private groups.
AI assists; people create meaning.
```

---

# 3. Targetとβ版

## 3.1 優先Target

**CONFIRMED**

1. 日常的に会う親しい友人
2. カップル
3. クリエイティブ仲間

## 3.2 β版規模

**CONFIRMED**

- 友人10〜20人程度
- 1 Group：3〜5人
- 招待制
- Private Group
- 大規模Communityは初期基準にしない

## 3.3 β版で確認する仮説

- Themeが投稿負担を減らすか
- 親しい少人数なら未完成写真を出せるか
- 個人評価なしでも継続するか
- 共同ZINE完成が報酬になるか
- 編集が難しすぎないか
- Completed ZINEを再読したいか
- Photoと最大5秒Videoが共存できるか
- UI変化と操作の予測可能性を両立できるか

---

# 4. 名称・Brand

## 4.1 名称

- 公開表示候補：7bam
- 想定読み：セブンバム
- 旧・内部名称：Mewri

**TBD**

- 7bamを正式名称にするか
- Mewriを内部名として残すか
- 読みと意味の説明

## 4.2 技術上の事実

**TECHNICAL FACT**

- Package / Domain type / RequirementsにはMewriが残る
- 既存Preview / UIには7bamが表示される
- 恒久Rename決定は未確認
- Visible UIはBrowser Local State中心
- Shared Feed実データではない
- Profile数値・Joined Group等にはFixtureがある

## 4.3 色

**CONFIRMED**

- 現在の黄色は正式Brand Colorとして未確定
- Today ColorはThemeごとに変化
- Platform共通色とToday色を分ける
- Group ColorはGroup作成時に選択
- ZINE Coverは各号で自由

---

# 5. Today

## 5.1 役割

Todayは、その日のThemeを見て投稿する入口。

人格：

> センスのよい友人

## 5.2 確定事項

**CONFIRMED**

- Themeを中央に大きく表示
- Themeごとに背景色を変える
- β版背景は単色 + 固定Noise
- Camera CTAは塗りつぶし
- 情報量は極端に少なくする
- 下方向へ追加Contentを置かない
- 下矢印不要
- 撮影前はPoster的に見せる

## 5.3 投稿後

**CONFIRMED**

- 自分の投稿写真
- Group進捗
- 写真Thumbnail
- 小さい再撮影Button

**TBD**

- 具体Layout
- 進捗表示方式
- Theme残存量
- 再撮影確認
- Error / Upload / Retry

---

# 6. Navigation

## 6.1 基本順序

**CONFIRMED**

```text
Today
⇄
Group
⇄
ZINE
⇄
Feed
⇄
Profile
⇄
Today
```

## 6.2 操作

**CONFIRMED**

- 横Swipeが基本
- Profileの次はTodayへLoop
- 現在地は小さいDot
- 上部Iconと下端SwipeからNavigationへ入る構想

## 6.3 未決

- 専用Index画面か
- Navigation付きSwipe Pageか
- Editor内Swipe
- Feed縦Scrollとの衝突
- Browser Back / OS Gesture
- Loop Animation

---

# 7. Feed

## 7.1 定義

**CONFIRMED**

> **編集された出版物の棚**

均一なSNS Card一覧ではない。投稿の質だけでなく、配置・密度・背景・動き・順序で高揚感を作る。

## 7.2 Studio Yukikoから取り入れるもの

- Scrollごとの高揚
- 密度と余白の落差
- 異文化の隣接
- 多様な刊行物が同居する感覚
- 並べ方自体の編集

模倣しない：

- 特定作品の見た目
- 常時高密度
- 読めない小文字
- 操作の不安定さ
- 表面的な装飾

## 7.3 Scroll / Motion / Background

**CONFIRMED**

- 基本は自由Scroll
- Hero等一部のみSnap
- 無限Scroll
- Layoutは一日または一定時間固定
- 後日編集順を変える
- 基本はFade + 軽い移動
- 一部のみParallax
- Reduced Motion時はParallax無効
- Blockごとに背景色
- 基本は境界で明確に切替
- 一部Heroのみ滑らかに接続
- β版は運営・開発側が設定

## 7.4 Block候補

- Hero
- Pair
- Shelf
- Interlude
- Friend Feature

## 7.5 並び順

**CONFIRMED / PROVISIONAL**

- 同形式を連続させない
- 強い背景を連続させない
- 高密度の後に余白
- Friend参加ZINEを序盤へ優先
- Friendだけで序盤を埋めない
- 未知作品を一定割合混ぜる
- 人気順中心にしない
- 一定時間は順序固定
- 同一ZINE重複を避ける

## 7.6 情報表示

通常：

- Cover
- ZINE名
- Group名

Tap後：

- Reaction
- Comment
- Inspire
- Reader入口

停止時間による自動展開はβ版では行わない。

## 7.7 未完了

- 各Blockの具体Layout
- Card内展開かBottom Sheetか
- Readerへ入る操作
- Friend / 未知作品の割合
- Pagination
- 重複回避
- 背景Palette
- Layout固定期間
- Empty / Loading / Error

---

# 8. ZINE / Editor / Reader / Video

## 8.1 Editor

**CONFIRMED**

- Real-time同時編集なし
- Page Lock
- 一人ずつ編集
- Final Review
- Primary Theme

人格：

> 自由な共同アトリエ

**TBD**

- Lock単位
- Timeout
- Disconnect復旧
- 他人の配置削除
- Undo
- Version History
- 表紙決定
- 完成提案権限
- 完成後の再編集

## 8.2 Reader

**CONFIRMED**

- 左右TapでPage移動
- Video PageはVideo操作優先
- Back固定
- Completed ZINE専用体験

**TBD**

- Page番号
- Progress
- END画面
- Reaction / Comment位置
- Inspire入口
- Credit
- Reduced Motion
- Web履歴

## 8.3 Video

**CONFIRMED**

- 最大5秒
- 投稿時に使用範囲を確定
- ZINEは同一Clip参照
- Reader自動再生1回
- 初期音声ON
- Loopなし
- 終了後Thumbnail
- Gridは最大表示率の1本だけ再生

**TBD**

- 読込失敗
- 再試行
- Upload中断
- Background復帰
- Thumbnail失敗
- 音声設定保持
- Reduced Motion
- Processing状態

---

# 9. Public / Evaluation / Inspire / Material Rights

## 9.1 Private制作

**CONFIRMED**

- GroupはPrivate
- 未完成ZINEを外部公開しない
- 他人の素材を個人が勝手に公開しない
- Completed ZINEのみ任意公開
- 参加Requestなし

## 9.2 Public構造

**PROVISIONAL**

```text
Private production data
↓
Completion / Approval
Public ZINE snapshot
↓
Public Reader / Feed
```

## 9.3 評価

個人Post：

- Likeなし
- Commentなし
- Rankingなし

Completed ZINE：

- Reaction / Comment候補
- 数値を過度に強調しない

## 9.4 Inspire

**CONFIRMED**

- 明示的Inspire時のみ引用
- 似ているだけでは引用しない
- 引用先はGroup
- `Inspired by @groupname`
- β版は関係保存と表示
- Visual Seed自動抽出は後回し

## 9.5 Sticker / Doodle

- 作者許可時のみ再利用
- Creditは`@username`
- Tap時に作者情報
- 作者以外の内容改変は禁止
- Move / Scale / Rotateは許可候補
- β版は非商用のみ

**TBD**

- Published後の利用停止
- Export時Credit
- 権利侵害対応
- Group名変更
- 複数引用
- Account削除時

---

# 10. UI / Brand言語

## 10.1 中心命題

> **明快な器の中で、異なる感性が衝突する。**

または、

> **明快な道具、予測できない作品。**

## 10.2 Visual Concept

**PROVISIONAL**

> **Editorial Playground / 編集された遊び場**

## 10.3 画面人格

- Today / Group：センスのよい友人
- Feed / Public ZINE：若い独立系雑誌の編集部
- Editor：自由な共同アトリエ
- Reader：静かに作品を渡す閲覧空間
- Settings：装飾を減らした明快な道具

## 10.4 Layout / Shape / Shadow

**CONFIRMED**

- Todayは広い余白
- Feedは密度と余白の落差
- Editorは操作性
- Groupは安心感
- Radiusは10〜16px
- Shadowは基本使わない
- 浮遊UIのみ薄いShadow
- 強いOffset Shadowは演出限定

## 10.5 Typography

**TBD**

- 共通UI Font
- Theme用Font Set数
- 日本語 / 欧文の組み合わせ
- Handwrittenの使用範囲
- Web Font
- License
- Long Japanese title
- Fallback

---

# 11. チーム分業

## 11.1 Founder / Product Ownerが持つもの

- Product purpose
- β Scope
- Priority
- Brandの核心
- Feedの高揚感
- Studio Yukikoの影響範囲
- Public / Evaluation / Inspireの文化設計
- 重要UIの最終選択
- 高Risk変更の承認

## 11.2 分業しやすい仕事

役職を先に固定せず、具体Taskで適性を確認する。

1. 決定 / 暫定 / TBD / Futureの整理
2. 画面仕様化
3. Today初見観察
4. Test手順
5. Screenshot比較
6. Copy確認
7. Low-fidelity Prototype
8. Codex用Prompt
9. Local Mockの小変更
10. Test結果・差分・Handoff記録

## 11.3 最初から任せないもの

- Authentication
- Database
- Storage
- Migration
- Production Deploy
- Permission
- Secret / API Key
- Payment
- Production data削除
- Public snapshot
- 広すぎるProject Management
- 新規事業・資金調達の同時進行

## 11.4 役職名

**TBD**

候補：

- Product Operations Coordinator
- AI Prototype Assistant
- Product Research Coordinator
- Product Operations & Prototype Lead

`AI Project Operations Lead`は確定役職ではない。

---

# 12. 吉田葵さんの導入

## 12.1 前提

**CONFIRMED**

- ネイリスト
- AI初心者
- Programming初心者
- 最初からCodex実装を任せない
- 一手ずつ説明する支援が必要

## 12.2 活かせる強み

- 見た目の小さな差を比較
- 相手の違和感を拾う
- 要望を具体化
- 完成イメージとの差を見る
- 接客視点で初見体験を評価

## 12.3 導入段階

### Phase 1：ChatGPTと7bam理解

- 7bamを自分の言葉で説明
- 分からない用語
- Today初見観察
- 事実と推測の分離
- Handoff memo

### Phase 2：非技術作業

- 決定事項整理
- 画面観察
- Copy確認
- Test手順
- Screenshot整理
- 問題報告

### Phase 3：Codex指示作成

- ChatGPTでTask分解
- 変更範囲
- 禁止範囲
- 完了条件
- 不明点を質問へ分離

### Phase 4：小さなLocal変更

- 文言
- 余白
- Dummy data
- 静的UI state
- Screenshot
- Test
- Handoff

## 12.4 評価基準

```text
分からないときに止まれたか
目的を自分の言葉で説明できたか
AIをそのまま信じなかったか
変更範囲を守ったか
証拠付きで報告できたか
再開可能なメモを残したか
```

---

# 13. 継続支援AI環境

## 13.1 推奨構成

```text
Slack / Shared Docs
= 正式記録

ChatGPT Project
= 初心者向けコーチ・整理・指示作成

Codex
= 限定Code作業

GitHub専用Branch
= 戻せる作業場所

Founder / Reviewer
= 最終確認
```

## 13.2 ChatGPT Project

Project名候補：

> 7bam｜葵 作業サポート

推奨File：

```text
00_START_HERE.md
01_PRODUCT_CONTEXT.md
02_CURRENT_TASK.md
03_SAFETY_RULES.md
04_GLOSSARY.md
05_HANDOFF_TEMPLATE.md
06_DECISIONS.md
07_COMPLETED_TASKS.md
```

推奨Chat：

```text
00｜何でも質問
01｜今週の仕事
02｜Codexへの指示
03｜作業結果の確認
04｜引き継ぎ
```

## 13.3 Codex

Repositoryに短い`AGENTS.md`を置く。

必要内容：

- 初心者が操作
- 変更前にPlanを説明
- 一度に一Task
- Production / Auth / DB / Storage / Migration / Secretを変更しない
- Mock data優先
- Test実行
- Changed files / Test / Remaining questions報告
- 曖昧なら停止

## 13.4 Automation

最初は完全自動Agentを作らない。

自動化候補：

- 作業開始Reminder
- 作業終了時Handoff Reminder
- 週次の完了 / 継続 / 判断待ち整理

3〜5回人間とChatGPTで反復し、安定した作業だけAgent化する。

---

# 14. Slackで実施済みのこと

## 14.1 最初のDM

**ACTION DONE / SUPERSEDED**

吉田さんへAI Project Operations Leadとして30日Taskを送信した。

問題：

- 参考案を確定役割として扱いすぎた
- AI / Technical前提を十分反映していなかった
- 作業範囲が広すぎた

## 14.2 ChatGPTスタートガイド

**ACTION DONE**

吉田さんのDMへ `aoi_chatgpt_start_guide.md` を送信済み。

## 14.3 必要な補足

**ACTION NEEDED**

吉田さんへ伝えること：

- 前の役職名は確定ではない
- 最初は広い成果を求めない
- Code作業はまだ行わない
- ChatGPTと7bam理解から開始
- 分からないことの報告自体がTask
- 適性を見て役割を一緒に決める

---

# 15. 未完了作業

## 15.1 Product / UX

### High

- Video最終監査
- Feed Block詳細
- Reader最終監査
- Editor Lock / Version / Undo
- Completion / Final Review
- Public approval
- Permission Matrix
- Data Model
- Acceptance Test

### Medium

- Today投稿後Layout
- Navigation Prototype
- Profile最小Scope
- Friend / Subscriptionのβ Scope
- Solo Workspace
- Reaction / Comment
- Inspire Flow
- Sticker権限

## 15.2 UI / Brand

- Common Accent Color
- UI Font
- Theme Font Set
- Feed背景Palette
- Navigation画面人格
- Loop Motion
- Card Tap展開
- Error / Empty / Loading
- Accessibility
- Design Token
- Logo / Wordmark
- Mewri / 7bam名称

## 15.3 Technical

- Repository state再確認
- Local UIとShared API接続計画
- Auth
- Group invitation
- Media upload
- Video processing
- Public snapshot
- DB schema
- Migration
- RLS / Permission
- Logging
- Analytics
- Monitoring
- Rollback
- Test strategy

## 15.4 Documentation

- 正本を一つ決める
- Requirement ID
- Decision Log
- Relative link
- TBD管理
- Codex Instructions
- Safety Rules
- Handoff Template
- Acceptance criteria
- Traceability

## 15.5 Team

- 第3メンバーの得意分野
- 稼働時間
- Reviewer
- 吉田さんのChatGPT環境
- Codex利用時期
- GitHub Access
- Branch rule
- Weekly goal
- Task board
- DMだけで決定しない運用

---

# 16. 新しいWorkでの推奨着手順

## Work 1：正本と差分

成果物：

- Current decisions
- TBD
- Superseded
- Missing evidence
- Archive候補

完了条件：

- 重複正本を増やさない
- 最新正本候補を一つ決める

## Work 2：β版Scope最終表

```text
Must
Should
Could
Not in Beta
```

再確認：

- Friend
- Subscription
- Public Feed
- Reaction / Comment
- Inspire
- Sticker reuse
- Full Editor

## Work 3：Critical Flow仕様

```text
Invite
↓
Join Group
↓
See Today Theme
↓
Post Photo / Video
↓
See Group Progress
↓
Edit ZINE
↓
Final Review
↓
Read Completed ZINE
```

各Stepで定義：

- User action
- Screen
- Data
- Permission
- Loading
- Error
- Empty
- Completion criteria

## Work 4：Prototype

1. Today投稿前 / 投稿後
2. Navigation Gesture
3. Feed 5 Block
4. Reader
5. Editor Lock

## Work 5：吉田さんPhase 1確認

成果物：

1. 7bam理解メモ
2. Today初見観察
3. 分からないこと最大5件
4. Handoff memo

---

# 17. 新しいWork開始時の最初の3問

1. 最初の成果物は `β版Scope最終表` と `Critical Flow仕様` のどちらか
2. RepositoryへアクセスしTechnical truthを再監査するか
3. 吉田さんへ前の役職DMを訂正する追加Messageを送るか

---

# 18. 新しいAIへの開始指示

```text
この文書を7bamの現在地として扱ってください。

ルール：
1. 最新の明示判断を優先
2. CONFIRMED / PROVISIONAL / TBD / SUPERSEDEDを混同しない
3. 決定済み事項を再質問しない
4. 一回の質問は最大3問
5. β版と将来構想を分ける
6. 技術事項は証拠を確認する
7. 現在UIを正式仕様とみなさない
8. AI Project Operations Leadは吉田葵さんの確定役割ではない
9. 吉田さんはAI・Programming初心者として支援する
10. 正本を無計画に増やさない

最初に、
- 現在の決定
- 未決事項
- Superseded
- 次に作るべき一つの成果物
を整理してください。
```

---

# 19. 現在地

```text
Product思想                 高い確度
Target                      高い確度
Today基本UX                 高い確度
Feed思想                    高い確度
Feed具体Layout              未完了
Navigation思想              中程度
Navigation具体挙動          未完了
Editor基本方式              中程度
Reader基本方式              中程度
Video基本挙動               高い確度
Public / Permission         未完了
Data Model                  未完了
Acceptance Test             未完了
Typography                  未完了
Design System               未完了
Team分業                    方針修正済み
吉田さんAI導入              Phase 1開始準備済み
Codex実装                   まだ早い
```

---

# 20. 最重要注意

1. アイデアを増やすより、決定を検証可能な形へ変換する
2. 吉田さんへ最初から広い役割を与えない
3. 管理作業を増やしすぎない
4. Local fixtureをShared featureと誤認しない
5. Public / Auth / DB / Storage前にPermissionとData Modelを確定する
6. Studio Yukikoを表層模倣しない
7. Feedの高揚感と操作安定を分けて設計する
8. Founderの美的判断をAIへ丸投げしない
9. Codex出力は差分・Test・Screenshotで確認する
10. 分からない状態で止まることを正しい行動として扱う

---

# Appendix C — 7bam_ui_brand_handoff.md（原文）

# 7bam UI / Brand Wall-Workshop Handoff

> 新しいチャットでは、このMarkdownを最初に読み込ませたうえで、可能であれば以下も再添付する。  
> 1. `UI_BRAND_CONTEXT.md`  
> 2. Today画面の仮案画像  
>
> この文書は、これまでの壁打ちで確定・暫定確定した内容を引き継ぐためのもの。  
> 既に決まった事項を再質問せず、次の未決領域から壁打ちを再開すること。

---

## 1. 次のアシスタントへの進行指示

### 回答スタイル

長い説明が続くと作業が停滞するため、原則として以下の順で回答する。

1. **今回決まったこと**
2. **注意点・矛盾がある場合だけ短く指摘**
3. **次の質問を4〜6問**

説明は平易・視認的・短めにする。  
重要な設計判断に影響する場合のみ、長めに説明する。

### 壁打ち姿勢

- 既存案を肯定するだけでなく、矛盾・実装負荷・文化形成上の副作用を合理的に指摘する
- ブランド思想と機能仕様が衝突した場合は、衝突を明示する
- β版と将来構想を混同しない
- 未確定事項を確定扱いしない
- Studio Yukikoの表層模倣ではなく、編集思想・テンポ・多様性の翻訳として扱う
- 既に決まった事項を別表現で繰り返し質問しない

---

# 2. プロダクトの核

## プロダクト名

現時点の呼称は **7bam**。  
旧・別案として **Mewri** が存在するが、名称関係は未確定。

7bamの読みは「セブンバム」を想定しているが、まだ検証されていない。

## 中心思想

> **違う視点を持ち寄って、普通の日を一人では作れない作品に変える。**

7bamは、写真の上手さやセンスの大小を競うサービスではない。

比較したいのは次のようなもの。

- 同じテーマに対して、誰が何に注目したか
- 同じ日を、どの距離・角度・感情から見たか
- 自分と他人の視点がどこで似ていて、どこで違うか
- 写真単体ではなく、複数人の写真を並べたときに何が生まれるか

### 比較原則

> **センスの高さではなく、センスの方向を見る。**

## 体験の二段階

### 投稿時

- 軽い
- 明るい
- 気軽
- 考えすぎなくてよい
- 日常を観察する入口

### 完成ZINE

- 深い
- 静か
- 編集的
- 作品として読める
- 他者の視点を通じて自分の感性を知る

### 体験循環

```text
日常を観察する
↓
写真を持ち寄る
↓
ZINEとして編集される
↓
他人との視点の違いに気づく
↓
次の日常を少し違う目で見る
```

---

# 3. 主なターゲット

優先順位は以下。

1. 日常的に会う親しい友人
2. カップル
3. クリエイティブ仲間

β版では、友人10〜20人程度に限定共有する。

### 初期のグループ規模

- 1グループ：3〜5人程度
- 少人数の親しい関係を前提
- 初期は必ず少人数Circleから開始

### 将来的な拡張

- アーティスト
- ライブ
- イベント
- ファンコミュニティ
- 大規模な参加型ZINE

ただし、大規模グループは初期UIの基準にしない。

---

# 4. 関係性の設計

7bam内の関係は、次の3種類に分ける。

## Friend

個人と個人の相互関係。  
Snapchatのように、グループ外でも親しい友人とつながるための機能。

Friendに見せられる候補：

- 本人が公開した写真
- 本人が参加した公開ZINE
- 本人が参加している公開グループ
- 本人が作った落書き・ステッカー
- 本人が明示的に公開した活動

## Group Member

一緒にZINEを作る関係。

- 投稿
- 共同編集
- 完成判断
- 公開判断

## Subscription

個人が公開グループやアーティストとつながる一方向の関係。

- 新しい公開ZINEの通知
- 完成作品の閲覧
- 将来の公開イベント案内

### 原則

```text
Friend = 親しい人との関係
Group = 一緒に作る関係
Subscription = 公開作品を追う関係
```

「Follow」という一語に全部をまとめない。

---

# 5. 公開・プライバシー

## β版の方針

- グループの存在はすべて非公開
- グループ外には未完成ZINEを公開しない
- 他メンバーの投稿を個人が勝手に公開できない
- 完成したZINEだけ任意公開できる
- 個人は本人所有の素材だけをFriendへ公開できる
- 参加リクエスト機能は作らない
- 参加は直接招待・招待リンクなどで行う

## 参加リクエストを作らない理由

- 参加拒否が心理的に重い
- 誰が拒否したかが人間関係トラブルにつながる
- 承認フローが複雑になる
- 初期は既存の関係を7bamへ持ち込む設計にする

## グループ作成時の公開方針

将来的には以下を選べる構想。

- 常に非公開
- 完成ZINEを原則公開
- ZINE完成ごとに公開・非公開を判断

ただし、公開グループでも完成前の確認は必要。

## セキュリティ方針

公開範囲を細かくしすぎると、アクセス制御が複雑化する。  
β版では中間状態を増やさない。

推奨構造：

```text
非公開制作データ
↓ 公開時に承認・変換
公開用ZINEスナップショット
↓
一般閲覧
```

公開画面が非公開グループの途中データを直接参照しない構造にする。

---

# 6. 評価・リアクション

## 個人投稿

第三者評価を表示しない。

- いいね数なし
- コメント数なし
- 人気順なし
- 個人写真ランキングなし

## 完成ZINE

第三者評価を表示可能。

- ZINE全体へのリアクション
- ZINE全体へのコメント
- リアクション数・コメント数を閲覧者にも表示
- 個別写真には評価を付けない

### 理由

承認欲求の対象を個人写真ではなく、共同制作の成果へ移す。

```text
自分の写真が評価された
ではなく
みんなで作ったZINEが届いた
```

### 競争抑制ルール

- Feed一覧上で数値を過度に強調しない
- 人気順を中心にしない
- ランキングを作らない
- 個人プロフィールの主要実績にしない
- グループメンバーごとの貢献度に変換しない

### コメント

- 自由入力
- 入力補助プロンプトは置かない
- β版感・堅苦しさを避ける

---

# 7. Inspire / 引用

## 基本思想

あるZINEを見て、明示的にInspire機能を使って新しいZINEを作った場合だけ、引用関係を記録する。

似ているだけでは引用関係にしない。

```text
似た表現を独立して作った
→ 引用なし

元ZINEを見てInspireから制作した
→ 引用あり
```

## 表示単位

スタイル引用元は個人ではなく、グループ。

```text
Inspired by @groupname
Original ZINE: “TITLE”
```

### 理由

完成ZINEの表現は共同制作物であり、グループを小さな出版レーベル・制作集団として扱うため。

## 所有権の考え方

法律上のスタイル所有権ではなく、7bam上の文化的な発信元クレジット。

> 明示的にInspireした場合に限り、元グループを表現の起点として記録し、評価を返す。

候補名称：

- Visual Origin
- 表現の起点
- 発信元クレジット

## 引用数

将来的に発見アルゴリズムへ反映してよい。

理由：

- スタイルが流行した際、オリジナルへ評価を戻したい
- 後発作品だけが注目される構造を避けたい
- 表現の系譜を文化として見せたい

### β版

- Inspire関係の保存
- `Inspired by @groupname`表示
- 専用系譜セクションなし
- Visual Seed自動抽出なし

### 将来

- 通常Feedにも引用伝播を反映
- Origins / Visual Lineageセクション
- 派生マップ
- 異なるグループへの広がりを評価
- 単純な引用数だけにしない

## Visual Seed

理想は「自動抽出＋作者承認」だが、API費用・実装負荷のためβ版では不要。

---

# 8. 落書き・ステッカー

## 再利用

作者が許可した場合のみ、他ユーザーも使用可能。

## クレジット

- スタイル引用：`@groupname`
- ステッカー・落書き作者：`@username`

## 閲覧中の作者表示

作者名を常時表示しない。

ステッカーや落書きをタップすると、下から情報ウィンドウを開く。  
Instagram投稿内のメンションに近い形式。

表示例：

```text
Sticker
“Broken Star”
Created by @username
商用・アーティストイベント利用：不可
```

## 改変

作者以外の内容改変は不可。

許可する候補：

- 移動
- 拡大・縮小
- 回転

許可しない：

- 色変更
- 線の変更
- 一部削除
- テキスト変更
- 切り抜き
- 元データの再配布

詳細範囲は未確定。

## 使用回数

- 過度に表示しない
- 作者プロフィールにはβ版では載せない
- 「素材が使われた」通知は候補
- 内部集計はしてよい

## 利用条件

### β版

すべて非商用のみ。

### 初期公開版

作者が以下を選択。

- 非商用のみ
- 商用・アーティストイベント利用可

### 規模拡大後

報酬・クレジット・利用履歴を伴う仕組みを検討。

## 利用停止

- 作者は新規利用を停止できる
- 検索から消える
- 既に完成・公開されたZINEでは原則継続
- 権利侵害・規約違反の場合は既存作品からも削除可能

---

# 9. 共同編集

## 少人数Circle

全員共同編集を強く意識。

- 全員が同じZINEを編集できる
- 写真、文字、落書き、ステッカーを配置
- 同じページを複数人が編集できる体験は残す

## β版

リアルタイム同時編集は行わない。

### 順番制編集

```text
ページを開く
↓
編集する
↓
一人が編集権を取得
↓
他メンバーは閲覧
↓
保存して解放
↓
次の人が編集
```

### 必要な要素

- 誰が編集中か
- 保存中 / 保存済み
- 編集終了
- タイムアウト
- 通信切断時の復旧
- 変更履歴
- 元に戻す
- 完成版ロック

### 原素材

- 元写真の完全削除は投稿者のみ
- ページから外す操作は他メンバーも可能候補
- トリミングや補正はZINE上の表示設定として保存

詳細な権限ルールは未確定。

## 将来の大規模Event

- 多数が素材投稿
- 7bamが初稿生成
- 主催者・編集者が調整
- 全員が同じ編集権限を持つ必要はない

---

# 10. UI全体の世界観

## 中心命題

> **明快な器の中で、異なる感性が衝突する。**

または、

> **明快な道具、予測できない作品。**

## 暫定ビジュアルコンセプト

**Editorial Playground / 編集された遊び場**

### Editorial

- 写真の順序に意味がある
- ページ間にリズムがある
- Feed全体も編集物として扱う
- 出典やグループ文化を記録する

### Playground

- 完璧でなくてよい
- 落書きやステッカーを使える
- 複数人の痕跡が残る
- 正しいセンスを決めない

---

# 11. Studio Yukikoから取り入れるもの

Studio Yukikoを完成ZINEの固定スタイルとして模倣しない。

取り入れたいのは、

- スクロールするたびに高揚するテンポ
- 異なる世界観を一つのプラットフォームに配置する編集力
- 密度と余白の落差
- 予想外の隣接
- 多様な刊行物が並ぶ感覚
- 投稿内容だけでなく、並べ方自体で差を作ること

### 避ける

- 常に高密度
- 小さすぎる文字
- 操作ボタンを作品に溶かす
- ナビゲーション位置を変える
- 特定作品の直接模倣
- 見にくさをカルチャー感と混同する

### 原則

> **見た目は予測できないが、操作は予測できる。**

---

# 12. 画面ごとの人格

## Today / Group

**センスのよい友人**

- 押し付けない
- 普通のものを面白がる
- 未完成を許す
- 短く誘う

## Feed / 公開ZINE

**若い独立系雑誌の編集部**

- 意外な作品を選ぶ
- 人気だけで並べない
- 異なる文化を隣接させる
- 起点や引用を記録する

## Editor

**自由な共同アトリエ**

- 触ることで変化する
- 失敗しても戻せる
- メンバーの痕跡を残す
- 完成形を一つに限定しない

---

# 13. 色設計

## 黄色

現在のToday画面で使われていた黄色は暫定。  
ブランド資産として確定していない。

## 色の役割

```text
共通アクセント色
→ 操作を示す

Todayカラー
→ 今日のテーマを示す

グループカラー
→ グループのアイデンティティ

ZINE表紙
→ その号固有の世界観
```

## 共通アクセント色

保留。

現在の候補：

- 黒
- 深い赤・赤紫
- 青系

青なら候補：

- コバルト
- 紫を含む青
- インクのような濃い青
- ウルトラマリン

β版後に変更する可能性あり。  
実装では色をデザイントークン化しておく。

例：

```text
accent
on-accent
accent-hover
accent-muted
focus-ring
```

## Todayカラー

- テーマごとに変える
- β版は単色＋固定ノイズ
- 事前に用意した12〜20色から、開発者側がテーマに合わせて選ぶ
- ChatGPTなどを補助に使ってよい
- アプリ内AI自動選定は不要

## Groupカラー

- グループ作成時にメンバーが設定
- Todayカラーには影響されない
- β版では単一色
- ノイズ、かすれ、強度調整は入れない
- 将来カスタム色を追加する可能性

## ZINE表紙

自由構成。

- 写真
- 動画
- 落書き
- タイポグラフィ
- ステッカー
- 色面

グループカラーは初期案として使ってよいが、強制しない。  
作成時に決めた表紙は完成・公開後に固定する方向。

---

# 14. Today画面

## 仮案の特徴

- テーマをポスターのように中央へ大きく表示
- 背景色とノイズ
- 大きなカメラCTA
- 情報量を極端に絞る

## 確定方針

- テーマは中央に大きく表示
- テーマタイトルは数種類の書体セットから変更可能
- 違和感が強い場合は固定太字サンセリフへ戻す
- β版背景は単色＋固定ノイズ
- カメラボタンは塗りつぶし
- Todayの情報量はβ版では極端に少なくする
- 下方向に追加コンテンツを置かない
- 下矢印は不要
- 投稿後は自分の写真とグループ進捗を表示
- 投稿後のCTAは写真サムネイル＋小さな再撮影ボタン

---

# 15. ナビゲーション / 画面遷移

## 基本順序

```text
Today
⇄
Group
⇄
ZINE
⇄
Feed
⇄
Profile
```

## 操作

- 横スワイプが基本
- Profileの次はTodayへループ
- 現在地表示は小さいドット
- ナビゲーション画面も画面群の一つとして組み込む
- ナビゲーション画面は、上部アイコンと下端スワイプの両方から開く構想

## 注意

Editorではスワイプが素材移動と衝突するため、通常画面と別扱いが必要。

候補：

- 画面端スワイプのみ遷移
- Editor内では遷移スワイプを無効
- 明示的な退出操作を置く

未確定。

---

# 16. Feed

## Feedの目的

一般的なSNSの均一カード一覧ではなく、編集された刊行物の棚。

> **表示する作品だけでなく、作品の並べ方そのものを編集する。**

## スクロール

- 基本は自由スクロール
- Heroなど一部だけ軽くスナップ
- 無限スクロール
- レイアウトは一日または一定時間固定
- 次の日に編集を変える

## 刺激の強さ

静かな部分と強い部分を半々。

概念比率：

```text
50% 安定して読める
30% レイアウト変化
20% 強い驚き
```

## モーション

- 基本はフェード＋軽い移動
- HeroやInterludeなど一部だけパララックス
- 端末の「視差効果を減らす」が有効な場合、パララックスのみ無効化
- 通常の移動は残す

## 背景

- ブロック単位で背景色を変える
- 基本は境界で明確に切り替える
- 一部Heroのみ滑らかにつなぐ
- β版では運営・開発側がブロックごとに設定

## Feedブロック候補

1. Hero
2. Pair
3. Shelf
4. Interlude
5. Friend Feature

## レイアウトルール

- 同じ形式を連続させない
- 強い背景を連続させない
- 密度の高い領域の後に余白を置く
- フレンドのZINEを序盤に優先表示
- フレンド作品だけで序盤を埋めない
- 未知の作品も一定割合混ぜる
- 人気だけで決めない
- 一日・一定時間は順序を固定

## 発見優先順位の暫定案

1. Friendが参加した新しいZINE
2. 購読中グループのZINE
3. 新しく公開されたZINE
4. 編集的に選ばれた未知のZINE
5. リアクション・引用等を参考にした作品

## 情報量

Feedの通常状態では、

- 表紙
- ZINE名
- グループ名

を中心に見せる。

リアクション・コメント・Inspire等は、β版ではZINEカードをタップするとカード上に展開する。  
停止時間による自動表示は実装しない。

## ZINEタップ

Readerへ即遷移せず、Feed内で情報を展開する。

その後、別操作でReaderへ入る。

詳細挙動は未確定。

---

# 17. レイアウト・形状・影・写真

## 余白

画面ごとに強弱を付ける。

- Today：広い
- Feed：密度と余白を交互に
- Editor：作業しやすく
- Group：安心感のある余白
- Settings：静かで明快

## 写真

- Today：大きく見せる
- ZINE：写真同士の余白や配置も作品として扱う
- Feed：大きな写真と小さな集合を混在

## 角丸

中程度：10〜16px。

## 影

基本は影をほぼ使わない。

階層は、

- 枠線
- 色面
- 重なり
- 余白
- タイポグラフィ

で作る。

薄い影を限定的に使う対象：

- カメラボタン
- ボトムシート
- 編集ツール
- ドラッグ中素材

演出的な硬いオフセット影は、Feedの強いブロックやステッカー的要素に少量だけ使用可能。

---

# 18. Profile

プロフィールは人気を見せる場所ではなく、その人が何を見てきたかを見せる個人アーカイブ。

表示候補：

- 本人が公開した写真
- 参加した公開ZINE
- 参加している公開グループ
- 作成した落書き・ステッカー
- 編集したページ
- 最近参加したテーマ

個人の感性や趣味が読み取れる構成を目指す。

例：

- グラフィティ
- 女子高生
- 大学生
- アウトドア
- サブカル
- 音楽
- ファッション

フォロワー数・人気数値を中心にしない。

---

# 19. β版で実装する価値が高いもの

- 少人数非公開グループ
- Todayテーマ
- 写真投稿
- 順番制共同編集
- 写真・文字・落書き・ステッカー
- 自作素材再利用
- 素材タップで作者情報表示
- 作者以外の内容改変不可
- 完成ZINEの任意公開
- ZINE全体へのリアクション・コメント
- 個人投稿への評価なし
- 手動Inspire
- `Inspired by @groupname`
- 引用関係のデータ保存
- Friend関係
- 公開プロフィール
- Feedの基本ブロック
- スワイプ中心ナビゲーション

---

# 20. β版では後回し

- Visual Seed自動抽出
- 引用系譜専用Feed
- 高度な発見アルゴリズム
- 商用利用
- 素材作者への報酬
- 使用回数の公開
- 素材マーケット
- 大規模イベントグループ
- リアルタイム同時編集
- スタイル類似判定
- 複雑な公開範囲
- 参加リクエスト
- グループ背景のノイズ・かすれ選択
- AIによるテーマ色のアプリ内自動選定

---

# 21. 現在の保留事項

## ブランド

- Mewriと7bamの名称関係
- 7bamの正式な読み・意味
- 共通アクセント色
- ブランド人格の最終文言
- ブランドキーワード・禁止キーワード
- 正式なミッション・ビジョン

## Today

- 書体セットの具体数
- 書体の選択規則
- カメラボタンの具体的な形状・サイズ
- 投稿後の写真・進捗表示レイアウト
- テーマ説明の有無と文字量

## Navigation

- ナビゲーション画面の見た目
- 上部アイコンの形
- スワイプループ時のアニメーション
- Editorでの遷移方法
- Web URL / 履歴 / 戻る操作との整合

## Feed

- タップ展開後の具体UI
- Readerへ入る操作
- Hero / Pair / Shelf等の詳細仕様
- ブロック背景色のパレット
- 無限スクロール時の重複回避
- Friend優先と未知作品の比率
- 引用・リアクションをアルゴリズムへ入れる時期
- Studio Yukiko的テンポをどこまで強くするか

## Editor

- 編集権取得単位
- 編集権タイムアウト
- 他人の編集削除
- 完成判断
- 表紙決定
- バージョン履歴
- 編集ロック

## 公開・権利

- 公開同意方式
- 公開後の取り下げ
- グループ解散時
- アカウント削除時
- 静的書き出し時の素材クレジット
- Inspire解除条件
- 複数引用
- グループ名変更時のクレジット

---

# 22. 次に再開する壁打ちテーマ

次は **タイポグラフィとFeedブロックの具体化** から始める。

推奨順：

1. プラットフォーム共通フォントの人格
2. Today用テーマ書体セット
3. 日本語と欧文の組み合わせ
4. FeedのHero / Pair / Shelf / Interludeのレイアウト規則
5. Feedカードのタップ展開
6. ナビゲーション画面の世界観
7. 共通アクセント色の比較
8. コンポーネント規則
9. モーション規則
10. Codex向け実装仕様

---

# 23. 次のチャットで最初に聞くべき質問候補

次のアシスタントは、長い説明をせず、以下から4〜6問程度を選んで壁打ちを再開する。

## Typography

1. プラットフォーム共通書体は、無機質・文化的・親しみのどれを強くするか
2. Todayのテーマ書体セットは何種類にするか
3. 日本語と英字で異なる書体人格を持たせるか
4. 手書き文字をUIに使うか、ZINE内だけに限定するか

## Feed

5. Heroブロックは1画面占有か、次のブロックを少し見せるか
6. Pairは同じテーマ・対照的なテーマ・Friend＋未知作品のどれを主にするか
7. Shelfは表紙だけか、タイトルも常時表示するか
8. Interludeは運営コピー、テーマ、引用、日付のどれを載せるか
9. タップ展開はカード内拡張か、下からボトムシートか

## Navigation

10. Navigation画面は索引、ポスター、ZINE棚のどれに近づけるか
11. ループ遷移時に現在地ドットをどう見せるか
12. Feed内縦スクロールと横スワイプの誤操作をどう防ぐか

---

# 24. 最重要の判断基準

今後のすべてのUI判断は、次の基準で確認する。

```text
1. センスの大小を競わせていないか
2. 普通の写真でも作品になれるか
3. 親しい人の未完成を許せるか
4. 個人より共同作品へ評価が向いているか
5. 多様な世界観を均一化していないか
6. 見た目は変化しても操作は予測できるか
7. Studio Yukikoの外見ではなく編集思想を取り入れているか
8. β版に不要な複雑さを持ち込んでいないか
9. 公開性が制作時の心理的安全性を壊していないか
10. 次の日常を違う目で見る体験につながっているか
```

---

# 25. 現在の進捗感

```text
ブランド思想        90%
ターゲット          85%
プロダクト構造      80%
公開・評価・引用    70%
Today UX            75%
Navigation          65%
Feed UX             65%
ビジュアル言語      55%
タイポグラフィ      20%
コンポーネント      20%
実装仕様            10%
```

次のチャットでは、既に固まった思想や機能を再整理するのではなく、**タイポグラフィ・Feedの具体レイアウト・Navigation画面**へ進むこと。
