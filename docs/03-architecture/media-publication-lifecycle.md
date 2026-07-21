# Media, Publication, Deletion, and Retention Lifecycle

**Status:** DRAFT  
**Version:** 0.1.4  
**Last updated:** 2026-07-21  
**Owner:** Product Owner / Technical / Privacy reviewer  
**Canonical responsibility:** Photo / Video処理、Asset参照、公開snapshot、削除・保持  
**Related documents:** [Flows](../01-experience/flows-and-states.md)、[Data model](data-model.md)、[Security](access-privacy-security.md)  
**Source references:** SRC-001、Expo / Supabase公式資料  
**Decision references:** DEC-003〜DEC-005、DEC-011〜DEC-012、DEC-015、DEC-018  
**Requirement IDs:** MED-001〜MED-018、PRV-RET-001〜PRV-RET-007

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
| MED-013 | Videoはprivate quarantineへUploadしてから検証する。 |
| MED-014 | 実duration、MIME / signature、bytes、codecをServer境界で検証する。 |
| MED-015 | Today / Groupで自動再生するVideoは最大1本、初期mute、loopなし。 |
| MED-016 | Readerではsession最大1回、OS許可後の音声、Replay、Sound controlを提供する。 |
| MED-017 | Public snapshotは全Page生成成功後だけatomicに公開する。 |
| MED-018 | failed / discarded / orphan temporary mediaを承認済み期限でcleanupする。 |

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
- Uploadはprocessed clipだけ。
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
→ private quarantine upload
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

Client metadataだけで合格させない。検証workerはTBDであり、M5通過条件。

合格ClipはServerで再圧縮せず、検査済みquarantine objectを正規private Assetへ昇格する。不合格ClipはPostを作成せず、承認済みcleanup期限で削除する。M5実機Spikeで端末codec / containerのallowlistを満たせない場合はVideo featureをOFFのままにする。

## Storage classes

| Class | Visibility | Purpose |
|---|---|---|
| private-upload | private | Photoの検証前候補 |
| video-quarantine | private / worker only | Video検証前 |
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

Sticker / Doodle：

- 作者許可時のみ再利用。
- Creditはusername。
- 作者以外の内容改変は禁止。
- Move / Scale / Rotateのみ候補。
- βでは非商用。
- 詳細はShould / EXPERT REVIEWであり、M0時点では実装しない。

## Retention policy draft

| ID | Data | Trigger | Retention |
|---|---|---|---|
| PRV-RET-001 | failed temporary upload | failed / discarded | cleanup期限TBD |
| PRV-RET-002 | quarantine video | failed / abandoned | 短期cleanup。具体値TBD |
| PRV-RET-003 | hidden Post record | User delete | 即時非表示。30日間の復旧期間後、User contentを物理削除または最小Audit recordへ縮小 |
| PRV-RET-004 | unreferenced Asset | retention check | 削除起点から30日間復旧可能。その後approved deletion jobでPrimary Storageから物理削除 |
| PRV-RET-005 | Completed reference Asset | Post delete | ZINE参照中保持。最後の参照終了後にPRV-RET-004の30日期間を開始 |
| PRV-RET-006 | Public derivative | takedown | 初期βでは生成しない。途中導入前にhidden後の保持を別Decisionで確定 |
| PRV-RET-007 | encrypted Storage backup copy | 日次copy / Primary削除 | 各copyを30日保持。Primaryから30日後に削除されたAssetは、最終backup copy失効まで最大で追加30日残る。Appからread不可 |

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
- Worker、thumbnail failure、offline retry。
- failed upload / quarantine cleanup期限、EXIF。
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
