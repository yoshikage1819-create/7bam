# 7bamの現在地と、これからの実装プラン

**更新日:** 2026-08-03
**対象:** 技術に詳しくないProduct Owner、デザイナー、協力者
**位置づけ:** 読みやすい説明用snapshot。正しい最新状態は[Project State](PROJECT_STATE.md)、正式な判断は[Decisions](../00-governance/decisions-and-changes.md)を優先する。

## まず、7bamは何を作っているのか

7bamは、少人数の親しいGroupで日常の写真を持ち寄り、みんなで小さなZINEを作るiPhoneアプリである。

大切にしていることは次の3つ。

- 投稿数や人気を競わせない。
- 作りかけのGroupやZINEを外へ公開しない。
- 写真やVideoを本人の同意なく再利用しない。

最初のβ版は写真が中心。Videoと一般公開機能は、安全性を確認できるまでOFFにしている。

## 一言でいう現在地

「画面と操作の試作品、安全に作るための設計・テストはかなり進んだが、実際の会員登録、Server保存、複数人での利用、App Store系配布はまだこれから」という段階。

完成したアプリというより、壊してはいけないルールを守りながら、本物へ置き換えていける設計済みの試作機に近い。

## できていること

### 1. Projectの土台

- Expo / React Native / TypeScriptを使うiPhone向けProjectがある。
- Gitで変更履歴を残し、test、typecheck、lintを実行できる。
- 現行7bamと昔のProjectを混ぜない安全ルールがある。
- 外部Service、課金、Secretを勝手に使わない運用がある。

### 2. 主な画面のlocal mock

- Today
- Group
- Editor
- Completed ZINE Reader

Loading、Error、Retry、Emptyなど、成功以外の状態も画面構造として用意している。

ただし、まだ本物のUser、Database、写真Uploadにはつながっていない。

### 3. ZINE Editorの基礎

- Pageへ直接描く固定pen Doodle
- Undo / Redo
- Doodle layer全消去
- 固定同梱Stickerの配置
- Page単位の編集lockを想定したlocal state

操作ルールとtestはあるが、最終的な見た目、指での使いやすさ、VoiceOver、実機での描き心地は未完成。

### 4. Photo切り抜きの技術試作

Apple Visionを使う被写体切り抜きprototypeと測定harnessがある。

コード上の大きな問題は静的監査で解消したが、Windows環境ではiPhone native buildと実機品質を確認できない。Apple Developer accountの費用をまだ発生させない方針なので、M4-DS-04はHOLDのまま。

### 5. Videoの安全設計

最大5秒Videoについて、次のlocal contractとtestがある。

- 元の長尺VideoをServerへ送らないGate
- iPhoneでClipとThumbnailを作る測定専用harness
- ClipとThumbnailを別々のobjectとして一つのjobで検査するcontract
- 両方合格時だけ昇格するrule
- 失敗、discard、放置時に両方をcleanupするrule

focused testは37件合格している。

ただし、これらは安全ルールの模型であり、Upload、Storage、Server、workerはまだ動いていない。Video機能もOFFのまま。

## まだできていないこと

- 本物のEmail OTPログイン
- 本物のGroup招待とMember管理
- Supabase Database / Storageとの接続
- 写真のUploadとPost保存
- 複数UserによるPage編集
- Production用Video処理とUpload
- TestFlight配布
- iPhone実機での総合Accessibility確認
- Appとしての最終visual polish

## 今のblocker

Videoでは、端末で作ったClipとThumbnailをUploadまで安全に残すproduction handoffの方針はDEC-031として決定した。

現在のblockerは、その方針を守るlocal state contractがまだ実装されていないこと。測定専用harnessとは別に、ClipとThumbnailを一組で保持・照合・cleanupする安全ルールをcodeとnegative testへ落とす必要がある。

[M5 Production Handoff Decision Brief](M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md)の推奨5項目は2026-08-03に承認され、正式内容はDEC-031へ記録された。

## これからの実装プラン

### Step 1: Videoの安全な区切りを作る

1. Production handoff briefの推奨5項目はDEC-031として承認済み。
2. `M5-VP-04e`で承認範囲だけをlocal state contractとnegative testにする。
3. Upload、Storage、worker、課金はまだ始めない。
4. VideoはOFFのまま、安全に保留できる地点を作る。

Videoは写真βの前提ではないため、ここで区切ったら写真中心の実装へ戻れる。

### Step 2: 写真βの本物の土台を作る

1. Email OTPログイン
2. Private Group / Invite / Membership
3. Group timezoneと当日のTheme
4. 写真Upload、Post、Other解放
5. PermissionとRLSのnegative test

この段階で外部Service、Database、Secret設定が必要になるため、実行前にProduct Owner承認が必要。

### Step 3: Editorを本物のDataへつなぐ

1. PageとPlacementの保存
2. Page lock、heartbeat、競合、read-only復旧
3. DoodleとStickerの保存
4. Final Reviewと全Member承認
5. Completed ZINE Reader

### Step 4: 実機Gate

1. Photo切り抜きのbuild・速度・memory・edge品質
2. 小さいiPhoneと標準iPhone
3. Dynamic Type、VoiceOver、touch target
4. background / foreground、通信切断、retry
5. 必要ならVideoのnative測定

Apple Developer account、署名、device登録、EAS / Xcode buildなどは費用と外部操作を伴うため、別承認が必要。

### Step 5: β開始準備

1. Security / Privacy review
2. Backup / restore確認
3. Analyticsが個人情報を含まないことの確認
4. TestFlight build
5. 少人数βの運用手順

## 視覚デザイナーと一緒に進めるタイミング

### 結論：最初の参加タイミングは「今」

本物のServerがなくても、Today、Group、Editor、Readerのmock画面はある。今の段階なら、実装を大量に作り直す前にvisual directionを決められる。

今、一緒に進めたい仕事：

- 写真が主役に見える画面の余白、文字、色、情報の順序
- Today → Group → Editor → Readerの見た目の一貫性
- Loading、Empty、Error、Retry、read-onlyの見分けやすさ
- 競争やRankingに見えない進捗表現
- 小さいiPhone、文字拡大、色だけに頼らない状態表現
- 固定同梱Sticker setのvisual reviewと権利確認
- Doodle / Sticker操作の見た目と、gestureを使えない人向けbutton

この段階の成果物は、完成画面ではなく、design token、主要screen、主要state、componentの基準でよい。

### 2回目：写真の本物のFlowを実装する直前から実装中

Step 2〜3で、写真選択、Preview、Upload中、失敗、Retry、Post完了、Editor保存を作る時期。

ここではデザイナーと実装者が画面ごとに短く往復するのがよい。特に「待っている」「失敗した」「編集できない」を不安に見せない設計が重要。

### 3回目：Apple実機Gate

Photo切り抜きは、codeや数値だけでは合否を決められない。実人物、ペット、髪、複雑な背景をiPhoneで試し、次を人間が判断する。

- edgeが不自然でないか
- Stickerとして使いたい品質か
- Previewと保存結果が一致するか
- 待ち時間の見せ方が適切か

このタイミングでは視覚デザイナーまたはArt Directionが必須。現在はApple account / device buildが未承認なので、まだ実施できない。

### 4回目：Videoをβへ入れると判断した後

VideoがM5 Gateを通った場合だけ参加する。

- Trim範囲選択
- Thumbnail選択
- processing / uploading / validating
- retry / discard
- mute / replay
- Reduced Motion / Data Saver

VideoがGateを通らなければ、この仕事は行わず写真βを進める。

### 5回目：TestFlight前の最終visual QA

- 小さいiPhoneと標準iPhone
- Light / Darkの必要範囲
- Dynamic Type
- VoiceOverの読み上げ順
- touch target
- loading / error / offline
- 写真と文字のcontrast
- ZINE Readerの静かな読書体験

ここではデザイナー、Product Owner、実装者が同じbuildを見て合否を決める。

## デザイナーへ今渡せるもの

- 現在のlocal mock画面
- Product原則と禁止事項
- Screen / Flow / Design System文書
- Loading / Empty / Error / Retryの状態一覧
- Doodle / Sticker prototype

渡してはいけない期待：

- 現在のmockが最終UIであること
- Photo切り抜き品質が合格済みであること
- Videoがβへ入ること
- TestFlight日程が確定していること

## 次の判断

直近の判断は完了した。次はDEC-031に限定した`M5-VP-04e`のCodex CLI指示文を作り、Product Ownerが可視Local terminalへ投入する。

実装と薄い再監査後、Videoを安全に保留し、写真βの本物のAuth・Group・Photo flowへ戻るのが推奨。
