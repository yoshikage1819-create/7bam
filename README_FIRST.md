# C:\7bam セットアップ案内

このフォルダは、7bamの実装を始めるための整理済みプロジェクトルートです。

## 最初に読む順番

1. `README.md` — プロジェクトの現在地と実装開始条件
2. `AGENTS.md` — Codexの作業範囲と停止条件
3. `docs/INDEX.md` — 作業別の正本文書案内
4. `docs/00-governance/open-items-risks-review.md` — 未決事項と機能OFF条件

## 仕様の優先順位

1. 現在のユーザーによる明示判断
2. `docs`配下の正本文書
3. `docs/00-governance/decisions-and-changes.md`の承認済みDecision
4. `reference`配下の過去資料

`reference/handoffs/7bam_ui_brand_handoff_legacy.md`はUI・ブランド検討の参考資料です。現行仕様と衝突する記述があるため、実装の正本としては使用しません。特にPublic ZINEは初期βではOFFです。

## 旧Projectとの分離

- 現行Projectはこの`C:\7bam` Repositoryであり、旧Mewri / 旧7bamとは別Projectです。
- Global skill `mewri-ship-beta`は旧Project専用です。現行7bamでは使用しません。
- 旧Projectのskill、handoff、code、Package構成、Schema、Promptを現行7bamへ統合・移植しません。
- `reference`と`archive`の旧資料は履歴証拠です。現在のユーザーがlegacy監査・比較・移行を明示依頼した場合だけ参照します。
- 通常作業では`AGENTS.md`と`docs/INDEX.md`から現行正本だけを選びます。

## 次に行う作業

配布Baselineでの最初の作業は`M0：実Repositoryの非破壊監査`です。配布時点のセットにはアプリ本体のRepositoryは含まれていませんでした。

M0では、Git状態、Repository構成、技術・依存関係、実行可能なlint・typecheck・test・build、仕様との衝突、M1開始Blockerを読み取り中心で確認します。

2026-07-21のlocal M0で`C:\7bam`をGit Repositoryとして初期化し、Expo + React Native + TypeScriptの最小shell、lockfile、検証scriptを追加しました。実測commandと残存Riskは`DEV_NOTES_ZINE_ERA.md`の「Local Repository / M0実測」を参照してください。初回commit前の次Taskは、M1の`Mock Expo shell + Today投稿前screen`です。

## 実装開始時の禁止事項

- Public、Video、Member除外、Group削除をGate前に有効化しない
- 外部Service、課金、Secret、Database、migration、deploy、TestFlightを無断で操作しない
- `TBD`、`MISSING`、`CONFLICT`を推測で確定しない
- `reference`配下の資料で`docs`配下の正本を上書きしない

## Archive

`archive/baselines/7bam_beta_docs_phase6_v0.1.5.zip`は監査済みPHASE 6文書の復旧用コピーです。通常作業では展開済みの`README.md`、`AGENTS.md`、`docs`、`reference`を使用します。
