# Design Principles Research

**Status:** DECISION INPUT / NOT SOURCE OF TRUTH  
**Version:** 0.1.1
**Last updated:** 2026-10-20
**Owner:** Product Owner / Visual Design  
**Canonical responsibility:** なし。外部のDesign原則を集め、7bamへの当てはめと実測結果を記録する。採否の正本は[Design system](design-system.md)。  
**Related documents:** [Design system](design-system.md)、[Accessibility](../04-verification/acceptance-accessibility-traceability.md)、[Project state](../project/PROJECT_STATE.md)  
**Source references:** 下の「出典」  
**Decision references:** —（Product Ownerの採否待ち）
**Requirement IDs:** DSN-001〜DSN-008に対する補助資料

Product Owner依頼（2026-10-20、Telegram 232）：「Exaを使ってモダンなUIデザイン原則、UX原則、UI、UXに限らない全般的なデザイン理論を洗い出して、7bamに取り込んでいってほしい」。

この文書は調査結果と当てはめ案である。見た目に関わる値（色、文字、余白、動き）はDSN-008と`AGENTS.md`の「人間の美的判断をCodexだけで確定しない」に従い、Product Ownerが比較画像で選んでから`design-system.md`へ反映する。

## 状態の見方

| 表記 | 意味 |
|---|---|
| 適用済み | 実装・公開済み。commitを併記。 |
| 合格 | 実測で問題なし。 |
| PO判断待ち | 見た目が変わるため、比較画像で採否を聞いている。 |
| 次の候補 | まだ手を付けていない改善。 |
| 対象外 | 7bamのProduct原則と合わないため採らない。 |

## 1. 一般的なDesign理論

### Dieter Ramsの10原則（良いDesignとは）

革新的、役に立つ、美しい、分かりやすい、控えめ、誠実、長持ち、細部まで徹底、環境に優しい、できるだけDesignしない（Less, but better）。

7bamへの当てはめ：

- 「控えめ」「できるだけDesignしない」はDSN-005（写真を装飾UIより優先）と同じ方向。写真の上に枠・影・グラデーションを足さない。
- 「誠実」は数で競わせない原則と一致する。リアクション数、投稿数、人気を数えて見せない（既存方針・合格）。

### Don Normanの6原則（The Design of Everyday Things）

可視性、フィードバック、アフォーダンス、シグニファイア、マッピング、制約、概念モデル。

- フィードバック：押した操作は400ms以内に何かが変わる（下の「Doherty閾値」）。
- 制約：できない操作はボタンを無効にし、理由を文で添える（ZINEの「写真を追加」の上限表示など、既存・合格）。
- 概念モデル：「フィード＝全部のグループの写真」「グループ＝その仲間の場所」「ZINE＝選んで作るもの」を画面の役割で分ける（2026-10-19の画面整理で適用済み）。

### Normanの感情Designの3層とKanoモデル

- 本能（見た目の第一印象）、行動（使いやすさ）、内省（自分らしさ・価値観）。3つそろわないと「喜び」は続かない（NN/g「Three Pillars of User Delight」）。
- Kano：当たり前品質（なければ不満）、性能品質（多いほど満足）、魅力品質（なくても不満はないが、あると喜ぶ）。
- 7bamでは、当たり前品質（投稿が確実に届く、迷わない）を先に固め、魅力品質（落書き、ZINEの仕上がり）はその上に置く。

### Calm Technology（Amber Case）

注意を奪う量を最小に、安心を生む、周辺視野を使う、言葉でなくても伝えられる、失敗しても使える、必要最小限の技術、社会の規範を尊重する。

- 通知は「テーマが変わった」「誰かが投稿した」など意味のあるものだけにし、煽る文言や赤い数字のバッジを使わない（既存方針・合格。未読は点だけで数を出さない）。
- 「失敗しても使える」：読めないグループがあってもフィードは残りを出す（適用済み、2026-10-19）。

## 2. UX原則

### Nielsenの10ヒューリスティック

1. システム状態の可視化
2. 実世界との一致（利用者の言葉を使う）
3. 利用者の主導権と自由（取り消し、出口）
4. 一貫性と標準
5. エラーの予防
6. 記憶より認識
7. 柔軟性と効率
8. 美的で最小限のDesign
9. エラーの認識・診断・回復の支援（平易な言葉、次にすること）
10. ヘルプと説明

7bamでの現状：エラー文は日本語の平易な文で、次にすることを書いている（9・合格）。写真の取り下げは確認を挟む（3・5・合格）。

### Laws of UX（Jon Yablonski）

| 法則 | 内容 | 7bamでの当てはめ |
|---|---|---|
| Fittsの法則 | 目標が大きく近いほど速く押せる | 押せる範囲は44pt以上（下の「Touch target」）。 |
| Hickの法則 | 選択肢が多いほど決めるのに時間がかかる | 1画面の主操作は1つ。ZINE写真選びは別画面に分けた（適用済み）。 |
| Jakobの法則 | 人は他のアプリと同じ動きを期待する | 下のページ切り替え、戻る矢印、長押しなしの操作。 |
| Millerの法則／チャンキング | 一度に覚えられる量は少ない | 日付ごとの見出し、前の日は畳む（適用済み）。 |
| Doherty閾値 | 400ms以内に応えると流れが途切れない | 押した直後の見た目の変化（押下で薄くなる、リアクションは即座に表示）。 |
| ピーク・エンドの法則 | 体験は山場と終わりで記憶される | 山場＝ZINEの完成、終わり＝投稿直後の画面。ここを丁寧にする（次の候補）。 |
| 美的ユーザビリティ効果 | 美しいと使いやすく感じる（問題を隠すこともある） | 見た目で問題を隠さないよう、実測（下の監査）を併用する。 |
| Von Restorff効果 | 一つだけ違うものが目立つ | 主操作だけ黒の塗りボタン、他は線や文字のボタン（既存・合格）。 |
| Zeigarnik効果 | 途中のものは覚えている | 「いま作っているZINE」をグループ画面の上に出す（既存・合格）。 |
| 目標勾配効果 | 目標が近いほど頑張れる | ZINEのページ数表示。ただし人と比べる数は出さない。 |
| Teslerの法則 | 減らせない複雑さは作り手側が引き受ける | 同じ写真を複数グループに投稿しても、フィードでは1枚に見せる（適用済み、`3b32014`）。 |

## 3. UI原則

### Apple Human Interface Guidelines（iOS 26 / Liquid Glass）

- 階層（大事な内容に焦点）、調和（ハードウェアの丸みと合わせる）、一貫性（標準の部品と位置）。
- 押せる大きさは44×44pt以上。文字は11pt以上。十分なコントラスト。内容は拡大や横スクロールなしで見える。
- Liquid Glassは操作・ナビゲーションの層だけに使い、内容（写真）の層には使わない。7bamは写真が主役なので、ガラス表現は導入しない（対象外。採るなら別判断）。

### Material 3 Expressive（Google, 2025）

- 色、形、大きさ、動き、まとまり（containment）で大事な操作を目立たせる。46件の調査、18,000人以上。主要な要素を見つける速さが最大4倍。
- 18〜24歳で好まれる割合が最大87%。若い友だち同士の7bamと利用者層が近い。
- ただし「確立したUIパターンは尊重する」。7bamは大きな主操作ボタン（撮る、ZINEを作る）で既に近い。

### Refactoring UI（Wathan & Schoger）

- 階層がすべて。大きさだけでなく、太さと色の濃さで差をつける。
- 色付きの背景の上に灰色の文字を置かない。背景に合わせた色を選ぶ。
- 目立たせたいものは、周りを控えめにして目立たせる。
- ラベルは最後の手段（「在庫：12」より「残り12」）。
- 余白は多めから始めて削る。間隔は決めた段階の値だけを使う（隣り合う値は25%以上離す）。
- 灰色は8〜10段、色だけで状態を伝えない。

### ゲシュタルトの原則

近接、類同、連続、閉合、図と地、プレグナンツ、対称、接続、共通領域、焦点、共通運命。

- 近接：操作は対象の近くに置く（リアクションと落書きは写真の真下）。
- 共通領域：投稿ごとに区切り線でまとまりを作る（既存・合格）。
- 共通運命：同じ写真の複数グループはアイコンを重ねて1つに見せる（適用済み）。

## 4. 文字（日本語組版）

- デジタル庁デザインシステム：本文は16px以上が基準、14px未満は原則使わない。本文の行の高さは文字の1.5倍以上（1.7前後は心理的負荷を下げる）。見出しは1.4前後。
- W3C JLReq／AMPL：句読点・括弧・和欧文混植・禁則を実文で確かめる。長文の1行は40字以内を目安。
- 7bamの現状（`src/ui/kit.tsx`）：本文15px／行の高さ23px（1.53倍、2026-10-20にPOが採用。以前は21px）、補足13px、下のページ名12px（以前は11px）。

## 5. 動き

- NN/g：多くの動きは100〜500ms。小さな反応は約100ms、画面の大きな変化は200〜300ms。500msを超えると重い。入るときはease-out。
- 何度も見る画面ほど動きを減らす（1日に何度も見る操作に演出は不要）。
- 動きを減らす設定では、移動・拡大をやめ、透明度の変化だけ残す。
- 7bamの現状：フェードインは320ms・ease-out、動きを減らす設定に対応済み（合格）。一覧の時間差表示は最大300ms遅れていた（短縮・適用済み）。

## 6. Accessibility（WCAG 2.2）

- 文字のコントラスト4.5:1以上（大きな文字は3:1）。
- 押せる対象は最低24×24 CSS px（AA）。7bamの内部目標は44pt（design-system.md「Touch / Gesture」）。
- ドラッグだけの操作には、押すだけの代わりを用意する。
- フォーカスが隠れない。認証で記憶や謎解きを求めない（7bamはメールのコード。貼り付けできるかは未確認）。

## 7. 7bamの実測監査（2026-10-20）

方法：group-previewを375pxのヘッドレスChromeで開き、フィード、グループ、ZINE、カメラ、プロフィール、お知らせの各画面で、押せる要素の大きさ、13px未満の文字、文字と背景のコントラスト、日本語複数行の行の高さを自動で測った。

| 項目 | 結果 | 対応 |
|---|---|---|
| 押せる範囲が44px未満 | フィード9件（リアクション、落書き、落書きを隠す、メンバーのアイコン：高さ32px）、グループ1件（「写真を変える」：高さ23px）。Webでは`hitSlop`が効かないため、見た目どおりの大きさだった。 | 適用済み。見た目のボタンはそのままで、押せる範囲を44pxに広げた（`8a3a43a`）。再測定で0件。 |
| 一覧の時間差表示 | 1件ずつ60ms、最大300ms遅れて出ていた。フィードは1日に何度も見る画面。 | 適用済み。40ms・最大160msに短縮（`8a3a43a`）。 |
| 最後の1文字だけの行 | 「…できま／す。」「…はじまりまし／た」のように1文字が次の行に落ちる。 | 適用済み。Webで`text-wrap: pretty`を全体に指定（対応ブラウザのみ効く。Chromeで確認、iOS Safariは未確認）。 |
| アイコンの頭文字のコントラスト | 白い頭文字と明るい背景色で2.0〜3.6:1（4.5:1未満）。 | 適用済み。POが案A（背景色を濃くして白字、4.5:1以上）を選択（Telegram 242）。案B（今の色のまま黒字）は不採用。再測定で0件。 |
| 下のページ名の文字 | 11px（HIGの下限ちょうど）。 | 適用済み。POが採用（Telegram 242）。`ui.type.micro`を12px／16pxに。 |
| 日本語本文の行の高さ | 15px／21px（1.4倍）。 | 適用済み。POが採用（Telegram 242）。`body`と同じ大きさの太字`bodyStrong`も15px／23pxに。再測定で0件。 |
| 重ねたグループアイコンの頭文字 | 22pxのアイコンで頭文字が約9px。 | 次の候補。グループアイコンの写真がない場合の見せ方を検討。 |

## 8. 次の候補（未着手）

- ピーク・エンド：ZINE完成の瞬間と、投稿直後の画面をもっと印象に残るものにする（見た目の判断が要るため案を出して選んでもらう）。
- 間隔の段階値：`prototypeTokens.space`以外の数値（2、6、10、14など）が画面ごとに混ざっている。段階値に寄せる。
- 色の役割：アクセント色（`#1F3AE0`）はdesign-system.mdでTBD。DSN-008に従い候補比較が必要。
- Dynamic Type相当：端末の文字拡大で崩れないかの確認（実機）。

## 出典

- Laws of UX — https://lawsofux.com/
- Nielsen Norman Group, 10 Usability Heuristics — https://www.nngroup.com/articles/ten-usability-heuristics/
- NN/g, Executing UX Animations: Duration and Motion Characteristics — https://www.nngroup.com/articles/animation-duration/
- NN/g, Three Pillars of User Delight — https://www.nngroup.com/articles/pillars-user-delight/
- Apple, UI Design Dos and Don'ts — https://developer.apple.com/design/tips/
- Apple, Meet Liquid Glass (WWDC25) — https://developer.apple.com/videos/play/wwdc2025/219/
- Google Design, Expressive Design: Google's UX Research — https://design.google/library/expressive-material-design-google-research
- Refactoring UI — https://refactoringui.com/
- Figma, Gestalt Principles — https://www.figma.com/resource-library/gestalt-principles/
- Interaction Design Foundation, Good Design (Dieter Rams) — https://www.interaction-design.org/literature/topics/good-design
- Calm Technology — https://calmtech.com/
- W3C, What's New in WCAG 2.2 — https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- デジタル庁デザインシステム β版 タイポグラフィ — https://design.digital.go.jp/dads/foundations/typography/
- W3C, Japanese Script Resources (JLReq) — https://w3c.github.io/jlreq/jpan/
- AMPL, Type scale、行長、行間、日本語組版 — https://amplinc.com/learn/ui-ux-for-builders/21-type-scale-japanese-typesetting

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-10-20 | 初稿。調査、7bamへの当てはめ、実測監査、適用済みとPO判断待ちの区別 |
| 0.1.1 | 2026-10-20 | PO選択（アイコン案A、行間1.53、ページ名12px）を適用済みに更新 |
