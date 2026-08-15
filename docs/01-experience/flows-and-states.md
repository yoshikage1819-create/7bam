# User Flows and State Transitions

**Status:** DRAFT  
**Version:** 0.1.10
**Last updated:** 2026-08-15
**Owner:** Product Owner / UX  
**Canonical responsibility:** User flow、状態遷移、ユーザー可視Error、Retry、Discard  
**Related documents:** [Screens](screens.md)、[Media](../03-architecture/media-publication-lifecycle.md)、[Acceptance](../04-verification/acceptance-accessibility-traceability.md)  
**Source references:** SRC-001  
**Decision references:** DEC-003〜DEC-006、DEC-009〜DEC-023、DEC-028、DEC-030〜DEC-031、DEC-035、DEC-041
**Requirement IDs:** FLW-001〜FLW-010、STA-001〜STA-013

## 中核Flow

~~~text
Invite
→ Sign in
→ Join Private Group
→ See Today Theme
→ Post Photo
→ See Group progress
→ Edit one Page with Photo Placement / direct Doodle / Sticker Placement
→ Final Review
→ All active members approve
→ Read Completed ZINE
→ Optional public approval / snapshot
~~~

Videoは同じFlowへM5通過後に追加する。Videoが利用不能でもPhotoの中核Flowを完了できること。

## FLW-001 Invite / Join

active Group Memberは全員Inviteを作成できる。Group Adminや作成者だけのInvite権限は設けない。

| Step | User action | State / Result | Failure behavior |
|---|---|---|---|
| 1 | 招待Linkを開く | invite_checking | Loadingを表示 |
| 2 | 認証する | auth_pending | Link期限切れ、再利用、非招待を区別 |
| 3 | 招待を受諾 | join_submitting | 同じ操作を再送しても二重Membershipを作らない |
| 4 | Groupへ移動 | joined | Private Group以外を表示しない |

STA-001 Invite：

~~~text
issued → opened → claimed
             ├→ expired
             ├→ revoked
             └→ invalid
~~~

claimはServer transactionとidempotency keyで一度だけ成立する。

## FLW-002 Today / Theme / Other

投稿前：

- Group作成時に固定したIANA timezoneを使い、Serverが算出したGroup local dateに対応するThemeを表示する。
- Themeを中央に大きく表示する。
- Primary actionはCamera。
- 下方向に追加Contentや下矢印を置かない。

Theme Post完了後：

- 自分のPost、Group進捗、Thumbnail、小さい再撮影Buttonを表示できる。
- 同じ本人にOtherを解放する。
- Group内の他MemberのTheme PostだけではOtherを解放しない。

STA-002 Daily post gate：

| State | THEME | OTHER | FREE |
|---|---|---|---|
| No Theme Post today | allowed | locked | Solo rule TBD |
| Own Theme Post completed | daily limit内で表示 | allowed | Solo rule TBD |
| Upload pending / failed | completed扱いにしない | locked | Solo rule TBD |

Group local dateはClient clockではなくServer受信時刻から算出し、Postへ保存する。1日上限と投稿のやり直し時の扱いはTBD。

## FLW-003 Photo Post

~~~text
camera / library
→ preview
→ classification check
→ upload_requested
→ uploading
→ post_commit
→ completed
~~~

STA-003 Photo upload：

| State | UI | Allowed action |
|---|---|---|
| selecting | Picker | cancel |
| previewing | Preview | post / retake / cancel |
| uploading | Progress | background継続。二重Post禁止 |
| failed | Error | retry / discard |
| retrying | Progress | duplicate request禁止 |
| completed | Thumbnail / progress | view |
| discarded | Todayへ戻る | temporary file cleanup |

Post recordとAsset uploadのどちらかだけが残らないよう、commit境界とcleanupを設計する。

## FLW-004 Video Post

M5前はfeature flagで無効。元動画をServerへ送らない。

~~~text
video_selected
→ source_duration_check
→ clip_range_selected
→ thumbnail_selected
→ processing
→ production_staging
→ provisional_hashing
→ server_job_request
→ quarantine_upload
→ both_receipts_confirmed
→ local_cleanup
→ server_validation
→ promotion
→ post_commit
→ completed
~~~

STA-004 Video：

| State | Retry | Discard | Notes |
|---|---|---|---|
| processing | foregroundでUserが明示 | 可 | background自動処理なし。復帰時はlocal manifestを照合 |
| staging / hashing / job request | foregroundでUserが明示 | 可 | Clip / Thumbnailを一組として扱う |
| uploading | foregroundでUserが明示 | 可 | background自動Uploadなし。両receiptまでlocal保持 |
| validating | Server状態を再取得 | 可 | 実時間・MIME・size確認。Clientが合格を推測しない |
| completed | 不要 | Post削除Flowへ | processed clipのみ |
| failed | foregroundでUserが明示 | 可 | 原因をユーザー向けに分類。自動Upload再開なし |
| discarded | 不可 | 完了 | local staging / quarantineを一体cleanup |

measurement harnessのoutputはこのFlowへ入れない。local stagingは両Upload receipt確認後だけ削除し、discard時は即時、未完了時は作成から最大24時間でClip / Thumbnail / manifestを一体cleanupする。両object合格前にPostを作らない。

## FLW-005 Page-level Editor

Group HomeのCurrent ZINEからEditorへ入り、対象Groupに属するPhoto AssetをEditor内のAsset trayで選択して現在Pageへ非破壊Placementする。βでは独立Asset Library画面・route・Product scopeや新しいFlow / Screen IDを作らない。Public、Video、Photo切り抜きSticker、他作者Sticker reuseは既存Gate通過前に選択肢へ出さず、real-time共同編集へ拡張しない。

Page一覧は閲覧可能。編集開始時に対象Pageだけのlockを取得する。他Pageは他Memberが編集可能。

STA-005 Page lock：

~~~text
unlocked
→ acquiring
→ locked_by_me
→ saving
→ released

acquiring → locked_by_other
locked_by_me → connection_lost → recovering / expired
completed_zine → permanently_locked
~~~

必要な画面状態：

- 編集者username。
- lock期限。
- 保存中 / 保存済み。
- 切断、復旧、期限切れ。
- 他者の更新でversionが古い場合のconflict。

Rules：

- Page lockは60秒lease、20秒ごとにheartbeatする。
- leaseの有効性を確認できない場合、編集操作を停止しread-onlyへ移る。Serverは60秒後にlockを期限切れにする。
- 完了した編集操作ごとに、lock tokenとexpected revisionを付けて保存する。
- 再接続後、Server revisionが切断前expected revisionと一致する場合だけ未送信操作を再保存する。不一致なら自動mergeせずlatest表示とdiscardを選ぶ。
- Undo / RedoはApp内の直近20操作。ServerはPageごとに直近20 revisionを最大30日保持する。
- App終了時はServer保存済みrevisionを正本とし、未送信中の一操作を成功扱いにしない。

## FLW-006 Final Review / Completion

βではProposal作成時にsnapshotされた全active memberが明示承認する。これはBETA TESTであり恒久仕様ではない。

Primary ThemeはProposal作成前に必須選択する。24時間待機は設けず、最後のeligible member承認transactionで即時Completed / lockedへ遷移する。

STA-006 Completion：

~~~text
editing
→ review_proposed
→ reviewing
→ all_eligible_members_approved
→ completed_locked

reviewing → changes_requested → editing
reviewing → cancelled → editing
~~~

Rules：

- Proposal時点のrevisionを固定する。
- Proposal作成transactionで、その時点のactive Membershipをeligible memberとして固定する。
- Proposal後に参加したMemberは進行中Proposalへ追加しない。
- eligible memberが離脱・削除・inactive化された場合はProposalを取消し、残るMemberで再Proposalする。
- Review中にPage内容が変わった場合は既存承認を無効化する。
- 自分以外の承認を代行できない。
- Completed後は通常Editorを開けない。
- 最後の承認前はeligible memberがRequest changesできる。最後の承認後に通常取消し可能な猶予状態は作らない。

### DEC-035 Private Solo Completion

Private Solo CompletionはGroup Completionとは別の最小state境界とする。

~~~text
solo_editing
→ owner_completion_requested
→ solo_completed_locked
~~~

Rules：

- 正確に`active`なSoloWorkspaceのowner本人による明示操作だけで遷移し、自動完了しない。
- Group Member Approvalを要求せず、Group Completion ruleを自動流用しない。
- 完了対象revisionを固定し、同じCompleted revisionを後から書き換えない。
- Public化、Public Snapshot、Group移行、Asset共有を含めず、PublicはOFFのままとする。
- ページ数、必須内容、Primary Theme、空ページ、active lock、完成後の再編集は後続判断とし、このstate名を物理schema名として確定しない。

## FLW-007 Public Snapshot

初期クローズドβではPublic機能を無効にし、次の状態遷移を実装対象にしない。β途中で導入する場合もCompletionとPublic approvalは別状態として設計する。

STA-007 Publication：

~~~text
private_completed
→ publication_review
→ approved_for_publication
→ snapshot_building
→ public

publication_review → rejected / cancelled
snapshot_building → failed → retryable
public → takedown_requested → hidden
~~~

Public Reader / FeedはPrivate PageやAssetを直接参照せず、公開専用snapshotを参照する。具体的な承認者、取消し、takedownは途中導入Decision時のTBD / EXPERT REVIEW。

## FLW-008 Post / Asset deletion

STA-008 Deletion：

~~~text
visible_post
→ hidden_post
→ retention_check
  ├→ referenced_by_zine → asset_retained
  └→ unreferenced → deletion_queued → physically_deleted
~~~

Postは即時非表示。未参照Assetは削除起点から30日間復旧可能とし、その後に物理削除する。参照中Assetは最後の参照終了まで保持し、その時点から30日期間を開始する。

Post削除直後：

- Today、Group、Profile、素材一覧から消す。
- 既存ZINE Placementは維持する。
- Completed / Public ZINE参照中Assetは保持する。
- 未参照Assetは削除起点から30日後に物理削除し、Account削除時も参照中ZINE Assetは保持する。法務上の例外はEXPERT REVIEW。

## FLW-009 Group settings / membership actions

STA-011 Group settings：

~~~text
viewing
→ editing
→ saving_with_expected_revision
→ saved_and_notified

saving_with_expected_revision → conflict → reload_latest
LOCKED → read_only
~~~

- Group作成時に`LOCKED`または`MEMBER_EDITABLE`を選び、mode自体とtimezoneはβ中変更しない。
- `MEMBER_EDITABLE`ではactive Member全員がname、color、iconを直接変更できる。作成者専用操作を作らない。
- 保存はexpected revision一致をServerで検証し、変更者、変更field、before / after、時刻をAudit / revisionへ残す。
- 成功後は全active MemberへApp内通知する。Push受信を正本にしない。
- conflict時は上書きせず最新値を表示し、変更をやり直せるようにする。

STA-012 Group action proposal：

~~~text
draft
→ proposed
→ awaiting_approvals
→ all_approved
→ executed_soft_delete_or_removal

awaiting_approvals → rejected / cancelled / membership_changed
~~~

- 本人退出は本人が直接実行できる。最後のactive Memberが退出する場合はGroup deleteと同じ再認証・soft deleteを適用する。
- 他Member除外はtarget以外の提案時active Membership snapshot全員が承認する。
- Group削除は提案時active Membership snapshot全員が承認する。
- snapshot後にMembershipが変わればproposalと既存approvalを取消し、再提案を必要とする。
- 最後の承認で実行する破壊操作は15分以内の再認証を要求し、Group削除はsoft deleteから開始する。
- pending / approved / rejected / cancelledと、誰の回答待ちかを全Memberが確認できる。

## FLW-010 Doodle / Sticker Editor

DoodleはPage lockを保持するMemberが現在Page上へ直接描き、Page revision内のdrawing layerとして保存する。Stickerは固定同梱setを非破壊Placementとして配置する。自己所有Photoの被写体切り抜きStickerは技術Gate通過時だけ追加する。他作者Stickerの新規再利用は同一Private Group内に限定し、作者の明示許可とREV-004 Gateを満たすまで無効にする。

STA-013 Page decoration：

~~~text
idle
→ drawing
→ saving
→ saved

drawing → undoing / redoing / clearing → drawing
drawing / saving
→ failed → retrying / discarded

bundled_sticker_selected
→ placement_pending
→ saving
→ saved

photo_cutout_selected [TECH GATE]
→ processing_on_device
  ├→ preview → sticker_saved → placement_pending
  └→ unsupported / failed → retrying / discarded

other_author_sticker_selected [REUSE GATE]
→ same_group_and_reuse_permission_check
  ├→ allowed → placement_pending
  └→ denied / unknown / revoked → reuse_blocked
~~~

Rules：

- Doodle描画、Sticker選択、Placement保存には対象Pageの有効なlock tokenとexpected revisionを必要とする。
- DoodleはPage上で直接作成し、Page revisionのdrawing layerへ保存する。白紙背景のDoodle source AssetやDoodle Placementは作らない。
- βのDoodleは固定pen一種類、Undo / Redo、layer全消去だけ。Brush / palette / eraser / stroke単位選択は導入せず、全消去はUndo可能な一操作として扱う。
- 固定同梱StickerのMove / Scale / Rotate、z-orderはPlacementへ保存し、bundled sourceを変更しない。
- Photo切り抜きStickerは本人が所有するPhotoだけを入力とし、端末内処理を第一候補とする。品質・処理時間・対象端末・Privacy・Accessibility・Dependency Gateを満たすまでfeature OFFとする。
- Photo切り抜きがunsupported / failedの場合、本人の明示承認なしに外部Serviceへ送信しない。新規Dependency、外部処理、課金が必要なら人間承認前に停止する。
- 他作者Stickerは同じPrivate GroupのMemberが作者で、Server上の有効なreuse grantが対象Groupに存在する場合だけ新規Placementを作成できる。
- 許可確認不能、取消し、network errorを許可として扱わない。
- Member作成Stickerのsource author idと表示用username CreditをPlacement / revisionから追跡できるようにする。固定同梱StickerはMember Credit対象外とする。
- completed ZINEではDoodle / Stickerを含む全編集操作を拒否する。
- Undo / Redo、conflict、切断復旧はFLW-005と同じPage revision境界を使う。
- Photo切り抜きStickerの保存形式と、reuse grant取消し後の既存Draft / Completed PlacementはM4の各Gate前に確定する。

## Connection / offline / timeout

STA-009 Network：

| Condition | UX |
|---|---|
| Read offline | 最後に安全にcacheされた非機密情報だけ。Private content cache方針はTBD |
| Upload lost | failedまたはrecoverableとして明示。completedに見せない |
| Lock connection lost | 編集を継続確定せず、再取得またはread-onlyへ |
| Request timeout | 同じidempotency keyで状態確認後にretry |
| App terminated | 次回起動時にpending attemptを照合 |

## Theme Correction state

STA-010 Theme CorrectionはPROVISIONALに次の状態を持つ。

~~~text
draft
→ submitted
→ under_review
→ approved / rejected

submitted → cancelled
~~~

許可RoleだけがReviewでき、結果にかかわらずrequester、target、reason、reviewer、timestampをAuditへ残す。対象、回数、通知、Analytics再計算はTBD。

## エラー表示原則

- 何が起きたか、データが保存されたか、次に何ができるかを表示する。
- 不明な成功状態で再投稿を促さない。
- Permission denialをNetwork errorとして隠さない。
- Secret、内部ID、stack traceを表示しない。

## TBD

- 1日Post上限と投稿のやり直し。
- Publicを途中導入する場合のapproval / takedown。
- Offline cache範囲。

## Risks

- Client stateだけで完了や公開を確定すること。
- Retryで二重Post、二重承認、二重公開を作ること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | 中核Flowと重要Stateの初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でPrimary ThemeとTheme Correctionの状態・TBDを補強 |
| 0.1.2 | 2026-07-21 | DEC-009〜010に基づきGroup日付とCompletion member snapshotを確定 |
| 0.1.3 | 2026-07-21 | DEC-011〜013に基づきPublic OFF、30日削除、即時Completionを反映 |
| 0.1.4 | 2026-07-21 | DEC-014 / 017に基づきEditor復旧と全Member Inviteを確定 |
| 0.1.5 | 2026-07-21 | DEC-019に基づきGroup設定revisionとMember除外 / Group削除の承認状態を追加 |
| 0.1.6 | 2026-07-22 | DEC-022のDoodle / Sticker作成・配置Flowと再利用fail-closed stateを追加 |
| 0.1.7 | 2026-07-22 | DEC-023のPage直接Doodle、固定Sticker、Photo切り抜き・同一Group再利用Gateを反映 |
| 0.1.8 | 2026-08-03 | DEC-031のVideo production staging、foreground retry、両receipt後cleanup、24時間期限をFLW-004 / STA-004へ反映 |
| 0.1.9 | 2026-08-04 | DEC-035のowner明示操作、revision固定、Group Approval不要のPrivate Solo Completion境界とPublic分離を追加 |
| 0.1.10 | 2026-08-15 | DEC-041のGroup HomeからEditor内Asset trayへの既存Flow、独立画面・route非追加、非有効化scopeを反映 |
