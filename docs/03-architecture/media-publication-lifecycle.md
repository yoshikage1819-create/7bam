# Media, Publication, Deletion, and Retention Lifecycle

**Status:** DRAFT  
**Version:** 0.1.9
**Last updated:** 2026-08-03
**Owner:** Product Owner / Technical / Privacy reviewer  
**Canonical responsibility:** Photo / Video処理、Asset参照、公開snapshot、削除・保持  
**Related documents:** [Flows](../01-experience/flows-and-states.md)、[Data model](data-model.md)、[Security](access-privacy-security.md)  
**Source references:** SRC-001、Expo / Supabase公式資料  
**Decision references:** DEC-003〜DEC-005、DEC-011〜DEC-012、DEC-015、DEC-018、DEC-022〜DEC-023、DEC-028、DEC-030〜DEC-031
**Requirement IDs:** MED-001〜MED-027、PRV-RET-001〜PRV-RET-010

## Media原則

| ID | Requirement |
|---|---|
| MED-001 | PhotoとVideoは個別評価せずZINE素材として扱う。 |
| MED-002 | Post recordとAsset保存実体を分離する。 |
| MED-003 | Placementは元Assetを変更しない。 |
| MED-004 | Post削除とAsset物理削除を分離する。 |
| MED-005 | ZINE参照中Assetを物理削除しない。 |
| MED-006 | Private AssetをPublic Readerへ直接公開しない。 |
| MED-007 | Original long VideoをServer保存しない。 |
| MED-008 | Videoはprocessed 1〜5秒Clipだけを正規Assetにする。 |
| MED-009 | Videoをloopさせない。 |
| MED-010 | RetryでAsset / Postを重複作成しない。 |
| MED-011 | Video Source選択は最大60秒とする。 |
| MED-012 | 1〜5秒はそのまま、5秒超は最大5秒区間を端末で選ぶ。 |
| MED-013 | processed Clipと選択済みdevice-generated Thumbnailだけをprivate quarantineへUploadしてから検証する。 |
| MED-014 | 実duration、MIME / signature、bytes、codecをServer境界で検証する。 |
| MED-015 | Today / Groupで自動再生するVideoは最大1本、初期mute、loopなし。 |
| MED-016 | Readerではsession最大1回、OS許可後の音声、Replay、Sound controlを提供する。 |
| MED-017 | Public snapshotは全Page生成成功後だけatomicに公開する。 |
| MED-018 | failed / discarded / orphan temporary mediaを承認済み期限でcleanupする。 |
| MED-019 | DoodleはPage revision内のPage-local drawing layerとして保存し、白紙Doodle AssetやDoodle Placementを作らない。 |
| MED-020 | Sticker sourceとPage Placementを分離し、Placement操作でsource内容を変更しない。固定同梱StickerとPhoto切り抜きStickerを識別する。 |
| MED-021 | 他作者Stickerの新規再利用は同一Private Group内の明示許可とusername Creditを必要とし、REV-004前は無効にする。参照中Sticker sourceを物理削除しない。 |
| MED-022 | Photo切り抜きStickerは自己所有Photoを入力とし、端末処理を第一候補とする。失敗時の外部Service自動fallbackを禁止し、TECH GATE通過時だけ有効化する。 |
| MED-023 | Video measurement harnessとproduction preparationを分離し、measurement outputをUploadへ流用しない。 |
| MED-024 | production preparationはprocessed Clipと選択済みThumbnailを一つのjob専用app-private stagingへ生成し、original long Videoをstagingへcopyしない。 |
| MED-025 | ClientはClip / Thumbnail両方のprovisional SHA-256・bytesを計算してから、認証済みServerへ二object job発行を要求する。 |
| MED-026 | local stagingは両Upload receipt確認後だけ削除し、discard時は即時、未完了時は最大24時間で両fileを一体cleanupする。 |
| MED-027 | 初期βのUpload retryはforegroundでUserが明示実行し、自動background Uploadを導入しない。 |

## Photo lifecycle

~~~text
selected
→ previewed
→ private_upload
→ verified
→ asset_ready
→ post_committed
→ available_for_zine
~~~

検証候補：

- MIME allowlist。
- file signature。
- size / pixel dimension。
- metadata除去方針。
- orientation。
- thumbnail。

EXIF位置情報を保持・公開しないことを推奨するが、具体処理はTBD。

## Video source / clip

CONFIRMED：

- Source選択は最大60秒。
- 1〜5秒ならそのまま候補。
- 5秒超なら最大5秒区間を選ぶ。
- Thumbnail位置を選ぶ。
- 端末で処理する。
- Uploadはprocessed Clipと選択済みdevice-generated Thumbnailだけ。
- Original sourceはAppの一時領域だけで扱い、Serverへ送らない。
- PostとZINEは同じClip Assetを参照。
- Loopなし。

Sourceが60秒超の場合のUI、OS picker側制限、選択拒否方法はM5 Spikeで確定する。

## Video pipeline

~~~text
device source
→ duration check
→ trim / compress
→ thumbnail
→ job-private production staging
→ provisional SHA-256 / bytes
→ authenticated server job issuance
→ private quarantine upload (Clip + Thumbnail)
→ both upload receipts
→ local staging cleanup
→ server media inspection
→ approved private asset promotion
→ post commit
~~~

Server inspectionの最低条件：

- 実durationが1〜5秒。
- 許可codec / container。
- MIMEと実file signatureが一致。
- bytes / resolutionが上限内。
- malware / malformed file対策の候補。
- thumbnailとvideoの対応。

Client metadataだけで合格させない。認証済みServer orchestrationがopaqueなquarantine object keyとidempotency scopeを発行し、ClientのSHA-256・bytes申告は暫定値としてだけ扱う。isolated workerは保存済みbytesからSHA-256・bytesを独立再計算し、その一致を権威あるevidenceとして検証する。object keyとevidenceへsource URI、filename、User / Group identifier、provider URLを含めない。Edge Functionはorchestrationだけを担当し、media parsing / inspectionはisolated workerへ分離する。worker provider、account、Secret、費用、実行環境はTBDであり、承認前に外部実装しない。

ClipとThumbnailは一つのquarantine jobで結ぶ別々のimmutable objectとする。両方が合格した場合だけ、各objectの同じprivate object key、SHA-256、bytesを維持し、move / copy / 再圧縮せず論理statusとAccessだけを正規private Assetへ昇格する。どちらかが不合格またはdiscardedなら一組として即時Accessを拒否して冪等な削除queueへ入れ、1時間以内に両方を削除する。30分間進捗がないjobはorphanとし、両objectのAccess拒否・削除queue投入後24時間以内に冪等削除する。両方の合格前、またはcleanup対象時はPost / READY Assetを作成しない。M5実機Spikeで端末codec / containerのallowlistを満たせない場合はVideo featureをOFFのままにする。

measurement harnessはcleanup-firstの測定専用責務を維持し、production Upload sourceにしない。将来のproduction preparationは一つのjob専用app-private staging directoryへprocessed Clipと選択済みThumbnailだけを生成し、original long Videoをcopyしない。Clientは両fileのprovisional SHA-256・bytesを計算してから認証済みServerへjob発行を要求する。初期βでは自動background Uploadを行わず、失敗や通信切断後の再試行はforegroundでUserが明示実行する。

local stagingは両Upload receiptをServerが確認するまでだけ保持し、確認後に両fileとlocal manifestを削除する。User discard時は即時、未完了jobは作成から最大24時間で両fileを一体として冪等cleanupする。片方だけの継続、片方だけの削除、Post先行作成を禁止する。App終了や通信切断に備えるlocal manifestはjob照合とcleanupに必要な最小情報だけを持ち、original source URIやfilenameを永続化しない。

## Storage classes

| Class | Visibility | Purpose |
|---|---|---|
| private-upload | private | Photoの検証前候補 |
| video-quarantine | private / worker only | processed Clip / Thumbnail検証前 |
| private-assets | RLS private | Group / Solo / ZINE制作 |
| public-derivatives | public snapshot policy | 承認済みPublic ZINEだけ |
| deletion-queue | worker only | 物理削除待ち |

Bucket名は実装時に確定する。公開bucketへPrivate originalを置かない。

## Playback

| Context | Autoplay | Sound | Loop | End |
|---|---|---|---|---|
| Today / Group grid | 最大表示率の1本を1回 | mute | none | thumbnail |
| Post Viewer | 1回 | mute | none | replay可能 |
| Reader | sessionで1回 | OS許可後ON | none | replay可能 |

Reduced Motion / Data Saverでは自動再生を停止し、Thumbnailと明示再生buttonを表示する。

## Post deletion

CONFIRMED：

- Today、Group、Profile、素材一覧から消す。
- 既存ZINE Placementを維持する。
- 参照中Assetを保持する。

~~~text
post visible
→ post hidden
→ references evaluated
  ├→ referenced → retained
  └→ unreferenced → retention wait → deletion queued → deleted
~~~

Userへは「投稿から削除」と「完成作品からも消去」が同じでないことを説明する必要がある。

## Asset reference

Reference type候補：

- DRAFT_ZINE_PLACEMENT。
- COMPLETED_ZINE_PLACEMENT。
- PUBLIC_SNAPSHOT_DERIVATIVE。
- INSPIRE_RELATION。

Draft referenceを削除した時点で他referenceがなければ、retention policyに従う。Completed / Public referenceは通常UserのPost削除で消さない。

## Public snapshot

初期クローズドβではPublic機能をFeature GateとServer permissionの両方で無効にし、Public derivativeを生成しない。βの進行状態を見て途中導入を検討できるが、DEC-011に従い別Decision、法務・Privacy・Security Review、Acceptance Test承認後だけ有効化する。

Publication前提：

1. ZINEがCompleted lockされている。
2. Public approvalが成立している。
3. source revisionが固定されている。
4. 公開可能なCredit / Media / textを検査する。
5. 公開専用Page dataとderivativeを生成する。
6. 全Page成功後にatomicにpublicへ切り替える。

途中生成物を公開しない。Snapshotはsource revisionに対しimmutableとし、変更時は新versionを生成する。

## Public takedown（途中導入する場合）

TBD / EXPERT REVIEW。

必要状態：

- requested。
- hidden immediately候補。
- reviewed。
- restored / permanently removed。

TakedownはPrivate production dataの自動削除を意味しない。

## Inspire / Sticker

Inspire：

- 明示操作のみ。
- 引用元はGroup。
- Original ZINE名を表示。
- βではrelation保存と表示だけ。

Doodle / Sticker：

- Doodleは現在Page上へ直接描き、Page revision内のdrawing layerとして扱う。白紙background、独立source Asset、Doodle Placementを作らない。
- βのDoodleは固定pen、Undo / Redo、layer全消去だけ。全消去はUndo可能なPage操作とする。
- Doodleの保存・復旧・Completed保持はPage revision lifecycleに従う。
- 固定同梱StickerはApp catalogのimmutable sourceから配置する。
- 自己所有Photoの被写体切り抜きStickerは、端末処理のTECH GATE通過時だけPrivate Sticker Assetとして作成できる。
- Source Photoと生成StickerはPrivateのまま扱い、処理失敗・取消し時のtemporary fileをcleanupする。
- StickerのMove / Scale / Rotate、z-orderはPlacementに保存する。
- Member作成Stickerは、作者が許可した同一Private GroupのMemberだけ新規再利用できる。
- Creditはusernameで保持し、固定同梱StickerにMember Creditを付けない。
- 作者以外のSticker source内容改変は禁止する。
- 他作者再利用は非商用とし、REV-004、Server permission、negative test通過前はOFFにする。
- 許可確認不能または取消し時は新規Placementをfail closedにする。
- 許可取消し後の既存Draft / Completed PlacementとCredit保持はM4再利用Gate前に確定する。

## Retention policy draft

| ID | Data | Trigger | Retention |
|---|---|---|---|
| PRV-RET-001 | failed temporary upload | failed / discarded | 即時Access拒否・削除queue投入、1時間以内に削除 |
| PRV-RET-002 | quarantine Clip / Thumbnail set | どちらかがfailed / discarded / jobに30分進捗なし | 両objectのAccessを即時拒否し、failed / discardedは1時間以内、orphanは24時間以内に一組として冪等削除 |
| PRV-RET-003 | hidden Post record | User delete | 即時非表示。30日間の復旧期間後、User contentを物理削除または最小Audit recordへ縮小 |
| PRV-RET-004 | unreferenced Asset | retention check | 削除起点から30日間復旧可能。その後approved deletion jobでPrimary Storageから物理削除 |
| PRV-RET-005 | Completed reference Asset | Post delete | ZINE参照中保持。最後の参照終了後にPRV-RET-004の30日期間を開始 |
| PRV-RET-006 | Public derivative | takedown | 初期βでは生成しない。途中導入前にhidden後の保持を別Decisionで確定 |
| PRV-RET-007 | encrypted Storage backup copy | 日次copy / Primary削除 | 各copyを30日保持。Primaryから30日後に削除されたAssetは、最終backup copy失効まで最大で追加30日残る。Appからread不可 |
| PRV-RET-008 | referenced Photo cutout Sticker source | Placement / Completed ZINE reference | 参照中保持。新規再利用許可の取消しと既存参照の保持を分離する |
| PRV-RET-009 | Page Doodle layer | Page revision / Completed ZINE reference | 現在・Completed revisionの一部として保持。独立Asset retentionを作らない |
| PRV-RET-010 | device production staging Clip / Thumbnail set | 両Upload receipt確認 / User discard / 作成から24時間未完了 | receipt確認後またはdiscard時は即時、未完了時は最大24時間で両fileとmanifestを一体として冪等削除 |

Original long VideoはServerへ保存しないため、Server retention対象に含めない。

DEC-012 / 018により、Primary Storageの復旧期間30日と、独立Backup copyの保持30日を分ける。削除起点から完全消去まで最大約60日になり得るため、法的例外、User説明、委託先をPrivacy / 法務Reviewで確認する。

## Cost abuse controls

- invite only。
- User / Group quota候補。
- per-file size上限。
- actual duration / MIME検査。
- rate limit。
- orphan cleanup。
- egress / storage alert。
- public traffic異常時のsnapshot配信停止。

数値上限はTBD。Client側表示だけにしない。

## Acceptance gates for Video

- iOS target端末で1〜5秒 / 5秒超 / 60秒 / 60秒超を確認。
- App background / terminate / network loss。
- Retryで一つのPostだけ成立。
- Serverが6秒以上、偽MIME、大容量を拒否。
- Source long VideoがServer / logs / crash reportへ送られない。
- Data Saver / Reduced Motion。
- quarantine cleanup。

## TBD

- Codec、container、resolution、bytes、compression。
- Worker provider / account / Secret / cost、thumbnail failure、foreground retry UI。
- failed upload / quarantineのdeadline breach処理、EXIF。
- Doodle stroke encoding、Photo切り抜きStickerの端末対応・保存形式、許可取消し後の既存PlacementとCredit。
- Publicを途中導入する場合のapproval / takedown / derivative retention。

## Risks

- Expoの再生SDKだけでTrim / Validationまで可能と誤認すること。
- Post削除時にZINE参照をcascade deleteすること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Media / publication lifecycle初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でMedia処理・保持要件IDを補強 |
| 0.1.2 | 2026-07-21 | DEC-011〜012に基づき初期Public OFFと30日Retentionを定義 |
| 0.1.3 | 2026-07-21 | DEC-015に基づき端末処理・Server検査・再圧縮なしを確定 |
| 0.1.4 | 2026-07-21 | DEC-018に基づき暗号化Storage Backupの30日保持とPrimary削除後の残存を明示 |
| 0.1.5 | 2026-07-22 | DEC-022に基づきDoodle / Sticker source、非破壊Placement、再利用・保持Gateを追加 |
| 0.1.6 | 2026-07-22 | DEC-023に基づきPage Doodle lifecycle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用を反映 |
| 0.1.7 | 2026-07-30 | DEC-028に基づきVideo inspection分離、同一object論理昇格、failed / orphan cleanup期限を反映 |
| 0.1.8 | 2026-07-31 | DEC-030に基づきServer発行identity、worker再計算、Clip / Thumbnail二objectの一体Gateを反映 |
| 0.1.9 | 2026-08-03 | DEC-031に基づきmeasurement / production分離、job-private staging、provisional hash順序、foreground retry、local一体cleanupを反映 |
