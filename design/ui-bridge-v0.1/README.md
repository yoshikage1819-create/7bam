# 7bam UI Design Box — UI Bridge v0.1

Status: DESIGN INPUT / NOT SOURCE OF TRUTH / NOT IMPLEMENTATION

このフォルダは、`UI Bridge v0.1`へ1画面ずつ読み込み、Figma上でVisual DesignerとA/B/C比較を行うための構造箱です。

## Import order

1. Figma Designファイルを開く。
2. UI Bridge v0.1を実行する。
3. `Generate`で対象画面のJSONを1件だけ読み込む。
4. 生成されたScreenを複製し、同じcontent / state / 393×852 frameでA/B/C最大3案を比較する。
5. 編集後に`Repair`、`Check`、`Export`を順に実行する。

## Screen files

- `screens/01-today-pre-post.json` — SCR-TOD-001
- `screens/02-today-post.json` — SCR-TOD-002
- `screens/03-capture-preview.json` — SCR-CAP-001（Photoのみ。VideoはM5 Gate前なので含めない）
- `screens/04-group.json` — SCR-GRP-001
- `screens/05-solo-workspace.json` — SCR-SOLO-001（PROVISIONAL）
- `screens/06-editor.json` — SCR-EDT-001
- `screens/07-final-review.json` — SCR-REV-001
- `screens/08-reader.json` — SCR-RDR-001
- `screens/09-feed.json` — SCR-FED-001（Public OFF。将来候補の構造比較専用）
- `screens/10-profile.json` — SCR-PRF-001（最小範囲TBDの候補）
- `screens/11-navigation.json` — SCR-NAV-001（Gesture / hierarchy検討箱）
- `screens/12-platform-admin.json` — SCR-ADM-001（visual detail TBDの候補）

## Important boundaries

- 色、spacing、radius、fontは最終Brand Decisionではありません。既存M1 prototype値とcode-native mock値だけを暫定利用しています。
- UI Bridge v0.1はInter Regular / Boldを使いますが、7bamの日本語・欧文fontはTBDです。
- Gradient、Noise、画像、SVG、prototype interactionはv0.1の対象外です。
- JSON内のPhoto / ZINE / Assetはplaceholderで、実Dataや個人情報ではありません。
- Public、Video、Photo cutout、他作者Sticker reuse、Group削除・Member除外は既存Gateを維持します。
- Vision Cutout prototypeは内部技術測定画面なので、このProduct UI design setには含めません。

## Designer handoff

各案で次を比較してください。

- 情報優先順位
- 余白と密度
- 日本語の読みやすさ
- 小画面とsafe area
- Loading / Empty / Error / Read-onlyの理解しやすさ
- 色以外で状態が分かるか
- 主要操作が44×44相当以上にできるか

選定案はUI BridgeのExport JSONで戻し、実装前に人間のVisual acceptanceを行います。
