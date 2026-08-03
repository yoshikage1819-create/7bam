# TST-033 Solo Owner Boundary Decision Brief

**Status:** APPROVED INPUT / RECORDED AS DEC-033 / NOT SOURCE OF TRUTH
**Prepared:** 2026-08-03
**Approved:** 2026-08-03、Product Ownerが「4件すべて推奨案を承認する」と一括承認
**Scope:** TST-033のSolo Workspace、Solo Post、Solo ZINE、Solo Assetに対するPrivacy境界
**Requirement references:** SCP-007、SCR-SOLO-001、DAT-007、DAT-009〜010、DAT-013、DAT-021、PER-019、SEC-002〜003、SEC-014、TST-033
**Canonical authority:** [Product / Scope / Terms](../00-governance/product-scope-terms.md)、[Decisions / Changes](../00-governance/decisions-and-changes.md)、[Open items / Risks](../00-governance/open-items-risks-review.md)、[Flows / States](../01-experience/flows-and-states.md)、[Screens](../01-experience/screens.md)、[Data model](../03-architecture/data-model.md)、[Access / Privacy / Security](../03-architecture/access-privacy-security.md)、[Acceptance / Traceability](../04-verification/acceptance-accessibility-traceability.md)、[Delivery](../06-delivery/milestones-and-work-packages.md)、[Project State](PROJECT_STATE.md)
**Formal decision authority:** [DEC-033](../00-governance/decisions-and-changes.md)。本briefは判断履歴であり正本ではない。

## Outcome recorded

Product Ownerは2026-08-03に「4件すべて推奨案を承認する」と回答し、次の4件を一括承認した。

1. Solo ownerを判断するために信頼する証拠
2. readとwriteを分ける方法
3. 拒否時に返す共通結果
4. accessを許可する最小lifecycle状態

承認内容はDEC-033として正本文書へ記録された。正式な権威はDEC-033であり、本briefは承認入力と判断履歴に限る。

## Non-technical summary

承認前の正本には「自分のSoloだけを見たり変更したりできる」と書かれていたが、実装が安全に判断するための次の説明が足りなかった。

- そのPostやZINEが、本当に誰のSoloに属するかを何で確かめるか。
- 「見る」と「作る・直す・取り除く」を同じ権限にしてよいか。
- 他人のIDを試されたとき、存在するかどうかを漏らさず何を返すか。
- Soloが削除済みなど不明な状態でも許可してよいか。

たとえると、「本人だけ入室可能」は決まっているが、どの名簿を正しいものとして使うか、閲覧用と作業用の鍵を分けるか、入れない人への案内をどう統一するかが未決定である。ここを実装者が推測すると、別UserのPrivate作品が見えるRiskがある。

## Confirmed facts

- Solo Workspaceは、一人で投稿・編集・完成する制作単位として`PROVISIONAL`である。
- Solo owner本人だけが自分のSoloをread / writeでき、別UserのSoloは禁止する。
- TST-033は、User AがUser BのSolo Workspace、Post、ZINE、Assetをread / writeできないことを要求する。
- Data modelにはSoloWorkspace、Post、Asset、ZINE、AssetReferenceの論理Entityがあり、物理schemaは候補段階である。
- object ID差替え、Private Storage URL露出、feature flagによる権限代替はSecurity上のRiskである。
- PublicとVideoはOFFである。M2とM5は未合格、M4-DS-04はHOLD/unpassed、M4-DS-05は未開始である。

## DEC-033後も未確定

- SoloのPublic、Free、Primary Theme、Group移行、Asset共有。
- TST-034のSolo Completion rule。
- 物理table / field、SQL、schema、migration、RLS policy、HTTP status、TypeScript field名、Server実装。

DEC-032はPrivate Group用の判断である。このbriefの推奨案は、DEC-032をSoloへ自動適用したものではなく、Solo固有の新しい提案である。

## Why the decision was required

読み取り専用preflightの結論は`CANONICAL DECISION REQUIRED`だった。

承認前のPER-019とTST-033は「誰を拒否するか」という結果を示していたが、「何を権威ある証拠として判定するか」と「拒否時に何を返すか」を定義していなかった。Data modelにも`solo_id`や`owner_id`の候補はあったが、候補fieldだけでaccessを許可してよいとは確定していなかった。

この状態でlocal contractを作ると、実装者が次のいずれかを推測することになった。

- `author_id`や`assets.owner_id`だけで許可する。
- readとすべてのwriteを一つの万能権限にする。
- unauthorizedとresource不存在で違う結果を返す。
- unknownなlifecycle状態を暗黙に許可する。

いずれもPrivacy境界を変えるため、先にProduct Owner判断が必要である。

## Decision 1: 権威あるSolo owner証拠

### 推奨案

- 論理上のSoloWorkspaceに、権威あるowner identityを持たせる。
- Solo Postは、要求されたPostからそのSoloWorkspaceへのrelationをたどり、ownerを解決する。
- Solo ZINEは、要求されたZINEからそのSoloWorkspaceへのrelationをたどり、ownerを解決する。
- Solo Assetは、要求されたPost、またはZINE / Page / Placement / AssetReferenceから続くprivate parent contextを通じてSoloWorkspaceへ到達できる場合だけ判定する。
- bare Asset ID、object key、`assets.owner_id`、author IDだけでは許可しない。
- 同じAssetへの別参照が別Workspaceにあっても、現在要求されたparent contextの権限を広げない。

これは論理authorization evidenceの提案であり、table名、field名、SQL schema、migrationを確定しない。

### 代替案

各Post、ZINE、Assetにあるowner / author相当のidentityだけで本人確認する。

### 利点

- requested contextから同じSoloWorkspaceへ解決するため、別Workspaceの参照や差し替えIDによる権限拡張を防ぎやすい。
- Assetの作成者と、現在そのAssetを使っているPrivate制作contextを混同しない。

### Risk

- 将来のData modelで権威あるrelationを取得できない場合、追加のcanonical判断が必要になる。
- parent pathが途中で欠けた場合は、安全のため正しいownerでも拒否される。

### 承認後も未確定

物理table / field、join方法、query、index、SQL、schema、migration、Server evidence取得方法。

## Decision 2: readとwriteの分離

### 推奨案

- readとwriteを別operationとして判定し、`write`を曖昧な万能権限として扱わない。
- readは既存resourceを権威あるSoloWorkspaceへ解決し、そのowner本人だけ許可する。
- createはactorが対象SoloWorkspaceのownerで、新規resourceをそのWorkspaceへ固定できる場合だけ許可する。
- updateと通常表示からのremoveは、既存resourceを対象SoloWorkspaceへ再解決し、owner本人だけ許可する。
- removeは通常表示からの除外までとし、物理削除を意味しない。
- Completion、Public、Group移行、Asset共有、物理削除、retention処理は除外する。

### 代替案

read / create / update / removeを一つの`write`またはowner権限だけで判定する。

### 利点

- 閲覧、作成、既存resource変更の前提を混同しない。
- 後からCompletionや物理削除を追加するとき、TST-033のPrivacy判断を不用意に拡張しにくい。

### Risk

- operationごとに証拠が不足した場合はfail-closedとなり、機能追加時に別判断が必要になる。
- 「通常表示からのremove」と保持・物理削除を実装で混同しないReviewが必要になる。

### 承認後も未確定

具体的なmutation、更新可能field、revision / conflict、quota、daily gate、remove後の保持、物理削除、Completion。

## Decision 3: 共通denial

### 推奨案

- unauthenticated、別User、resource不存在、object ID差替え、owner証拠不足、unknown inputを、同じmetadata-freeな`NOT_FOUND`へ写像する。
- denialへresource内容・種別、target ID、Solo ID、owner ID、actor ID、lifecycle状態、拒否理由、存在確認情報を含めない。
- 同じ入力には同じ結果を返し、「存在するが権限がない」と「存在しない」を外部から区別させない。
- HTTP status、TypeScript field名、Server実装は後続判断へ委ねる。

### 代替案

unauthorized、resource不存在、invalid inputごとに異なるcodeや理由を返す。

### 利点

- 他人がIDを差し替えても、Private Soloやresourceの存在を推測しにくい。
- invalid inputも同じ境界へ閉じるため、例外や詳細Errorからの情報漏えいを減らせる。

### Risk

- User向けErrorだけでは原因を診断しにくい。内部観測が必要な場合も、Private metadataを外部結果へ混ぜない別設計が必要になる。

### 承認後も未確定

HTTP status、TypeScript result field、内部log / audit、Server handler、UI文言。

## Decision 4: 最小lifecycle境界

### 推奨案

- SoloWorkspaceのaccess許可状態は、正確に`active`の場合だけとする。
- missing、unknown、inactive、deleted、archived、その他すべてをfail-closedで拒否する。
- 今回は完全なlifecycle vocabulary、状態遷移、復旧期間、soft delete、物理削除を確定しない。
- TST-034のSolo Completion ruleを確定しない。

`active`は論理authorization evidenceとしての提案であり、DB enumやfield名を決めるものではない。

### 代替案

明示的に削除済みでなければ許可し、unknownや未定義状態もownerなら通す。

### 利点

- 将来新しい状態が追加されても、自動的にPrivate accessが広がらない。
- 削除・Archive・障害中など、意味が未確定な状態を安全側へ閉じられる。

### Risk

- 正しいresourceでも`active`証拠が欠けると拒否される。
- `active`から外れる条件を決めるには、後続のlifecycle判断が必要になる。

### 承認後も未確定

完全な状態一覧、状態遷移、Archive表示、復旧、soft delete、retention、物理削除、TST-034 Completion。

## Alternatives and trade-offs

| 判断 | 推奨案 | 主な代替案 | Trade-off |
|---|---|---|---|
| 1 | requested parent contextからSoloWorkspace ownerを解決 | resource自身のowner / authorだけを見る | 推奨案は厳密だが、権威あるrelationが欠けると拒否する |
| 2 | read / create / update / removeを分離 | ownerなら一つのwriteで許可 | 推奨案は範囲が明確だが、operation追加ごとにReviewが必要 |
| 3 | 全拒否をmetadata-freeな`NOT_FOUND`へ統一 | 原因別Error | 推奨案は存在を隠せるが、外部結果だけでは診断しにくい |
| 4 | 正確に`active`だけ許可 | deleted以外またはunknownも許可 | 推奨案はfail-closedだが、証拠不足でも拒否する |

## Explicit exclusions

- Solo Workspace全体の採用確定ではなく、TST-033のPrivacy境界だけを確定する。
- Public、Free、Primary Theme、Group移行、Asset共有はTBDのままとする。
- TST-034 Solo Completionは対象外とする。
- Completion、Public化、物理削除、retention、復旧を承認しない。
- actual Supabase、RLS、DB、Storage、schema、migration、Server、UI、networkを承認しない。
- table名、field名、HTTP mapping、TypeScript schema、RLS policyを確定しない。
- 正式Work package IDを作らない。
- M2は未合格、Public / VideoはOFF、M4-DS-04はHOLD/unpassed、M4-DS-05は未開始、M5は未合格のままとする。

## Approval scope

4件の承認内容はDEC-033と関連正本へ記録された。これにより、TST-033のdependency-free local authorization contractとnegative testsだけを、別の小さな作業として提案できる。

この承認と記録だけでは、コード実装、actual Supabase / RLS、schema / migration、Server、Storage、UI、外部通信、Public有効化を開始できない。

## Approval record

2026-08-03、Product Ownerは次の文言で4推奨案を一括承認した。

~~~text
4件すべて推奨案を承認する
~~~

正式な権威はDEC-033である。
