# M5 Production Two-Object Handoff Decision Brief

**Status:** APPROVED INPUT / RECORDED AS DEC-031 / NOT SOURCE OF TRUTH
**Prepared:** 2026-08-01
**Approved:** 2026-08-03 by Product Owner
**Scope:** M5-VP-04dで確認したproduction handoff blocker
**Canonical authority:** [Decisions and Change Control](../00-governance/decisions-and-changes.md)、[Media lifecycle](../03-architecture/media-publication-lifecycle.md)、[Project State](PROJECT_STATE.md)

## Outcome needed

端末で作ったprocessed Clipと選択済みThumbnailを、いつまで端末内に保持し、どの順番でServer発行jobと結び、両方を安全にUpload・検査・cleanupするかを決める。

この文書は選択肢を整理したdecision inputである。Product Ownerは2026-08-03に推奨5項目を承認し、正式な判断は[DEC-031](../00-governance/decisions-and-changes.md)へ記録した。code、schema、Upload、Storage、Server runtimeへ進む権限をこの文書単独で与えない。

## Why a decision is required

現在の3つのlocal contractは、意図的に直接つながっていない。

- `M5-VP-02a`は、端末に残っているprocessed Clipの`localUri`を要求する。
- `M5-VP-03a`は測定専用であり、測定後にClipとThumbnailを削除する。URIとSHA-256を返さず、`uploadAllowed: false`で終わる。
- `M5-VP-04c`は、Server発行の2つのobject keyと、Clip / Thumbnailそれぞれのprovisional SHA-256・bytesを要求する。
- DAT-010〜012はAsset、UploadAttempt、ProcessingJobの存在だけを定めており、2つのobjectをどう所有・結合するかは未確定。

この差を単純なadapterで埋めると、測定専用fileをUpload用に流用したり、片方だけ残したり、未承認のDB構造を作る危険がある。

## Recommended combined decision

### 1. Measurementとproduction preparationを分離する

- `M5-VP-03a`は今後もcleanup-firstの測定専用harnessとして維持する。
- 実際の投稿用には、将来別のproduction preparation boundaryを作る。
- production boundaryはprocessed Clipと選択済みThumbnailを、1つのjob専用app-private staging directoryへ生成する。
- original long Videoはこのstagingへcopyせず、Serverへ送らない。

### 2. Local stagingの保持期間

- 両fileはUpload完了確認までだけ端末内に保持する。
- Userがdiscardした場合は直ちに両fileを削除する。
- processing / hashing / Server job発行 / Uploadの失敗時も、片方だけを残さず一組として扱う。
- App終了や通信切断に備え、最小限のlocal manifestだけを保持してforeground復帰時に照合する。
- 自動background Uploadは初期βへ入れず、foregroundでUserが再試行する。
- stagingの最大保持は24時間を候補とし、期限到達時は両fileを端末から冪等削除する。

24時間は既存のquarantine orphan上限と揃えるための推奨値であり、Product Owner承認前は確定値ではない。

### 3. HashとServer jobの順序

推奨順序：

1. 端末でClipとThumbnailをproduction stagingへ生成する。
2. 端末で両fileのbytesとSHA-256を計算する。
3. SHA-256・bytesをprovisional claimとして認証済みServer orchestrationへ送る。
4. Serverが1つのjob、2つのopaque object key、1つのidempotency scopeを発行する。
5. Clientは発行済みkeyへClipとThumbnailをUploadする。
6. 両UploadのStorage receiptをServerが確認する。
7. 端末は両receipt確認後にlocal stagingを削除する。
8. isolated workerがStorage bytesからSHA-256・bytesとmedia内容を独立再計算する。
9. 両方の合格後だけ論理昇格する。失敗時は一組としてquarantine cleanupする。

Client hashは送信前の破損検知とjob bindingに使うが、合格の権威にはしない。

### 4. Data ownership

推奨：

- processed Clipを1つのVideo Asset aggregateのprimary objectとする。
- selected Thumbnailを同じAsset aggregateに属するimmutable derivative objectとする。
- ProcessingJobはこのVideo Asset aggregateを所有し、ClipとThumbnailの両object identityを同じjobで追跡する。
- UploadAttemptはactor、operation、Server発行idempotency scope、ProcessingJobを結び、両objectのUpload状態を持つ。
- Postは両objectの検査・論理昇格が完了するまで作成しない。

この選択は「2つの独立Asset row」にする案より、ClipとThumbnailが別々にREADYになる事故を防ぎやすい。

## Alternatives

### Option B: ClipとThumbnailを別々のAssetにする

利点：

- objectごとの状態が単純。

欠点：

- 片方だけREADYになる中間状態が増える。
- Post、cleanup、retry、参照保持を常に2 Assetへ適用する必要がある。
- βに対してschemaとtransactionが重い。

### Option C: worker検査後にThumbnailを再生成する

採用不可：

- Userが選んだThumbnailを別物へ変える。
- DEC-030の「選択済みThumbnailを別immutable objectとして保持する」境界と矛盾する。

### Option D: 測定harnessの出力をそのままUploadする

採用不可：

- `M5-VP-03a`のcleanup-first、measurement-only、`uploadAllowed: false`境界を壊す。
- 実機測定とproduction責務が混ざる。

## Approved decision

Product Ownerは2026-08-03に次の5点を一括承認した。

1. measurement harnessとproduction preparationを分離する。
2. local stagingは両Upload receipt確認まで保持し、discard時は即時、未完了時は最大24時間で一体cleanupする。
3. foreground User retryをβ基準とし、自動background Uploadを導入しない。
4. Clientが両fileのprovisional SHA-256・bytesを計算してからServer jobを取得する。
5. Clipをprimary object、Thumbnailをimmutable derivativeとする1つのVideo Asset aggregateを採用する。

承認後も、provider、account、Secret、費用、実Storage、migration、Upload実行、worker runtime、deployは別承認まで開始しない。

## Next allowed local work

次の最小作業は`M5-VP-04e`として、dependency-freeなproduction handoff state contractとnegative testのCodex CLI指示文を作ること。Upload、Storage、schema / migration、Server、worker、provider、Secret、account、cost、deploy、measurement harness wiringは範囲外。
