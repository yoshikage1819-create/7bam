# 7bam

親しい友だち3〜5人だけの招待制グループで、スマホのカメラで撮った数秒のループGIFを見せ合うアプリです。いいね数やフォロワーを競わず、仲間うちの「今日のひとコマ」を動きごと残せるSNSとして個人で開発しています。もとは写真を持ち寄ってZINEを作るアプリでしたが、2026年12月にGIFの撮影と共有を中心にした形へ作り直しました。

- **Webデモ:** https://yoshikage1819-create.github.io/7bam-demo/ （スマホで開くとカメラも試せます）
- **技術:** Expo / React Native / TypeScript（Web出力）、Supabase（Postgres、Row Level Security、Storage、Edge Functions）、ブラウザ内GIFエンコード（gifenc）
- **主な機能:**
  - **Camera:** 8コマを連写して往復するループGIFをその場で作ります。内側・外側のカメラ、0.5×〜3×のレンズ（端末が超広角カメラを公開していれば0.5×は実際の超広角）、使い捨て・ビデオ8・ガラケーなどレトロカメラ風のフィルター7種を各コマに焼き込みます。撮ったあとは投稿先のグループを複数選べ、失敗した分だけ送り直せます。端末への保存（スマホは共有シート）にも対応しています。
  - **Feed:** グループのGIFを平面のらせんに並べ、真ん中の1枚を主役として大きく、外側ほど小さく暗くぼかして見せます。慣性スクロールは必ず1枚の真ん中で止まり、主役の後ろには投稿時刻に合わせた色（夜は紺、朝はオレンジなど）の光が出ます。主役をタップするとステッカーで返せます。
  - **Group:** メンバーと招待リンク、GIFを3列で並べた一覧。日付の変わり目には曜日ごとの色の日付カードが入ります。
- **こだわった点:**
  - **軽さ:** iPhoneで重かったFeedを、動かすのは主役付近の数枚だけ、ほかは小さな静止画を少しずつ読み込む形に変えました。ステッカーの一覧は静止画で、貼ったときだけアニメーション版を読み込みます。日本語フォントは基本の文字と漢字に分けて必要な分だけ読み込みます。
  - **非公開の保証:** グループの外からは何も見えないことをRLSで保証し、マイグレーションをローカルのPostgres（PGlite）で検証してから本番に適用しています。
  - **テスト:** らせんの配置、フィルター、投稿先の選択などの純粋なロジックを画面から切り出し、`node --test` で430件以上のテストを回しています。
- **開発の進め方:** 仕様書（`docs/`）と作業規則（`AGENTS.md`）を先に整え、AIコーディングエージェントに小さな単位で実装させ、結果を人がレビューする形で進めています。GIF版への転換では、まずHTMLの試作で画面と動きを決めてから本体へ移しました。
- **素材:** アニメーション絵文字は Noto Emoji Animation（CC BY 4.0）、フォントは DotGothic16 と Inter（SIL OFL）です。詳しくは [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) にあります。

以下は開発用の内部ドキュメントです。GIF版へ転換する前の、写真とZINEを中心にしていた時期の設計書がもとになっています。

---

# 7bam Closed Beta Documentation

**Status:** IMPLEMENTATION BASELINE  
**Version:** 0.1.8
**Last updated:** 2026-10-10
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 非エンジニア向け入口と現在地  
**Related documents:** [文書索引](docs/INDEX.md)、[Codex作業規則](AGENTS.md)  
**Source references:** SRC-001、SRC-003  
**Decision references:** DEC-001〜DEC-023
**Requirement IDs:** —（入口文書。PRN / SCPの正本は`product-scope-terms.md`）  

## 7bamとは

7bamは、親しい少人数が日常の写真や短い動画を持ち寄り、一緒にZINEへ編集するプロダクトです。

中心思想は次のとおりです。

> 違う視点を持ち寄って、普通の日を一人では作れない作品に変える。

個人の投稿数や人気を競うSNSではありません。投稿は軽く、完成したZINEは静かに読み返せる作品として扱います。

## クローズドβの目的

- 友人10〜20人、1 Group 3〜5人で検証する。
- Groupと未完成ZINEを非公開に保ったまま、日常素材を出せるか確かめる。
- Themeが投稿負担を下げるか確かめる。
- 個人評価がなくても、共同ZINEの完成が報酬になるか確かめる。
- 写真中心の中核体験を先に検証し、動画は安全検証通過後に段階導入する。

## βで作るもの

次のうちCONFIRMEDは確定、PROVISIONALはPHASE 5の残件解消後に最終Scopeへ入れる候補です。

- CONFIRMED：iOSアプリ、TestFlight配布、招待制Private Group。
- CONFIRMED：Today Theme、Photo Post、Theme / Other。
- PROVISIONAL：Solo Workspaceの最小体験。
- PROVISIONAL：Page単位lockの順番制Editor、Page直接Doodle、固定同梱Sticker配置、Final Review、Completed ZINE、Reader。
- PROVISIONAL：最小Feed、Profile、Platform Admin、分析、監査。
- BETA TEST：最大5秒Video。M5の安全検証通過後に限定有効化。
- BETA TEST / INITIAL OFF：Public ZINE snapshot。β進行中の別DecisionとReview Gate通過後だけ導入可能。

EditorのDoodleは白紙素材を後から重ねず、対象Page上へ直接描く。βは固定pen、Undo / Redo、Doodle layer全消去に絞り、brush / palette / eraser / stroke単位選択は導入しない。Stickerは固定同梱setを非破壊Placementとして使う。自己所有Photoの被写体を切り抜く自作StickerはM4で端末処理の実現性を検証し、品質・速度・Privacy・Accessibility・Dependency Gateを満たした場合だけ追加する。他作者Stickerの再利用は同一Private Group内に限定し、作者の明示許可、username Credit、REV-004、Server permission / negative testを満たすまで無効にする。

## βでは作らないもの

- Android / Webの正式β配布。
- 個人PostのLike、Comment、人気順、ランキング。
- Reels型Video、Loop Video、複数動画の同時自動再生。
- Real-time同時編集、参加Request、複雑な公開範囲。
- Style類似判定、Visual Seed自動抽出、報酬、Marketplace。

## 現在の進捗

| Phase | 状態 |
|---|---|
| PHASE 0 アクセス監査 | 完了 |
| PHASE 1 仕様・矛盾監査 | 完了 |
| PHASE 2 技術調査・計画 | 承認済み |
| PHASE 3 文書構成 | 承認済み |
| PHASE 4 初稿 | 完了 |
| PHASE 5 最大3PASS監査 | 完了。最終Decision反映後はCritical 0 / High 0 |
| PHASE 6 実装開始判定 | 条件付きで実装開始可能 |

この文書群は監査済みの実装Baselineです。承認済みScopeのM0から実装を開始できます。外部Service作成、課金、Secret、Database作成・変更、deploy、TestFlight配布は別途人間承認が必要です。

## Local Repository / M0実測

2026-07-21に`C:\7bam`を新規local Git Repositoryとして初期化し、Repository直下へExpoの`blank-typescript`相当の最小app shellを追加した。

- Branch：`main`。本baselineは初期Expo shellとToday happy-path mockを含む。
- Runtime：Node.js `v24.15.0`、npm `11.12.1`。
- App：Expo `57.0.7`、React Native `0.86.0`、React `19.2.3`、TypeScript `6.0.3`。
- Navigation：Expo Routerは未導入。M1で必要性を確認するまで固定採用しない。
- Data boundary：Auth、Supabase、Database、Storage、Secretを接続していない。
- Feature boundary：Public、Video、Member除外、Group削除を実装・有効化していない。
- Visual boundary：launcher assetと無彩色shellはplaceholderであり、Typography、Accent、Icon、spacingの確定判断ではない。

### M1 Today mock stateの範囲

現在のToday画面は、Theme取得成功・投稿前・Camera利用可能を想定したhappy-pathに加え、Theme loading / error / retry、Group timezone checking / fail-closed error / retry、Camera permission checking / denied / retryをlocal mockで実装済みである。timezoneを確認できない間はTheme、期限、Camera CTAを表示しない。Camera permissionを確認中またはdeniedの間はThemeと期限を維持し、Camera操作だけをfail closedにする。

本人の当日THEME Postが明示的にcompletedの場合だけ、Today投稿後、Photo placeholder、Group progressのempty / partial / complete、Other解放、小さいCamera入口をlocal mockで表示する。pending / uploading / failedはcompletedとして扱わず、他Memberの進捗やGroup progressからOtherを解放しない。placeholderは実投稿画像ではなく、操作は未接続であることを画面上に表示する。

実ServerによるGroup timezoneとgroup local dateの判定、実OSのCamera permission API、設定画面、Camera起動、Picker、Photo upload、投稿保存には接続していない。`TST-005`〜`TST-009` / `TST-042`、`SCR-TOD-001`、`SCR-TOD-002`、`CMP-002`全体、M1全体を完了扱いにしない。

次は未実装・未確認のため、後続Taskで扱う。

- 実Server timezone判定との接続。
- 実OS Camera permission deniedとの接続。
- 実Photo asset、Picker、upload、投稿保存との接続。
- 承認済みassetがない固定Noise。
- iPhone小画面・標準画面・文字拡大・VoiceOverによるvisual / accessibility acceptance。

### M1 Reader mock stateの範囲

Completed ZINEだけを表示するReaderと、複数のPhoto placeholder Pageをlocal mockで実装済みである。固定Backはlocal callbackでToday mockへ戻り、Previous / NextはPage範囲内だけを移動する。実Asset、Video、Public Reader、END画面、Reaction、Comment、Page番号・progressには接続・実装していない。

completed以外のZINEはReader本文とPhoto placeholderを表示しないfail-closed構造である。これはlocal mockであり、実ServerがCompleted ZINEだけを許可する`TST-021`を完了扱いにしない。`SCR-RDR-001`、`CMP-002`、`CMP-007`、M1全体も未完了である。

### M1 Group overview mock stateの範囲

`SCR-GRP-001`に対応するread-only Group overviewをlocal mockとして追加した。Group name、Today Colorから独立したGroup Color、active Member一覧、当日のGroup progress、6件のPhoto placeholder grid、Current ZINEの状態を表示する。投稿数、貢献度、人気、順位によるMember評価は表示しない。Group Admin / owner、Invite、Group設定write、退出、Member除外、Group削除、Editor、Final Review、Public、Videoは実装していない。

Completed ZINEだけがlocal callbackでReaderを開ける。editing / reviewing ZINEはdisabled理由を読み上げるbuttonとして表示し、Readerへ到達できない。画面はSafe Area、Scroll、Dynamic Typeで縮小しないtext、意味のあるsource上の読み上げ順（Group name / color、Member、progress、Photo grid、Current ZINE）を備える。`ACC-002`、`ACC-005`、`ACC-006`、`ACC-011`と`CMP-004`の一部をlocal mock構造で確認するが、source構造testは実tapや実render behaviorを保証しない。実機renderが未利用のため、visual、Dynamic Type、Safe Area、VoiceOverは人間確認として残る。

### M1 Editor lock read-only mock stateの範囲

`SCR-EDT-001`、`FLW-005`、`STA-005`、`CMP-005`に対応するPage lock表示をread-only local mockとして追加した。現在PageとPage一覧に、free、mine、other、expired、completedの全状態を文字で表示する。otherでは編集中Member名を、mineでは静的な残り時間を表示する。expired、接続確認不能または状態不明、completed ZINEではread-only理由を明示し、completedはpermanently lockedと表示する。色だけでlock状態を伝えず、各lock badgeには理解可能なaccessibility labelを付ける。

実編集、Asset tray、Placement、保存、revision、conflict、Undo / Redo、timer、lease、heartbeat、Server lock、connection recovery、Final Review、Approval、Completionは実装していない。`TST-014`〜`TST-016`、`TST-049`〜`TST-051`を完了扱いにしない。source構造testは実tap、実render、timer、Server behaviorを保証しない。実機renderが未利用のため、visual、Dynamic Type、Safe Area、VoiceOverは人間確認として残る。

### M4-DS-01 Direct Doodle tool local mockの範囲

現在Page内のPage-local Doodle layerに、固定pen、Undo / Redo、Undo可能なlayer全消去、idle / drawing / saving / failed / read-onlyをlocal mockとして追加した。provisionalなlocal mock stroke overlayはPage content内だけに置き、白紙Doodle Asset、Doodle Placement、brush、palette、eraser、stroke個別選択は追加していない。mine lockかつEditor readyのときだけ操作を有効にし、free / other / expired / completed / unknown、outer loading / error / retryingではfail closedにする。failedはデータ未変更を示し、Retry / Discardはlocal state遷移のみで実Server成功を示さない。

実freehand touch / stylus drawing、Canvas / SVG等の描画engine、Page revision永続化、Server保存、lease / heartbeat、実機visual / accessibility確認は未実装・未確認である。`SCR-EDT-001`、M4全体、`TST-070`〜`TST-072` / `TST-080`全体を完了扱いにしない。source構造testは実render、tap、freehand drawing、Undo履歴、timer、Screen Reader behaviorを保証しない。

### M1 resilient local screen statesの範囲

Reader、Group、Editorはそれぞれloading / ready / error / retryingをlocal presentation stateとして表示できる。non-ready stateはready contentを表示せず、errorは失敗内容とデータ変更がないこと、Retryで次にできることを示す。retryingはRetryをdisabledにして重複操作を防ぐ。ReaderのCompleted-only gate、GroupのCompleted ZINEだけのReader入口、Editorのfree / mine / other / expired / completed lock表示は維持する。

これらは実通信、実Server、timer、component behavior testではない。source構造testは実render、tap、timer、Screen Reader behaviorを保証しない。M-001全体、visual、実機のDynamic Type、Safe Area、VoiceOver acceptanceは未完了であり、人間の視覚的受け入れ確認が必要である。

### Local preview switcher（開発用）の範囲

画面下部の破線で区切った開発用switcherから、Today / Group / Editor / Readerのlocal mockと各表示状態を切り替えられる。これはProductのNavigation、route、Screen階層、文言を確定するものではなく、`SCR-NAV-001`とExpo Router採否は未確定のままである。Vision Cutout prototypeは対象外とする。

Editorの現在Pageのlock表示は、Doodleの編集可否を決める同じaccess stateから導出する。lock喪失、lease確認不能、Completedでは表示とDoodleの両方がread-onlyになる。実Server lock、lease、heartbeatには接続していないため、`TST-049`〜`TST-050`を完了扱いにしない。

### Web demo（一人用・端末内保存）の範囲

2026-10-09のProduct Owner判断により、最初の友人へ早く触ってもらうためのWeb demoを追加した。`npm.cmd run build:web`で`dist-web`へ静的出力する。Webでは`src/demo`のdemoが起動し、iOS等のnativeでは従来のM1 local mock previewが起動する（`EXPO_PUBLIC_7BAM_APP_MODE`で`demo` / `mock`を明示できる）。

demoは、今日のThemeに写真を一枚投稿（その日の一枚目がTheme、二枚目以降がOther）→ 写真をえらんでZINE作成 → Page上の固定pen DoodleとSticker配置 → 完成 → Readerまでを一人で通せる。写真とZINEはその端末のブラウザ内（IndexedDB）だけに保存し、Serverへ送信しない。Completed ZINEは編集できず、ZINEが参照中の写真は削除できない。

これはAuth、Group、Membership、Invite、共同編集、Page lock、Server保存、RLS、Storageを実装・検証するものではなく、M2〜M4のどのTest IDも完了扱いにしない。demoのThemeと文言、色、Sticker図形は暫定で、Brand / copyの確定ではない。実機iOS Safariでのcamera起動、touch描画、VoiceOver、Dynamic Typeは未確認である。

### Group sharing demo（Web）の範囲

2026-10-10のProduct Owner判断により、一週間以内の友人向けdemoにGroup共有を含めた。匿名sign-inと一回限りのInvite linkでGroupに入り、「みんなの今日」で他Memberの当日の投稿を見て、Page単位lock（60秒）の順番制EditorでZINEを作り、完成したZINEをReaderで読む。承認は画面に表示中のZINE revisionにだけ有効で、他のMemberが変更していた場合は見直しを求める。Invite linkは端末が対応していれば共有シートから送れる。DBは`supabase/migrations/20261010000000_create_group_sharing_demo.sql`、client APIとUIは`src/group`、負のintegration testは`scripts/group-sharing-integration.mjs`にある。

`save_page`はdecorationが「固定Stickerの配置」と「Doodle layer」の二層だけで件数が上限内であることをServer側で検証し、サイズ上限は約1 MB（1,000,000 byte）である。この移行は**どのSupabase Projectにも未適用**であり、実Supabaseのauth、Storage、PostgREST、`storage.objects`のRLSは未確認である。`EXPO_PUBLIC_7BAM_APP_MODE=group-preview`は、種データ入りの端末内fake（`src/group/groupApiFake.ts`）でGroup画面を動かす開発補助であり、reloadでデータは消え、通常のbuildでは選ばれない。email認証なし、Inviteが受信者に結び付かない、承認が現在のMemberによる、Page履歴なし、は正本Decisionからの既知の逸脱で、`docs/project/PROJECT_STATE.md`に記録している。M2〜M4のTest IDは完了扱いにしない。

### Demo UI・Editor操作の範囲

`src/ui/kit.tsx`（token、PressableScale、FadeInView、PopInView、Skeleton、Avatar、Chip、ProgressSegments、Confetti、Toast、FadeImage等。reduced motionに従う）と`src/ui/icons.tsx`（線icon）で、一人用demoとGroup画面（icon付きtab bar、Today hero card、写真grid、ZINE card、暗い没入型Reader、Page progress、左右tapでページ送り、完成ZINEを開いた時のconfetti）を作り直した。これらの色・寸法はdemo専用の値であり、Brand paletteの確定ではない（暫定の`src/theme/tokens.ts`は変更していない）。

固定Stickerは2種から11種になった（暫定fixture、固定色、paletteなし）。Stickerは指一本で移動、二本指で拡大縮小・回転でき、一回の操作がUndo一手になる。pen線は滑らかに描画し、保存点は変えずに、確定時にだけ4桁へ丸めて近接点を除く（`src/doodle/compactStroke.ts`）。Readerの「このページを画像で保存」は写真・線・Stickerを一枚のJPEGにして共有シートへ渡すかdownloadする（一人用はReaderで開いた全ZINE、Groupは完成ZINEのみ）。Web shell（`public/index.html`、`public/manifest.json`とicon）はホーム画面追加に対応し、最上位のerror boundaryと、撮影向きを保つ写真読込を備える。

### Web demoのbuildと公開準備の範囲

`app.config.js`は、subfolder公開用の任意の`SEVENBAM_WEB_BASE_URL`を受け取る。`npm.cmd run build:web:demo`（`scripts/build-web-demo.mjs`）は`--mode demo|solo|group-preview`と`--base /repo`を受け取り、`.nojekyll`と`404.html`を含む`dist-web/`を作る。**公開・deployは行っていない。**公開先のRepositoryまたはhostはProduct Ownerの判断待ちである。

### 確認済みcommand

PowerShell / Windowsで次を実測した。

| Check | Command | Result |
|---|---|---|
| clean install | `npm.cmd ci` | 成功。`package-lock.json`から702 packagesを再現 |
| local run | `$env:CI='1'; $env:EXPO_NO_TELEMETRY='1'; npm.cmd run start:offline -- --port 8081` | 成功。Metroがport 8081でLISTENし、`/status`がHTTP 200 |
| lint | `npm.cmd run lint` | 成功。Error 0 |
| typecheck | `npm.cmd run typecheck` | 成功。Error 0 |
| unit smoke test | `npm.cmd test` | 成功。4 tests passed |
| non-destructive iOS bundle | `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` | 成功。584 modulesをbundleし`dist`へexport。生成物はGit除外 |

2026-10-10にWeb demoの追加後、次を実測した。

| Check | Command | Result |
|---|---|---|
| unit test | `node --test --test-isolation=none` | 成功。295 pass / 0 fail |
| typecheck | `npm.cmd run typecheck` | 成功。Error 0 |
| lint | `npx eslint .` | 成功。Error 0 |
| Web export | `node scripts/build-web-demo.mjs --mode solo` | 成功。Git除外の`dist-web/`へ出力 |
| Web export（Group sharing） | `node scripts/build-web-demo.mjs --mode demo` | 成功。`.env.local`にSupabase URLとpublishable keyが無い場合は、一人用demoを誤って配らないよう失敗する（`--allow-solo-fallback`で許可） |
| Group integration test | `npm.cmd run test:integration` | 成功。37 pass / 0 fail（2026-10-10夜、Migration適用後の新Supabase projectに対して実行） |
| Migration dry run | `node scripts/migration-dry-run.mjs` | 成功（PGliteを`npm install --no-save @electric-sql/pglite`でRepository外に入れて実行）。Migration 5件の適用と権限・規則の確認が通過。Supabase本体のAuth / Storage / PostgRESTは対象外 |

`npm audit`はCritical 0 / High 0 / Moderate 10。ModerateはExpo CLIが間接利用する`uuid` advisoryで、`npm audit fix --force`はExpo 46への破壊的downgradeを提示するため適用していない。Windows環境ではiOS Simulator / 実機表示とScreenshotは未検証で、M1のvisual acceptanceで確認する。

## 文書の読み方

1. [文書索引](docs/INDEX.md)で作業に必要な正本を確認する。
2. 未決事項は[未決・リスク](docs/00-governance/open-items-risks-review.md)で確認する。
3. 過去の壁打ちはreference配下にあり、現行仕様ではない。
4. 同じ仕様を複数文書で説明している場合は、各文書のCanonical responsibilityを優先する。

## Codexへの依頼方法

一度に一つの小さな成果を依頼します。

~~~text
Goal:
何を完成させたいか

Context:
読む正本文書とRequirement ID

Constraints:
変更禁止範囲、人間承認が必要な操作

Done when:
画面、テスト、差分、確認結果などの完了条件
~~~

依頼例：

~~~text
Goal:
モックデータでToday投稿前画面を作る。

Context:
SCR-TOD-001、STA-002、DSN-003、DSN-007。

Constraints:
外部サービス、DB、認証、動画機能を追加しない。

Done when:
iPhone小画面で表示でき、スクリーンショットとテスト結果を報告する。
~~~

## デザイン確認

- 1回の確認は最大3問。
- 専門知識ではなく、A/B/Cの見た目と体験で選べるようにする。
- Today、Group、Editor、Reader、Feed、Profileは別々に確認する。
- 色、余白、文字、動き、写真の見せ方は人間が最終判断する。
- Today仮サンプルは視覚参照であり、そのまま確定画面ではない。

## 受け入れ確認

各機能は、関連するRequirement IDとAcceptance Test IDを確認します。CriticalまたはHighが残る場合は受け入れません。詳細は[受け入れ・追跡](docs/04-verification/acceptance-accessibility-traceability.md)を参照してください。

## 仕様変更

変更したい内容を一文で説明し、Codexへ影響分析を依頼します。承認前に単一文書だけを書き換えてはいけません。プロダクト原則に触れる場合は、次を表示して停止します。

~~~text
PRINCIPLE CHANGE REVIEW REQUIRED
~~~

## 停止すべき状況

- Private Groupまたは未完成ZINEが外部から見える。
- 認証・権限を回避できる。
- データ損失または復旧不能が疑われる。
- Production、課金、Secret、公開設定へ触れる必要がある。
- 承認済みβ範囲を越える必要がある。
- 仕様の正本が判断できない。

## Backup・staging・β配布

- Productionへ変更する前にstagingで受け入れ確認する。
- migration前にBackupと復旧手順を確認する。Databaseは毎日Backup、Storage Assetは独立Access境界へ暗号化日次copyし30日保持する。
- RPO / RTOは各24時間を目標とし、月1回isolated stagingへの復元演習で実測する。
- TestFlight配布は人間承認後のみ実行する。
- 復旧演習が成功していない状態でβ開始しない。

## 外部専門家が必要な時点

- Privacy Policy、利用規約、公開同意、アカウント削除、データ保持を確定するとき。
- 写真・動画の肖像権、著作権、未成年利用を決めるとき。
- 第三者の監視・メール・動画処理サービスへ個人データを送るとき。

## 緊急時

公開範囲、権限、データ損失に関するCritical事象では、該当機能とβ配布を停止します。証拠を保存し、外部公開や削除を追加で行わず、[復旧手順](docs/05-operations/recovery-migrations-rollbacks.md)に従います。

## TBD

- 正式名称と読み。
- β期間。
- Public ZINEの最終運用。

## Risks

- 外部Service未設定、復元演習未成功、法務・Privacy / Security Review未完了のまま外部βを開始すること。

### M4-DS-02 Local Doodle revision/history mock

The current local mock now keeps a pure Page-local Doodle history with `past` / `present` / `future`, last acknowledged local snapshot, explicit expected revision, and a maximum of 20 completed operations. Layer clear is one undoable operation; empty clear, disabled actions, and failed actions do not create history. The local mock fails closed unless the Editor is ready, the Page lock is `mine`, the mock lease is confirmed, and the ZINE is still editing.

Local mock save captures an expected revision and advances it only once for a matching local acknowledgement. Stale acknowledgement, lock loss, unavailable lease, and recovery revision mismatch enter read-only or conflict without an automatic merge or a successful-save claim. Conflict offers an explicit local-fixture retry boundary for matching revisions and an explicit latest-adoption path that discards unsaved local changes.

This does not implement freehand drawing, a Server Page revision, a real lease or heartbeat, network recovery, or persistent storage. It does not complete `SCR-EDT-001`, `M4-DS-02`, `TST-049`–`TST-051`, or `TST-070`–`TST-072` as end-to-end acceptance.

### M4-DS-02-freehand-01 Page-local SVG freehand local slice

The current local slice uses `react-native-svg` and the React Native core Responder to draw one active fixed-pen stroke over the current Page content. It stores validated Page-normalized points, derives SVG paths for the measured Page bounds, and commits one completed stroke to the existing 20-operation local history only on responder release. Termination, explicit drawing-mode exit, lock loss, unavailable lease, invalid bounds, and invalid stroke data discard the active buffer without claiming a Server save; parent Editor scrolling is disabled only while drawing mode is active.

Smoothing, simplification, pressure / tilt, production point / stroke / byte limits, performance and memory limits, real lease / heartbeat, Server PageRevision persistence, device gesture and line-quality checks, and real accessibility behavior remain unmeasured or unimplemented. Input is not claimed to be safe without production limits. This slice does not complete `SCR-EDT-001`, `M4-DS-02`, `TST-049`–`TST-051`, `TST-070`–`TST-072` / `TST-080`, visual acceptance, or Server PageRevision behavior.

### M4-DS-03a provisional bundled Sticker placement local mock

The Editor local mock now has a code-native provisional bundled Sticker catalog with simple geometric fixtures only; it adds no artwork files, raster assets, downloads, author data, username Credit, reuse grant, or Photo cutout. A selected fixture can be placed non-destructively on the current Page and then moved, scaled, rotated, reordered among other Stickers, or removed from that Page through accessible buttons. The Page snapshot keeps normalized Placement values separate from immutable bundled sources, and Sticker actions share the existing 20-operation Page Undo / Redo history with completed Doodle strokes. Clear Doodle leaves Sticker placements intact, while removing a Sticker placement leaves its bundled source intact.

The move, scale, rotation, center, and local safety values are provisional local constants, not production or brand decisions. The current SVG order renders Doodle paths before provisional Sticker fixtures only as a local structure; final Doodle / Sticker layering remains TBD. Final artwork, visual acceptance, REV-007, Server PageRevision persistence and permission, gestures, transforms on devices, and real accessibility behavior remain uncompleted. This does not complete `SCR-EDT-001`, `M4-DS-03`, `TST-051`, `TST-071`, `TST-073`–`TST-074`, `TST-079`–`TST-080`, or REV-007.

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | PHASE 4初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でβスコープの仕様状態を明示 |
| 0.1.2 | 2026-07-21 | Auth、Group timezone、Completion snapshotの承認結果とHigh件数を反映 |
| 0.1.3 | 2026-07-21 | 初期Public OFF、30日Retention、Completion確定条件とHigh件数を反映 |
| 0.1.4 | 2026-07-21 | Editor、Video、Resend Auth、Group同権限とHigh件数を反映 |
| 0.1.5 | 2026-07-21 | Recovery、Group操作、Platform Roleを確定し、Critical 0 / High 0とPHASE 6判定を反映 |
| 0.1.6 | 2026-07-22 | DEC-022のDoodle / Sticker Editor計画と他作者再利用Gateを追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用境界を反映 |
| 0.1.8 | 2026-10-10 | Web demoの現在地（Group sharing、Demo UI・Editor操作、build・公開準備）と実測commandを追加。Migration未適用・実機未確認を明記 |
