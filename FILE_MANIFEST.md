# File Manifest

## 保存対象

| Path | 用途 | 扱い |
|---|---|---|
| `README_FIRST.md` | Windows配置と開始手順 | 最初に確認 |
| `README.md` | 人間向け実装Baseline入口 | 現行 |
| `AGENTS.md` | Codex作業規則 | 現行 |
| `docs/` | Product・Design・Architecture・Test・Operations・Deliveryの正本 | 最優先 |
| `reference/` | 過去の引き継ぎと視覚資料 | 参考のみ |
| `archive/baselines/7bam_beta_docs_phase6_v0.1.5.zip` | 最終Baselineの復旧用ZIP | 保管 |

## 追加した参考資料

- `reference/handoffs/7bam_ui_brand_handoff_legacy.md`
  - 添付されたUI・ブランド壁打ち資料の原文コピー
  - Public ZINEなど一部が現行PHASE 6仕様と衝突するため、`legacy`として隔離

## 配布Baselineで意図的に含めていないもの

- PHASE 4およびPHASE 5の旧版ZIP
- アプリ本体のRepository（配布時点）
- Secret、API key、環境変数、Productionデータ
- 外部Serviceの設定ファイル

旧版ZIPは履歴参照には使えますが、実装時の取り違えを避けるため、この作業用フォルダには入れていません。

## Local M0で追加したもの

2026-07-21に、既存の文書・reference・archiveを保持したまま、`C:\7bam`をlocal Git Repositoryとして初期化し、Repository直下へ次を追加しました。

- Expo + React Native + TypeScriptの最小app shell
- `package.json` / `package-lock.json`
- lint / typecheck / unit smoke test / iOS bundle scripts
- `.gitignore`、ESLint設定、local smoke test

Expo Router、Auth、Supabase、Database、Storage、Secret、Public、Videoは追加していません。実測結果は`README.md`を参照してください。

## Baseline checksum

`7bam_beta_docs_phase6_v0.1.5.zip`

SHA-256: `37bfb0d594a3993bb9cda303e19d8ef77e8378795e8b85e846ad021d882973dd`
