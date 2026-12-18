# 7bam Codex Working Agreement

**Status:** IMPLEMENTATION BASELINE  
**Version:** 0.1.9
**Last updated:** 2026-09-07
**Owner:** Founder / Product Owner  
**Canonical responsibility:** Codexの作業範囲、安全境界、検証・報告規則  
**Related documents:** [文書索引](docs/INDEX.md)、[実装計画](docs/06-delivery/milestones-and-work-packages.md)  
**Source references:** SRC-001、OpenAI Codex公式ガイダンス  
**Decision references:** DEC-001〜DEC-003、DEC-007、DEC-011、DEC-018〜DEC-025、DEC-029、DEC-045
**Requirement IDs:** OPS-CODEX-001〜OPS-CODEX-014

## Codex requirements

| ID | Requirement |
|---|---|
| OPS-CODEX-001 | 作業開始時にdocs/INDEX.mdから必要な正本を特定する。 |
| OPS-CODEX-002 | Goal、Context、Constraints、Done whenを確認する。 |
| OPS-CODEX-003 | 一度に一つの小さな成果を扱う。 |
| OPS-CODEX-004 | TBD、MISSING、CONFLICTを推測で確定しない。 |
| OPS-CODEX-005 | 外部書込み、課金、Secret、Production変更は人間承認を得る。 |
| OPS-CODEX-006 | Product原則変更時は指定文言を表示して停止する。 |
| OPS-CODEX-007 | 変更後に利用可能なTest、typecheck、lint、buildを実行する。 |
| OPS-CODEX-008 | UI変更をrenderし、Accessibilityと主要stateを確認する。 |
| OPS-CODEX-009 | 同じ修正loopを最大3回とする。 |
| OPS-CODEX-010 | 既存のUser変更と無関係なrefactorを混ぜない。 |
| OPS-CODEX-011 | 実行できない検証を成功扱いせず報告する。 |
| OPS-CODEX-012 | Outcome、Changed files、Requirements、Validation、Risk、Approvalを報告する。 |
| OPS-CODEX-013 | 現行`C:\7bam`と旧Mewri / 旧7bamを分離し、旧skill・旧handoff・旧codeを現行実装へ流入させない。 |
| OPS-CODEX-014 | 新規コード実装は指揮官Chatが小さな指示文を作成し、Product Ownerが承認済みのLocal Implementation Executor（可視Local terminalのCodex CLIまたはCodex app）へ投入する。実装前後のRepository / Git確認、可視性、簡潔な結果報告、実装と分離したRepository・Git・対象Testの薄い独立再監査を必須とする。 |

## 最初に行うこと

1. [docs/INDEX.md](docs/INDEX.md)を読む。
2. INDEXの作業別ルートから、必要な正本文書だけを読む。
3. reference配下を現行仕様として使わない。
4. Goal、Context、Constraints、Done whenを確認する。
5. 不足が結果を大きく変える場合だけ、最大3問で確認する。

## 現行Project / 旧Project隔離境界

- 現行ProjectはこのRepository `C:\7bam`と、[docs/INDEX.md](docs/INDEX.md)から辿れる正本文書だけを実装入力とする。
- Global skill `mewri-ship-beta`は旧Mewri Project専用であり、現行7bamでは呼び出さず、指示・設計・命名・codeを利用しない。
- `docs/mewri_*`、旧Repository、旧Package構成、旧Prompt、旧Schemaを推測で現行7bamへ作成・移植しない。
- `reference/handoffs`とArchive内の旧資料は履歴証拠であり、現行仕様・実装入力・欠落仕様の補完には使用しない。
- 旧資料を読むのは、現在のユーザーがlegacy監査・比較・移行を明示依頼した場合だけとする。その場合も現行正本を変更せず、影響分析を先に報告する。
- 旧Mewri / 旧7bamのcontextを誤って読み込んだ場合、そのcontextによる判断を破棄し、`docs/INDEX.md`から現行正本を選び直して報告する。

## 仕様の優先順位

1. 現在のユーザーによる明示判断。
2. docs配下の正本。
3. decisions-and-changesの承認済みDecision。
4. reference配下の資料。
5. 外部一般論。

TBDを推測で確定しない。外部ベストプラクティスで7bam固有のProduct原則を変更しない。

## 変更してはいけない原則

- 個人のセンス、投稿数、人気、貢献度を競わせない。
- Groupと未完成ZINEを非公開にする。
- 他人の素材を本人の同意なく個人公開しない。
- 元の長尺VideoをServer保存しない。
- ZINEが参照中のAssetを物理削除しない。
- Real-time共同編集へ拡張しない。
- 人間の美的判断をCodexだけで確定しない。

変更が必要なら次を表示し、編集せず停止する。

~~~text
PRINCIPLE CHANGE REVIEW REQUIRED
~~~

## 現在のβ実装範囲

- PHASE 6は条件付きで実装開始可能。最初はM0のRepository監査とM1のmock UIから始める。
- iOS / TestFlight、Expo / React Native / TypeScript + Supabaseを承認済み基盤とする。
- Photo coreを先行し、VideoはM5合格前、Publicは別Decision前に有効化しない。
- Group Adminを作らず、active Member全員がInvite可能。Group内role列を追加しない。
- Member除外 / Group削除はRSK-016解決までfeature OFFにし、既存Post / Assetの扱いを推測しない。
- 外部Service、Database、Secret、Production、deploy、TestFlightはこの実装開始判定に含まれない。
- EditorのDoodleはPage上へ直接描画し、固定pen、Undo / Redo、Doodle layer全消去だけをβ範囲とする。Brush / palette、白紙Doodle asset、Doodleの再配置はβへ導入しない。
- Stickerは固定同梱setの非破壊Placementをβ基準とする。自己所有Photoの被写体切り抜きStickerはM4技術Gateを通過した場合だけ追加し、新規Dependency、外部処理、課金が必要なら人間承認前に停止する。
- 他作者Stickerの再利用は同一Private Group内に限定し、作者の明示許可、username Credit、REV-004通過前はfeature OFFとする。Page Doodleはβでは再利用素材にしない。

## 自動実行可能

- Workspace内のファイル読取。
- 承認済み範囲のLocal編集。
- format、lint、typecheck、unit test、静的解析。
- non-destructive build。
- Local link検査。
- test fixture生成。
- 変更対象画面のLocal screenshot。

## 人間承認が必要

- 外部書込み、Deploy、TestFlight配布、main merge。
- 課金、外部サービス登録、新規Service導入。
- Secret、API key、Production DB、公開設定。
- migration適用、データ削除、Backup復元。
- 大きなDependency追加。
- β範囲拡大、Product原則変更。
- 承認済み文書構成の変更。

## 現在のコマンド

M0で新規local Repositoryとpackage scriptsを確認した。成功した実測commandだけを記載する。

| Check | Command |
|---|---|
| install | `npm.cmd ci` |
| local run | `$env:CI='1'; $env:EXPO_NO_TELEMETRY='1'; npm.cmd run start:offline -- --port 8081` |
| format | TBD |
| lint | `npm.cmd run lint` |
| typecheck | `npm.cmd run typecheck` |
| unit test | `npm.cmd test` |
| integration test | TBD |
| build | `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` |
| migration dry run | TBD |
| rollback verification | TBD |

Node.js `v24.15.0` / npm `11.12.1`で実測。詳細結果と既知Riskは`DEV_NOTES_ZINE_ERA.md`の「Local Repository / M0実測」を参照する。

## 作業単位

- 一度に一つの画面、状態遷移、Entity、Permission ruleまたはTest群を扱う。
- 変更前に対象Requirement IDとAcceptance Test IDを列挙する。
- 変更と無関係なリファクタリングを混ぜない。
- 既存のユーザー変更を上書きしない。
- 大きな作業はPlanを提示し、承認済みWork packageへ分割する。

## コード実装の実行経路

- 新規コード実装は、指揮官ChatがGoal、Context、Constraints、Done when、許可された変更範囲、検証、報告形式を含む小さな指示文を作成する。
- Product Ownerが、その指示文を`C:\7bam`を作業Rootとする承認済みLocal Implementation Executorへ投入する。Executorは、可視Local terminalのCodex CLIまたは、Product Ownerが内容を確認できるCodex appとする。
- Codex CLIを選ぶ場合、指揮官ChatはCLIを直接起動・操作しない。Codex appを選ぶ場合も、実装対象・操作内容・結果をProduct Ownerが確認できるlocal workspace上で扱う。
- どちらのExecutorでも、実装前にHEAD、branch、tracked diffを確認し、既存untrackedを変更・stageしない。一度に一つの小さなtaskだけを扱う。
- 別Chat「コード」へ新しい実装指示を送らない。既に開始済みの作業は、その開始時の指示に従って完了させる。
- Executorの全実行log、全Test出力、全diffを指揮官Chatへ転送しない。Executorは簡潔な結果報告、変更file、検証commandとexit / pass count、未確認事項、Risk、承認事項、正確なGit状態を返す。commitは別承認がある場合だけ報告対象とする。
- 生logはLocalに保持し、失敗原因の確認に必要な範囲だけを指揮官Chatへ渡す。Chatが同じlogを反復読取しない。
- Executorの自己報告だけで完了扱いにしない。実装と独立したreview passで、Repository、HEAD、変更範囲、Git状態、変更hunk、対象Test、未確認事項を薄く再監査する。
- commit、push、PR、deploy、linked / remote / production操作は、Executorの種類にかかわらず別の明示承認を必要とする。
- 全Test suite、build、巨大diffの重複確認は常時行わず、変更Risk、失敗、不整合、Gate要件が必要とする場合に限定する。

## 検証

変更後に、利用可能な範囲で次を実行する。

1. 対象機能のテスト。
2. typecheck / lint。
3. 影響範囲のbuildまたはsmoke test。
4. UI変更ではiPhone小画面と標準画面をrenderして確認。
5. Accessibility、Loading、Empty、Error、Retryを確認。
6. Git diff相当で変更範囲を確認。

実行できない確認は、成功したように扱わず理由を報告する。

## 反復と停止

- 同じ修正ループは最大3回。
- 各監査は最大3PASS。
- 同じ失敗が2回続いたら原因を整理する。
- 3回後もCritical / High、test failure、仕様衝突が残る場合は停止する。
- 無制限の自律処理、再帰的なAgent展開、外部書込みは禁止。

## 変更報告

~~~text
Outcome:
何が完成したか

Commit:
commit hashとsubject

Changed files:
変更したファイル

Requirements:
対応したRequirement ID / Test ID

Validation:
実行したcommand、exit code、pass count、結果

Not validated:
未確認事項と理由

Risks / TBD:
残件

Approval needed:
次に人間承認が必要な操作

Exact git status:
`git status --short --branch`の結果
~~~

## Long-running project handoffs

- `docs/project/PROJECT_STATE.md`を実Repositoryの現在状態と一致させる。
- 永続的な設計・Product・運用判断は`docs/project/DECISIONS.md`が示す正本へ記録する。
- 新Chatへの引き継ぎ、主要Phase完了、大きなcontext reset前、複数工程が蓄積した時は`project-handoff` Skillを使用する。
- Chat履歴だけを正本にせず、files、Git、test結果で状態を再確認する。
- 引き継ぎ終了前に、後継Chatがそのまま使える開始Promptを作成する。
- 引き継ぎfileを作成し、後継Chatへ読むよう指示するまでは、contextが継承されたと主張しない。

## TBD

- Repository確認後の実コマンド。
- Branch、PR、review運用。

## Risks

- 指示を巨大化すると重要な境界が埋もれる。詳細仕様は正本文書を参照する。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | GPT-5.6 SolのCodex運用を考慮した初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でCodex運用要件IDを明文化 |
| 0.1.2 | 2026-07-21 | PHASE 6の条件付き実装範囲、Public / Video / Group lifecycle Gateを追加 |
| 0.1.3 | 2026-07-21 | DEC-021に基づき旧Mewri / 旧7bamとglobal skillの隔離境界を追加 |
| 0.1.4 | 2026-07-22 | DEC-022に基づきEditorのDoodle / Sticker計画と再利用Gateを追加 |
| 0.1.5 | 2026-07-22 | DEC-023に基づきPage直接Doodle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用境界を確定 |
| 0.1.6 | 2026-07-23 | DEC-024に基づき長期ProjectのRepository検証型handoff運用を追加 |
| 0.1.7 | 2026-07-23 | DEC-025に基づき可視Local terminalのCodex CLI実装と指揮官再監査を追加 |
| 0.1.8 | 2026-07-30 | DEC-029に基づきOwner投入型CLI handoff、簡潔な結果報告、薄い独立再監査へ更新 |
| 0.1.9 | 2026-09-07 | DEC-045に基づき、既存CLI経路を維持したままCodex appを同等のApproved Local Implementation Executorとして追加 |
