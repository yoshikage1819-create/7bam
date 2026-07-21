# Source Register

**Status:** DRAFT  
**Version:** 0.1.1  
**Last updated:** 2026-07-21  
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 過去資料の出典・時系列・非正本性  
**Related documents:** [文書索引](../docs/INDEX.md)、[意思決定](../docs/00-governance/decisions-and-changes.md)  
**Source references:** SRC-001〜SRC-005  
**Decision references:** DEC-007  
**Requirement IDs:** なし

reference配下は監査証拠であり、実装仕様の正本ではありません。現行仕様はdocs配下だけで管理します。

## Source一覧

| ID | Source | Date / Version | Access | Authority | SHA-256 / Note |
|---|---|---|---|---|---|
| SRC-001 | [Master handoff v2](handoffs/7bam_master_handoff_complete_v2.md) | 2026-07-20 / 2.0 | 読取済み | 現行判断の主要資料。ただしそのまま正本ではない | b56867b30c69a619d928070a497509d74562ed00b81bd8c473913f25187ce1a0 |
| SRC-002 | [UI / Brand handoff（legacy）](handoffs/7bam_ui_brand_handoff_legacy.md) | 旧版 | 読取済み | Master Appendix Cと重複する旧資料。参考専用 | 65a9a90eb790d1b01ac85984c93a8a4dfd26aa69dd6b7d595b001913c1b6e830 |
| SRC-003 | [Today Theme仮サンプル](visuals/today-theme-sample.jpeg) | 2026-07提示 | 読取済み | 視覚参照。仕様正本ではない | 50767685de1cee5b9ada63d94b2fdef6bc3fcc90c44b74e5f9f30f3ec21d8929 |
| SRC-004 | あおいちゃんタスク作成（旧ブランド壁打ち） | 不明 | MISSING | 内容を推測しない | Project chatへアクセス不可 |
| SRC-005 | ブランド壁打ち2 | 不明 | MISSING | 内容を推測しない | Project chatへアクセス不可 |

## 時系列と優先順位

1. 2026-07-21以降のユーザー明示判断。
2. 本文書群の承認済みDecision。
3. 2026-07-20 Master handoff v2の統合本文。
4. Master Appendix B。
5. Master Appendix A。
6. Master Appendix C / 別添UI Brand handoff。
7. 仮画像・Prototype。

## 重複の扱い

SRC-002はSRC-001のAppendix Cと内容が重複しますが、今回添付された原文を`legacy`資料として隔離保存しています。実装仕様には使用せず、出典確認時だけ参照します。

## Today仮サンプル

画像にはピンク〜紫の質感背景、中央のDAY 1とTheme、残り時間、円形Camera、下矢印があります。現行テキスト仕様では単色＋固定Noise、塗りつぶしCamera CTA、下方向Contentなし、下矢印なしです。画像は雰囲気比較へ使用し、矛盾部分を自動採用しません。

## TBD

- SRC-004、SRC-005の原文が将来提供された場合の再監査。
- Repository、Slack、既存Prototypeへのアクセス。

## Risks

- 古いAppendixを現行仕様として再導入する危険。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Source register初稿 |
| 0.1.1 | 2026-07-21 | 添付UI / Brand handoffの隔離保存先と非正本性を明記 |
