
# Decisions and Change Control

**Status:** DRAFT  
**Version:** 0.1.29
**Last updated:** 2026-09-07
**Owner:** Founder / Product Owner  
**Canonical responsibility:** 重要意思決定、変更要求、承認履歴、変更手順  
**Related documents:** [Product](product-scope-terms.md)、[Open items](open-items-risks-review.md)、[Index](../INDEX.md)  
**Source references:** SRC-001〜SRC-003、外部公式調査  
**Decision references:** DEC-001〜DEC-043、DEC-045
**Requirement IDs:** —（本書はDecision referenceとChange Requestを管理）

## Decision log

| ID | Date | Status | Decision | Reason |
|---|---|---|---|---|
| DEC-001 | 2026-07-20 | CONFIRMED | Expo / React Native / TypeScript + Supabaseをβ基盤にする | iOS実装速度、Codex保守性、Postgres RLS |
| DEC-002 | 2026-07-20 | CONFIRMED | クローズドβはiOS / TestFlightのみ | Founderと予定参加者がiOSを利用 |
| DEC-003 | 2026-07-20 | CONFIRMED | 写真βを先行し、VideoはM5安全検証通過後に限定有効化 | 端末加工とServer検証の未確定リスクを隔離 |
| DEC-004 | 2026-07-20 | BETA TEST | βのGroup ZINE Completionは全active memberの明示承認 | β段階の心理的安全性を優先。恒久判断ではない |
| DEC-005 | 2026-07-20 | CONFIRMED | Otherは本人が当日のTheme Postを完了後に解放 | Themeを日次入口として守る |
| DEC-006 | 2026-07-20 | CONFIRMED | Editor lockはPage単位 | 同一Page競合を防ぎつつ他Page編集を可能にする |
| DEC-007 | 2026-07-21 | CONFIRMED | 領域別正本構成を採用し、docs/INDEX.mdを追加 | 非エンジニアとGPT-5.6 Solの文書発見性を両立 |
| DEC-008 | 2026-07-21 | CONFIRMED | βのログイン方式はSupabase AuthのEmail OTP（一回限りの認証コード）を採用 | 少人数βで案内・問題対応しやすく、Magic Linkのアプリ復帰問題を避ける |
| DEC-009 | 2026-07-21 | CONFIRMED | Group作成時にIANA timezoneを一つ設定し、β中は固定する | Group全員が同じTheme日付を共有し、端末時刻差でgateを変えない |
| DEC-010 | 2026-07-21 | CONFIRMED | Completion Proposal作成時のactive Membership集合を承認対象として固定する。対象Memberの離脱・削除時はProposalを取消して再作成する | 承認者の途中変更とMembership変更による承認回避を防ぐ |
| DEC-011 | 2026-07-21 | CONFIRMED | 初期クローズドβではPublic ZINEを無効にする。検証進行を見て途中導入を検討できるが、別Decision、Feature Gate、法務・Privacy・Security Reviewなしに有効化しない | Private共同制作を先に安全・短期間で検証する |
| DEC-012 | 2026-07-21 | PROVISIONAL / EXPERT REVIEW | Postは削除時に即時非表示。未参照Assetは30日復旧期間後に物理削除。ZINE参照中Assetは参照終了まで保持。Account停止時はsessionを即時失効し、Profileを30日以内に削除または匿名化 | 誤削除からの復旧と作品保持を両立し、無期限保持を避ける |
| DEC-013 | 2026-07-21 | CONFIRMED | Primary ThemeをCompletion Proposal前に必須選択する。24時間待機は設けず、最後のeligible member承認で即時Completed / lockする | 全員明示承認を維持しつつ、状態と実装を単純にする |
| DEC-014 | 2026-07-21 | CONFIRMED | Page lockは60秒lease・20秒heartbeat。接続確認不能時はread-only、expected revision一致時だけ再保存。Undo / Redoは20操作、Server page revisionは直近20件を最大30日保持 | 競合上書きとデータ損失を防ぎつつoffline mergeを避ける |
| DEC-015 | 2026-07-21 | CONFIRMED / M5 GATE | VideoはiPhoneで1〜5秒へTrim・圧縮し、processed clipだけをquarantineへ送る。Serverは実内容を検査し、再圧縮せず合格Clipを昇格する | 長尺原本の送信、worker費用、Privacyリスクを抑える |
| DEC-016 | 2026-07-21 | CONFIRMED / EXTERNAL SETUP APPROVAL | Email OTPのcustom SMTPはResend。OTPは6桁・10分、再送60秒、Project 30通/時。Session最大30日、重要操作は15分以内の再認証、停止・削除時は全Sessionを即時失効 | 10〜20人βで設定しやすく、既定SMTPの制約を避ける |
| DEC-017 | 2026-07-21 | CONFIRMED | Group Adminを設けずactive Memberは同じGroup権限を持ち、全員が招待できる。作成者は作成時に設定を固定するかMember変更可能にするか選ぶが、作成後の特別権限は持たない | 親しい少人数Group内に権限差を作らない |
| DEC-018 | 2026-07-21 | CONFIRMED / EXTERNAL SETUP GATE | Supabaseの毎日Database Backupと、独立Access境界に置く暗号化済みStorage Assetの日次copyを組み合わせる。Asset copyは30日保持、月1回isolated stagingへ復元し、RPO / RTO目標を各24時間とする | Database BackupにStorage object本体が含まれないため、ZINEを構成するMediaを別経路で保護する |
| DEC-019 | 2026-07-21 | CONFIRMED | `MEMBER_EDITABLE`では全active Memberが名前・色・iconを直接変更でき、revision、Audit、全員通知を残す。timezoneとsettings modeは固定。本人退出は直接、他Member除外は対象外全員、Group削除は全員の承認を必要とする | Member間の同権限を維持しつつ、日常設定と破壊的操作の重さを分ける |
| DEC-020 | 2026-07-21 | CONFIRMED | 7bam全体の運営Roleは`PLATFORM_ADMIN`と`RESEARCHER`の2種類。OperationsはPlatform Adminへ統合し、Researcherには仮名化Analytics / Observationだけを許可する。Private Mediaへの運営AccessはIncident時の理由・期限・Audit付きに限定する | 小規模βで管理可能なRole数のまま、調査と強い運営操作を分離する |
| DEC-021 | 2026-07-21 | CONFIRMED | 現行`C:\7bam`と旧Mewri / 旧7bamを別Projectとして隔離する。Global skill `mewri-ship-beta`、`docs/mewri_*`系旧文書、旧handoff、旧code・Package構成・Schema・Promptを現行実装へ使用・統合しない。旧資料の参照は現在のユーザーがlegacy監査・比較・移行を明示依頼した場合に限定する | 同じGroup / ZINE用語によるskill誤適用と、旧仕様・旧実装の意図しない流入を防ぐ |
| DEC-022 | 2026-07-22 | CONFIRMED / REFINED BY DEC-023 | EditorのDoodle / Sticker表現機能をM4へ組み込み、Member作成素材の他作者再利用は権利・Credit・権限・取消し・保持TestのGate前はOFFとする。Doodleの保存形態、Sticker種類、再利用scopeはDEC-023で具体化する | Productの共同編集体験に必要な表現手段が、Profile候補と再利用TBDだけに断片化し実装計画から漏れていたため |
| DEC-023 | 2026-07-22 | CONFIRMED / TECH GATE | Doodleは有効なPage lock中にPage上へ直接描き、Page revision内のdrawing layerとして保存する。βは固定pen、Undo / Redo、layer全消去だけとし、brush / palette / eraser / stroke単位選択、白紙Doodle asset、Doodle再配置を導入しない。Stickerは固定同梱setを基準とする。自己所有Photoの被写体切り抜きStickerは端末処理を第一候補にM4で技術検証し、品質・速度・Privacy・Accessibility・Dependency Gate通過時だけ追加する。他作者Sticker再利用は同一Private Group内だけ、作者の明示許可・username Credit・改変禁止・REV-004通過を必須とする | Doodleを最初からPage装飾として扱い、βのtool複雑性を抑えるため。Photo由来Stickerの価値は残しつつ、未検証のnative処理や外部Serviceを前提化しないため |
| DEC-024 | 2026-07-23 | CONFIRMED | 長期ProjectのChat交代では、Repository専用`project-handoff` Skillを使用し、Git・files・test結果で検証した日時付きhandoffと簡潔な`PROJECT_STATE.md`を作る。既存のDecision logと`AGENTS.md`を重複正本化せず、routing fileから参照する | Chat履歴や自動要約だけへの依存を避け、非エンジニア中心のTeamでも現在地、決定、未完了作業、安全境界を再現可能にするため |
| DEC-025 | 2026-07-23 | SUPERSEDED BY DEC-029 | 新規コード実装は指揮官Chatから`C:\7bam`のCodex CLIへ指示し、ユーザーが処理をリアルタイム確認できる可視Local terminalで実行する。別Chat「コード」へ新しい実装指示を送らず、CLI完了後は指揮官ChatがRepository、Git、Test結果を再監査する | 実装過程の可視性を確保し、作業分割・実行・監査を同じ指揮系統で追跡可能にするため |
| DEC-026 | 2026-07-23 | CONFIRMED / EXTERNAL SETUP DEFERRED | iOS bundle identifierを`com.kodaisaito.zine`とする。Apple Developer accountは費用のため現時点では作成せず、EAS / Apple login、credential、device登録、署名、native build、uploadは将来の明示承認まで実行しない | App identityを先に固定してlocal設定を再現可能にしつつ、未承認の費用と外部Account操作を発生させないため |
| DEC-027 | 2026-07-23 | CONFIRMED / GATE HOLD | M4-DS-04は合格・不合格を変更せずHOLDとし、M4-DS-05は未開始のまま維持する。Active workは写真βの前提ではない独立Gate M-005へ移し、最初はread-only Video feasibility preflightだけを行う。Video feature、upload、worker、外部Service、Secret、課金は必要なDecisionと明示承認までOFFとする | Apple Developer費用でM4実機Gateを進められない間も、未承認の技術・Privacy・費用判断を推測せず、独立した次工程の安全なlocal準備を進めるため |
| DEC-028 | 2026-07-30 | CONFIRMED / M5 GATE / EXTERNAL SETUP DEFERRED | Video quarantineはEdge Functionをorchestrationだけに使い、media inspectionをisolated workerへ分離する。合格時は同一private object key・SHA-256・bytesを維持して論理的にprivate Assetへ昇格し、move / copy / 再圧縮しない。failed / discardedは即時Access拒否・削除queue投入後1時間以内、30分進捗なしはorphanとして24時間以内に冪等削除し、Post / READY Assetを作らない。worker provider、account、Secret、費用、実行環境はTBDのまま外部操作を開始しない | Edge Functionsのmedia処理制約を避け、検査済みobjectのidentityを保ち、失敗・放置mediaのPrivacy保持期間を有限化しながら、未承認のService・Secret・費用を実装前Gateに残すため |
| DEC-029 | 2026-07-30 | CONFIRMED | 新規コード実装では、指揮官Chatが一つの小さな指示文を作成し、Product Ownerが`C:\7bam`をRootとする可視Local terminalのCodex CLIへ投入する。CLIの全log・全Test出力・全diffはChatへ転送せず、結果、commit、変更file、検証、未確認事項、Risk、承認事項、Git状態だけを簡潔に返す。指揮官ChatはCLIを直接操作せず、CLI報告だけを信用せずにRepository、Git、変更hunk、対象Testを薄く独立再監査する。別Chat「コード」は使用しない | Ownerによる実行可視性とRepository検証型の安全性を維持しながら、CLI logの反復転送、正本文書の重複読取、全Test・巨大diffの重複処理による異常なtoken消費を抑えるため |
| DEC-030 | 2026-07-31 | CONFIRMED / M5 GATE / EXTERNAL SETUP DEFERRED | 認証済みServer orchestrationがprocessed Clipと選択済みdevice-generated Thumbnailへopaqueなquarantine object keyとidempotency scopeを発行する。ClientのSHA-256・bytes申告は暫定値とし、isolated workerが保存済みbytesからSHA-256・bytesを独立再計算して権威ある検証結果を作る。ClipとThumbnailは一つのquarantine jobで結ぶ別々のimmutable objectとし、両方の合格後だけ各object key・SHA-256・bytesを維持して論理昇格する。どちらかの失敗、discard、orphan時は一組としてAccess拒否・冪等cleanupする。keyとevidenceへsource URI、filename、User / Group identifier、provider URLを含めない。provider、account、Secret、費用、upload、deployは承認しない | Client申告を信頼せず、選択済みThumbnailを保持し、検査済みobject identityとcleanupの一貫性を保ちながら、provider選定や外部設定を行わず次のlocal contract境界を確定するため |
| DEC-031 | 2026-08-03 | CONFIRMED / M5 LOCAL CONTRACT / EXTERNAL SETUP DEFERRED | 測定専用harnessとproduction preparationを分離する。production preparationはprocessed Clipと選択済みThumbnailを一つのjob専用app-private stagingへ生成し、両fileのprovisional SHA-256・bytesを計算してから認証済みServerへjob発行を要求する。両Upload receipt確認後だけlocal stagingを削除し、discard時は即時、未完了時は最大24時間で一体cleanupする。初期βはforeground User retryだけとし、自動background Uploadを導入しない。Data ownershipは一つのVideo Asset aggregateを採用し、Clipをprimary object、Thumbnailをimmutable derivative、ProcessingJobをaggregateと両object identityのowner、UploadAttemptをactor・operation・Server発行idempotency scope・job・両Upload状態の結合点とする。両object合格前はPostを作らない。local contractとnegative testだけを次の実装範囲とし、provider、account、Secret、費用、Storage、Upload実行、DB migration、Server / worker runtime、deployは承認しない | cleanup-first測定責務を壊さず、片方だけの残存・重複retry・長期local保持・未承認schema推測を防ぎ、M5を外部操作前の安全なlocal境界で保留できるようにするため |
| DEC-032 | 2026-08-03 | CONFIRMED / PRIVATE AUTHORIZATION / PUBLIC PREPARATION TARGET / ACTIVATION GATED | Private readの対象GroupはGroupでは`groups.id`、Group Postでは`posts.group_id`、Group ZINEでは`zines.group_id`を権威ある帰属証拠とする。Current ZINE選定と指定Private ZINEのread authorizationは別責務とする。Private Assetは、要求されたPost、またはZINE / Page / Placement / AssetReferenceから続く権威あるprivate parent reference pathで判定し、bare Asset ID、object key、owner IDだけでは許可しない。別Groupの別参照は現在要求されたparent contextの権限を拡張せず、新しいAsset共有仕様を作らない。Private readは対象GroupのMembershipが正確に`active`の場合だけ許可し、unauthenticated、Membership欠落、別Group、inactive、unknown、その他はfail-closedで拒否するが、完全なMembership lifecycle vocabularyは今回確定しない。unauthorizedとresource不存在は同一のmetadata-freeな`NOT_FOUND`へ写像し、Group名、resource内容・種別、target ID、Group ID、Membership状態、拒否理由、存在確認情報を含めず、object ID差替えでも同じ結果とする。TypeScript field名とHTTP mappingはこの意味を変えない範囲で後続packageに委ねる。現在のTST-004 local contractはPublic derivative分岐を扱わず、Public route、mutation、derivative生成、featureをOFFに保つ。友人10〜20人へのβ配布前にPublic実装準備を独立Work packageの必須対象とするが、準備はActivation承認ではない。Activationには別の明示Decision、Completed ZINEに対するMemberの公開承認、Private制作データと分離したPublic Snapshot / derivative、取消し / takedown、法務・Privacy・Security・visual・Accessibilityの人間Reviewを必要とし、Private Assetや元写真をPublic Readerへ直接公開しない。具体的な承認者、取消し、takedown、UI、schema、providerは今回確定しない | TST-004のGroup帰属、active Membership、existence-redaction境界を推測なしでlocal contractへ落とせるようにし、Private制作の安全性を維持したままPublic準備とActivationを分離するため |
| DEC-033 | 2026-08-03 | CONFIRMED / SOLO AUTHORIZATION / LOCAL CONTRACT ONLY | TST-033のPrivacy境界に限り、論理上のSoloWorkspaceに権威あるowner identityを持たせる。Solo Workspaceはそのowner identity、Solo PostとSolo ZINEは要求resourceからSoloWorkspaceへのrelation、Solo Assetは要求されたPost、またはZINE / Page / Placement / AssetReferenceから続くprivate parent contextによってownerを解決する。bare Asset ID、object key、`assets.owner_id`、author IDだけでは許可せず、別Workspaceの別参照は現在要求されたcontextの権限を広げない。read、create、update、通常表示からのremoveを別operationとし、readは既存resource、createはowner actorと対象Workspaceへの固定、update / removeは既存resourceをSoloWorkspaceへ再解決してowner本人だけ許可する。removeは物理削除を意味しない。SoloWorkspaceが正確に`active`の場合だけaccessを許可し、unauthenticated、別User、resource不存在、object ID差替え、owner evidence不足、unknown input、missing / unknown / inactive / deleted / archived / その他のlifecycle状態は、resource内容・種別、target ID、Solo ID、owner ID、actor ID、lifecycle状態、拒否理由、存在確認情報を含まない同一のmetadata-freeな`NOT_FOUND`へfail-closedで写像する。これはDEC-032の自動流用ではないSolo固有判断であり、Solo Workspace全体はPROVISIONALのままとする。Completion、Public、Group移行、Asset共有、物理削除、retention、完全なlifecycle vocabulary、状態遷移、復旧、soft delete、HTTP status、TypeScript field名、Server実装、物理table / field / SQL / schema / migration / RLS policy、TST-034は確定しない | TST-033のowner evidence、operation、existence-redaction、最小lifecycle境界を実装者の推測から分離し、dependency-free local authorization contractとnegative testsだけを後続候補にできるようにするため |
| DEC-034 | 2026-08-03 | CONFIRMED / INVITE AUTHORIZATION / LOCAL AUTHORIZATION ONLY | TST-058のInvite作成要求authorizationに限り、認証済みactor identity、requested target Group identity、両者を結ぶ権威あるMembershipを照合し、Membershipと論理Groupがどちらも正確に`active`の場合だけ許可する。Group作成者、Group Admin相当、Platform Admin、Researcherは代替authorization evidenceにせず、Platform Roleを持つUserもtarget Groupのactive Membershipがある場合だけMember根拠で許可する。evidence欠落、別Group、identity不一致、重複・矛盾、unknown input、unauthenticated、非Member、inactive Membership、Group作成者という属性だけ、Platform Roleだけ、Group不存在、missing / unknown / inactive / deleted / archived / その他の非active Group、不正入力、内部例外は、Group名、Group ID、actor ID、Membership状態、存在確認、拒否理由を含まない同一のmetadata-freeな`NOT_FOUND`へfail-closedで写像する。これはDEC-032 / TST-004 read contractの自動流用ではなくTST-058固有のInvite write authorization判断とする。次のlocal contractはactorがtarget GroupでInvite作成を要求できるかだけを判定し、token、Invite record、Email、Membershipを作成しない。AUT-003 / SEC-001の一回限り、期限付き、取消可能、hash保存は維持するが、recipient / email binding、token format / entropy、有効期間、通常取消、hash方式、作成idempotency、Audit event、rate limit、timeout、DB書込み、Email送信、claim固有transition / receipt / idempotency / Membership作成、完全なGroup lifecycle、soft delete、復旧、HTTP status、TypeScript field名、UI文言、内部log、物理table / field / SQL / schema / migration / RLS policy、Server実装は確定しない。Actual RLSやInvite発行を承認せず、M2は未合格のままとする | DEC-017の全active Member同権限を、requested-context evidence、active-only Group境界、TST-058固有redaction、発行処理との責務分離として推測なくdependency-free local authorization contractへ落とせるようにするため |
| DEC-035 | 2026-08-04 | CONFIRMED / LOCAL PREPARATION ONLY / EXTERNAL SETUP DEFERRED | 2026-08-04のProduct Owner回答`4件すべて推奨案を承認する`に基づき、Supabase接続前の4境界を確定する。第一にPrivate Solo Completionは、正確に`active`なSoloWorkspaceのowner本人による明示操作だけで行い、自動完了とGroup Member Approvalを要求せず、完了対象revisionを固定して同じCompleted revisionを後から書き換えない。Public化、Public Snapshot、Group移行、Asset共有を含めず、PublicはOFF、Group Completion ruleは自動流用しない。ページ数、必須内容、Primary Theme、空ページ、active lock、完成後の再編集は後続判断とする。第二にInvite recordは一つのGroup、発行時点の権威あるactive inviter Membership evidence、一つのEmail recipient identityへ結び、raw tokenを保存せず照合用hashだけを保存する。one-time claim、expiry、未使用時revocation、unused / claimedまたはused / revoked / expiredの区別、creation idempotencyを必須意味とし、AuditはInvite identity、Group relation、inviter evidence、作成 / 取消 / claimのactor・時刻・結果へ最小化する。raw Email、raw token、Secretをlog / analytics / 通常Audit payloadへ残さない。Email正規化、token format / entropy、具体的expiry、hash algorithm、rate-limit、物理field名は後続技術選定とする。第三にMobileへservice roleを置かず、単純なPrivate row readはRLSを必須防御とし、Group / Membership / resource relationをDB側で検証する。Invite発行、claim、Membership作成等の複数row原子的変更は認証済みServer function / DB transactionへ分離し、UI / feature flagを権限の代替にせず、unauthorizedとnonexistentを不要に区別しない。RLSとServer functionの両方へnegative integration testを要求するが、SQL、policy名、function名、security definer / invoker設定は確定しない。第四にschemaとRLS policyはGit管理migrationだけで変更し、最初の候補は外部接続なしのlocal scaffold / test harnessまでとする。最初からProductionへ接続せず、synthetic Test dataでlocal / isolated stagingを検証し、migration適用は毎回人間承認、初回releaseのdestructive drop / renameは禁止する。安全に戻せる場合はrollback、data lossの恐れがある場合はforward-fixとし、staging適用前に検証項目と復旧手順を記録する。Production接続、Backup、費用、Secret、deployは別Gateとし、account、Project、region、plan、billing、CLI version、具体的directory / file名は確定しない。本Decisionはschema、SQL、migration、RLS policy、Server function、dependency、Supabase / Resend接続を実装・承認せず、actual RLSは`NOT READY`、M2は未合格、SoloはPROVISIONAL、TST-034は最小境界だけ承認済みで詳細条件と実装は未完了、Public / VideoはOFFのままとする | 未確定schemaや外部環境を推測せず、Solo Completion、Invite lifecycle、RLS / Server責任、migration / environmentのProduct境界を先に固定し、外部接続なしの次のread-only準備監査を安全に可能にするため |
| DEC-036 | 2026-08-08 | CONFIRMED / GROUP MEMBERSHIP SAFETY BOUNDARY / IMPLEMENTATION DEFERRED | Product Owner回答原文`4件すべての推奨案を承認する`に基づき、Group-read RLS技術判断前の4境界を確定する。第一にAuthアカウント削除時はLogin権限とSessionを直ちに失効し、作品、Membership、Auditとの整合に必要なdomain User記録を個人情報最小化tombstoneとして必要期間保持して、Auth削除起点の無条件cascade物理削除を行わない。`DEC-012`は`PROVISIONAL / EXPERT REVIEW`のままとし、具体的保持日数、tombstone内容、完全削除、Backup消去、法務・Privacy条件は未確定とする。第二に同じUserとGroupの組合せに対する現在Membershipは一つだけとし、過去の参加・退出・停止・再参加等の履歴とAuditを現在のauthorization evidenceから分離する。物理table / field、event schema、再参加transitionは未確定とする。第三に重複・矛盾する現在Membershipを自動選択・優先せずread許可へ使わず、作成・更新もfail-closedで拒否して監査可能な修復入口を要求する。修復者、UI、通知、期限、自動修復、物理constraintは未確定とする。第四にauthorizationは正確に`active`な現在Membershipだけを許可し、非active、missing、unknown、重複、矛盾を拒否する。退出・除外・停止等の非active記録は監査と承認済み復旧のため直ちに物理削除せず、完全なstatus語彙、保持期間、復旧期限・手順は未確定とする。`RSK-016`を維持してMember除外 / Group削除をfeature OFFとし、既存Post / Assetの扱いを推測しない。本Decisionは物理schema、table / field / constraint、status enum、SQL、migration、RLS policy、Server function、pgTAP、実装、外部接続を承認しない。actual RLSは`NOT READY`、M2 / M5は未合格、Video / PublicはOFF、M4-DS-04はHOLD / unpassed、M4-DS-05は未開始、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035の最小境界だけ承認済みのままとする | Account削除による作品破損、複数の「現在」、不整合の自動優先による情報漏えい・誤許可を防ぎ、物理実装前にProduct上の安全境界を固定するため |
| DEC-037 | 2026-08-08 | CONFIRMED / GROUP RLS TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED | 2026-08-08のProduct Owner承認原文`8件すべての推奨案を承認する`に基づき、Group-read RLS実装前の8技術境界を確定する。第一にAuth identityとは別のstableでopaqueなdomain Userを持ち、Auth mappingはnullableかつuniqueとしてAuth削除時に切り離せるようにする。Auth IDのdomain User IDへの直接使用は採用せず、multi-identity、複数provider、mapping履歴が必要な場合の独立mapping relationは将来候補とし、物理field / relation / FK方式は未確定とする。第二にcurrent Membershipは同じUserとGroupの組合せごとに一件だけとし、history / Auditを分離する。一つのUserが複数Groupへ同時所属することは妨げない。第三に正常writeでcurrent重複を作らせず、readでも該当current evidenceがexact-oneでその一件だけが正確に`active`であることを要求し、duplicate / contradiction時にfail-closedとする。第四にGroup-read RLSはData APIへexposeしないboolean authorization helperを第一候補とし、helperはcaller指定User IDではなく認証identityを内部解決し、target Groupだけを入力候補としてbooleanだけを返す。`SECURITY INVOKER` / `DEFINER`、owner、`search_path`等は未確定で、`DEFINER`採用時は別Security Reviewを必要とする。第五にexplicit minimum grantsとinternal境界を採用し、`anon` / `PUBLIC`へ不要な権限を与えず、internal identity、Membership、history、Audit、helperをData APIへ直接公開せず、Mobileへservice roleを置かない。第六にDB / RLSはunauthorizedとnonexistentをともに0 row相当とし、App / Serverは同一のmetadata-freeな`NOT_FOUND`へ変換する。service role等による存在確認fallbackを行わず、HTTP status / field名は未確定とする。第七にunauthenticated、非Member、別Group、inactive、missing、duplicate、contradiction、Auth mapping欠落、tombstone、object ID差替え等のminimum negative-test matrixを既存Test IDで追跡し、local contract合格をactual RLSの証明にしない。fixture、pgTAP / 別harnessは未確定とする。第八に初回migrationはadditiveに段階化し、destructive drop / renameを行わず、synthetic local検証後だけ別途人間承認されたisolated stagingへ進め、environmentごとの適用に毎回人間承認を要求する。data loss Risk時は無理なrollbackよりforward-fixを優先する。本Decisionは正式Work package化や実装開始を承認せず、schema、table、column、field、constraint、index、SQL、migration file、RLS policy、function、pgTAP、Docker、Database、Supabase接続、Secret、staging / Production操作を作成・実行しない。actual RLSは`NOT READY`、M2 / M5は未合格、Video / PublicはOFF、M4-DS-04はHOLD / unpassed、M4-DS-05は未開始、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035の最小境界だけ承認済み、`DEC-012`は`PROVISIONAL / EXPERT REVIEW`、`RSK-016`とMember除外 / Group削除feature OFFを維持する | DEC-032、DEC-035、DEC-036のProduct境界を物理実装へ進める前に、identity、Membership一意性、RLS topology、権限、denial、negative test、migrationの安全な技術候補を一つのimplementation-deferred境界として固定するため |
| DEC-038 | 2026-08-08 | CONFIRMED / GROUP RELATION FOUNDATION TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED | Product Owner承認原文`判断1〜6の推奨案を承認する。`に基づき、relation foundation実装前の6技術判断を確定する。第一にUser、Group、Membershipのphysical IDはDatabase生成random UUID v4を第一候補とし、Auth identityとは別にする。第二に最小βはdomain User内のnullable unique Auth mappingを採用し、独立mapping relationはmulti-identity、複数provider、mapping履歴が必要になった場合の将来候補とする。第三にAuth削除は認証済みServer workflowによる明示detachを第一防御、`SET NULL`相当を第二防御とし、Email一致による自動relinkを行わない。第四にcurrent Membership→domain User／Groupは`RESTRICT`相当、Auth mapping→Auth identityは`SET NULL`相当を候補とし、domain dataへ`CASCADE`を使用しない。第五にcurrent Membershipはauthorization用の最小active／nonactive markerを持ち、exact activeだけを許可する。完全status vocabularyは確定しない。第六にlocal DB testは既存Supabase CLI＋pgTAPを第一候補とし、remote／linked環境で実行不能なlocal-only guardを必須にする。最初のstructural packageへ`@supabase/supabase-js`を追加しない。User／Group組合せごとのcurrent一件、Userの複数Group所属、User単独unique禁止、statusをunique keyへ含めない、local contractはactual RLSの証明ではない境界を維持する。物理名、schema、SQL、migration、RLS、function、pgTAP file、command、Docker-compatible runtimeは未実装である。DockerについてはProduct Owner承認原文`Dockerについてはinstalled-stateの読み取り専用確認だけを承認する。install、起動、image download、local container／volume作成は承認しない。`に基づき確認だけを完了した。Docker CLI、Docker Desktop実行ファイル、bundled CLI、Docker service／process／登録済みアプリは未検出、WSL commandは存在、WSL詳細状態は権限制限で未確認である。これはDocker未installの可能性が高いことを示すが断定しない。権限昇格、install、起動、download、container／volume作成、cleanupは未実行・未承認のままとする。Docker-compatible runtimeが利用可能になるまでrelation-foundation実装を開始しない。actual RLSは`NOT READY`、M2 / M5は未合格、Video / PublicはOFF、M4-DS-04はHOLD / unpassed、M4-DS-05は未開始、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035最小境界だけ、`DEC-012`は`PROVISIONAL / EXPERT REVIEW`、`RSK-016`とMember除外 / Group削除feature OFFを維持する | DEC-037のimplementation-deferred境界を実装へ移さず、relation foundationの6候補とlocal-only test安全境界を確定し、DockerのPC操作を個別承認へ分離するため |
| DEC-039 | 2026-08-09 | CONFIRMED / CLOUD DEVELOPMENT FALLBACK / IMPLEMENTATION AND CONNECTION SEPARATELY GATED | Product Owner承認原文`5件すべての推奨案を承認する。`に基づき、local Docker-compatible Databaseを安定運用できない間の限定fallbackを確定する。第一にProduct Owner報告の既存`7bam-dev`はProduction、正式staging、友人βと兼用しないdisposableなisolated development専用環境とし、synthetic Test dataだけを候補にして実在する友人のEmail、写真、Video、作品、招待、利用履歴を入れない。第二にDEC-038のDocker-compatible runtime先行停止条件をrelation foundationのadditive構造検証だけに限って例外化し、stable domain User、nullable unique Auth mapping、Group、User／Group組合せごとのcurrent Membership一件の候補を越えてRLS、authorization helper、grant、history／Audit、Invite、Post、ZINE、Asset、Solo、Public、Videoへ拡張しない。local Docker検証を廃止せず、local disposable DB再現、empty DB migration、corruption fixture、remote誤実行guard、rollback／rebuild、restore rehearsalを検証負債として残す。第三にCLI loginとProject linkを別々の外部操作として実行直前の個別承認にし、接続前に対象Projectの表示名、用途、region、planを人間確認する。access token、Database password、API key、connection stringをRepository、tracked file、通常log、Chat、decision briefへ保存・転記せず、login／link承認をDatabase変更承認とみなさない。第四にschema変更はGit管理migrationだけを候補とし、file作成、静的監査、対象Project確認、適用preview、実適用を分離する。cloudへの実適用はmigration単位で毎回Product Owner承認を必要とし、初回候補はadditive relation／constraintだけ、drop、rename、truncate、reset、force、自動seed、corruption fixture、constraint一時解除、破壊的negative test、Dashboard手作業schema変更を禁止する。第五にcloud structural test合格は補助証拠に限定し、relation foundationだけでactual RLSやM2を合格にせず、RLS／helper／grant前にcloud-only継続かlocal runtime回復を再判断する。staging／Production／友人β前にはGitからの再現性、negative matrix、Backup／restore、Privacy、Securityを別Gateで要求する。本DecisionはCLI login／link、Secret取得・保存、schema、SQL、migration file、preview、適用、RLS、function、pgTAP、Docker、Project設定変更、実Data、Backup／restore、staging／Production、費用、deployを作成・実行・承認しない。actual RLSは`NOT READY`、M2 / M5は未合格、Video / PublicはOFF、M4-DS-04はHOLD / unpassed、M4-DS-05は未開始、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035最小境界だけ、`DEC-012`は`PROVISIONAL / EXPERT REVIEW`、`RSK-016`とMember除外 / Group削除feature OFFを維持する | local resource制約でM2全体を止め続けずに最小foundationだけを前進可能にしながら、cloud接続・適用・実Data・昇格を自動承認せず、未実行のlocal安全検証を成功扱いしないため |
| DEC-040 | 2026-08-10 | CONFIRMED / GROUP RELATION FOUNDATION MIGRATION TECHNICAL BOUNDARY / IMPLEMENTATION SEPARATELY GATED | Product Owner承認原文`6件すべての推奨案を承認する。`に基づき、最初のadditive relation-foundation migration作成前の6技術境界を確定する。第一にData APIへexposeしない`private` schema内へ`domain_users`、`groups`、`current_memberships`を置き、currentとhistory／Auditの責務を分離する。第二に三relationのprimary identityはDatabase生成random UUID v4候補とし、`domain_users`はidentityとnullable Auth mapping、`groups`はidentity、`current_memberships`はidentity、User／Group参照、NULL不可でdefault false候補のactive markerだけから開始し、PII、完全lifecycle、timestamp、tombstone detailを含めない。第三にAuth mappingをnullable uniqueかつ`auth.users` primary key参照／`SET NULL`相当、Membership参照をNULL不可／`RESTRICT`相当、User／Group pair全体をuniqueとし、User単独unique、statusを含むunique、domain dataへの`CASCADE`を禁止する。pair uniqueはUser、Group順、Group lookup用non-unique index一件を候補とする。第四に既存Test IDのstructural pgTAPは物理構造、constraint、複数Group所属、重複拒否、nullable mapping、Auth detach非cascadeだけをsynthetic transactionで検査し、RLS、corruption fixture、実Dataを含めない。第五にDatabase commandはlocal／linked対象を明示し、linked cloud testは別承認された補助証拠だけとし、linked commandを通常package scriptへ常設せず、connection string経路を最初のpackageへ追加しない。第六にmigration／test／repository guard file作成、offline静的監査、target／history確認、preview、apply承認、apply、synthetic test、closeoutを別Gateとし、drop、rename、truncate、reset、force、自動seed、Dashboard手作業schema変更、無承認down／repair／cleanupを行わず、必要時はadditive forward-fixを第一候補とする。本Decisionは技術境界だけを確定し、正式Work package／Test IDを新設せず、schema、SQL、migration file、RLS、function、grant、pgTAP file、preview、apply、Database test、Project変更、Secret、Backup／restoreを作成・実行・承認しない。actual RLSは`NOT READY`、M2 / M5は未合格、Video / PublicはOFF、M4-DS-04はHOLD / unpassed、M4-DS-05は未開始、Solo WorkspaceはPROVISIONAL、TST-034はDEC-035最小境界だけ、`DEC-012`は`PROVISIONAL / EXPERT REVIEW`、`RSK-016`とMember除外 / Group削除feature OFFを維持する | DEC-038／039の承認済み原則を、物理名、最小column、constraint／index、safe structural test、target明示、preview／apply分離へ限定して具体化し、linked環境での誤操作と未承認scope拡張を防いだ状態で次のstatic-only implementation packageを個別判断できるようにするため |
| DEC-041 | 2026-08-15 | CONFIRMED / EDITOR ASSET TRAY / NO NEW SCREEN OR ROUTE | βではAsset Libraryを独立画面・route・Product scopeとして追加せず、Group Homeの`SCR-GRP-001`から`SCR-EDT-001` Editorへ入り、Editor内のAsset trayで対象Groupに属するPhoto Assetを選択する。新しいScreen ID、Test ID、Work package IDは作成しない。Private Asset readはDEC-032の権威あるprivate parent reference pathと対象Groupの正確に`active`なMembershipを維持し、bare Asset IDや別Group参照だけで許可しない。Page単位lockと非破壊Placementを維持し、real-time共同編集へ拡張しない。Public、Video、自己所有Photoの被写体切り抜きSticker、他作者Sticker reuseは本Decisionで有効化せず、既存Gateを維持する。Figma書込みとRepository実装は別の明示承認とする | 既存Editorに含まれるAsset選択を独立Asset Libraryへ誤拡張せず、Private GroupとPhoto coreのβ境界、既存ID、未合格Gateを保ったまま画面・Flow・Design・Acceptanceの表現を一致させるため |
| DEC-042 | 2026-08-26 | CONFIRMED / GROUP MEMBERSHIP HELPER SECURITY REVIEW / IMPLEMENTATION AND APPLY SEPARATELY GATED | Product Owner承認済みSecurity Review判断1〜6として、helper identityを`private.is_active_group_member(target_group_id uuid) RETURNS boolean`に固定し、認証identityを内部解決する。対象Groupに対して、認証identityから正確に一件へmappingされたdomain Userと、そのUserの正確に一件のcurrent Membershipが存在し`is_active=true`の場合だけ`true`を返し、NULL identity、NULL target、unmapped User、Membership missing / inactive、別Group、重複・矛盾を含むその他すべては`false`とする。Mobile / API roleへprivate relationの直接read privilegeを与えないため`SECURITY DEFINER`を条件付き例外として承認し、`SET search_path = ''`と全relation / function referenceのschema qualificationを必須、dynamic SQLと`LEAKPROOF`を禁止する。static SQLで`ALTER OWNER`またはowner roleのhardcodeを行わない。将来の`CREATE FUNCTION`と`REVOKE EXECUTE FROM PUBLIC, anon, authenticated, service_role`は一transactionで行い、helper-only migrationでは`authenticated`その他owner外roleへの`EXECUTE` grant、RLS policy、RLS enablementを行わない。apply前の独立したread-only Gateでmigrationの`current_user` / `session_user`、`private.domain_users` / `private.groups` / `private.current_memberships`のexact owner、三ownerの一致、migration executorとの一致、prospective ownerのsuperuser / `BYPASSRLS` / `LOGIN` / API・Mobile-role状態を確認し、そのexact evidenceに対するProduct Owner承認を別Gate、Database applyをさらに別Gateとする。承認済みapply後も別のread-only Gateでactual helper ownerが承認roleと一致することを確認する。判断6の後続候補は、別途承認された場合に限るhelper-only三file static implementation、すなわち一つの新規helper migration、一つの新規focused helper pgTAP、既存`tests/repository.test.mjs` static guardの更新とする。既存`20260810000000` migrationと合格済み54-test Relation Foundation pgTAP fileは変更せず、productionのunique / boolean constraintを弱めず、duplicate / unknown corruption fixtureを作成しない。focused pgTAPはproduction constraintを弱めず構築できる状態だけを扱い、duplicate / unknown handlingは既存constraintの検証とexact-one実装のstatic inspectionに限定し、corruption behaviorは未検証のままとする。actual RLS negative integrationは後続の別Gateとする。本Decisionは当該三file実装またはその実行を承認しない。後続のfocused pgTAPはsignature、boolean behavior、`SECURITY DEFINER`、`LEAKPROOF=false`、empty `search_path`、qualification、ACL / transaction boundary、negative cases、exact-one active positive case、common private-relation ownerとのowner equalityを既存TST-004 / TST-061だけで検証候補にできるが、環境固有owner名をSQL / pgTAPへhardcodeしない。本DecisionはSQL、function、migration、Database execution、RLS policy / enablement、`authenticated`へのEXECUTE grant、owner承認、apply、外部操作を承認せず、linked / remote Supabase、Production、formal staging、real dataを変更しない。M2は未合格、actual RLSは未実装・未検証・`NOT READY`のままとする | DEC-037で未確定だった`SECURITY DEFINER`、search path、ACL、owner evidenceをfail-closedかつ最小権限で確定し、owner適格性の証拠承認、apply承認、post-apply owner確認を混同しないため |
| DEC-043 | 2026-08-28 | CONFIRMED / MINIMUM GROUP IDENTITY READ RLS BOUNDARY / IMPLEMENTATION AND APPLY SEPARATELY GATED | Product Owner承認済み判断1〜6として、最初のactual RLS対象を`private.groups(id)`を権威ある内部identityとして参照するid-onlyの`public.groups` Group identity readに限定する。将来の物理relationは`public.groups(id uuid PRIMARY KEY REFERENCES private.groups(id) ON DELETE RESTRICT)`だけを候補とし、Group settings、name、color、icon、timezone、mode、lifecycleその他のfieldを含めない。SELECT policyはrowの`id`を`private.is_active_group_member(id)`へ渡す条件だけを使用し、`authenticated`には`public.groups`への`SELECT`とhelperへの`EXECUTE`だけをpolicyと同じfuture migrationで付与する。`private.domain_users`、`private.groups`、`private.current_memberships`への直接privilege、`public.groups`への`INSERT` / `UPDATE` / `DELETE`、Group settings、Post、ZINE、Asset、corruption fixture、HTTP `NOT_FOUND`実装を含めない。既存PER-001 / PER-031、SEC-002 / SEC-008 / SEC-014、TST-004 / TST-061だけを使用し、新しいRequirement、Test ID、formal Work package、handoffを作成しない。本Decisionはdocs-only記録だけを承認し、SQL、relation、migration、RLS policy / enablement、grant実行、Database execution、test、linked / remote Supabase、Production、formal staging、real data、外部操作を承認しない。M2は未合格、actual RLSは未実装・未検証・`NOT READY`のままとする | 最初のactual RLS sliceを権威あるGroup identityの最小readへ限定し、private relationをData APIへ公開せず、write・settings・content・HTTP semantics・Database実行を後続の別Gateへ隔離するため |
| DEC-045 | 2026-09-07 | CONFIRMED / CODEX APP LOCAL IMPLEMENTATION PATH | DEC-029のOwner投入型Codex CLI経路を削除せず、Codex CLIまたはCodex appを同等のApproved Local Implementation Executorとして許可する。いずれも`C:\7bam`のlocal Repositoryを対象に、実装前のHEAD / branch / tracked diff確認、小さいtask単位、Product Ownerが実行内容を確認できること、実装後のdiff / test / Git status報告、実装と分離した独立reviewを必須とする。既存untrackedを勝手に変更・stageせず、commit / push / PR / deploy、linked / remote / production操作は別の明示承認を必要とする。本Decisionはproduct specification、DEC-044、security boundary、GitHub permissions、Cloudflare、DB schema、code、SQL、testを変更しない | Codex appで現在ログインしているProduct Ownerの正本アカウントを、可視性・小task・実装後報告・独立review・外部操作別承認というDEC-029の安全条件を保った正式なlocal implementation pathとして使用可能にするため |

## Decision対象

次はDecision logへ記録する。

- Product原則、β Scope、技術構成、認証。
- Database、Storage、公開範囲、データ保持、Admin権限。
- Video処理、Analytics、β配布。
- 大きなDesign変更。

小さなUI調整は、ScreensまたはDesign SystemのChange historyへ記録する。

## Change Request

新条件はCR-xxxとして登録し、次を順に確認する。

1. 変更要約。
2. Product。
3. UX。
4. Screen。
5. State。
6. Data。
7. Permission。
8. Analytics。
9. Test。
10. Operation。
11. Security。
12. Privacy。
13. Cost。
14. Migration。
15. 影響する正本文書。
16. Product原則との衝突。
17. 必要な人間判断。最大3問。
18. 承認。
19. 正本とLink更新。
20. Acceptance Test更新。
21. Version / Last updated更新。
22. 横断監査。

## Principle change

Product原則の変更が必要な場合、通常のCRとして更新しない。

~~~text
PRINCIPLE CHANGE REVIEW REQUIRED
~~~

を表示して停止し、Founder / Product Ownerの明示承認を求める。

## Status遷移

~~~text
PROPOSED
→ REVIEWED
→ APPROVED / REJECTED
→ IMPLEMENTED
→ VERIFIED
~~~

Decisionが撤回された場合は削除せずSUPERSEDEDにし、後継Decision IDを記録する。

## 変更権限

- Founder / Product Owner：Product、Scope、Design、公開の最終判断。
- 技術提案者 / Codex：根拠・比較・影響・推奨を提示できるが、承認を代行しない。
- 外部専門家：法務・Privacy・Security判断をレビューする。

## TBD

- GitHub導入後のIssue / PRとCR IDの接続方法。

## Risks

- 会話だけで決まり、Decision logへ反映されないこと。
- 旧仕様を削除して判断経緯を失うこと。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | PHASE 1〜3の明示判断を初期登録 |
| 0.1.1 | 2026-07-21 | PHASE 5でDecision IDとRequirement IDの責務を分離 |
| 0.1.2 | 2026-07-21 | DEC-008〜010としてAuth、Group timezone、Completion member snapshotを記録 |
| 0.1.3 | 2026-07-21 | DEC-011〜013として初期Public OFF、30日Retention、Completion確定条件を記録 |
| 0.1.4 | 2026-07-21 | DEC-014〜017としてEditor、Video、Auth、Group member同権限を記録 |
| 0.1.5 | 2026-07-21 | DEC-018〜020としてRecovery、Group設定・破壊操作、Platform Roleを確定 |
| 0.1.6 | 2026-07-21 | DEC-021として現行7bamと旧Mewri / 旧7bamの隔離を確定 |
| 0.1.7 | 2026-07-22 | DEC-022としてEditorのDoodle / Sticker機能と他作者再利用Gateを確定 |
| 0.1.8 | 2026-07-22 | DEC-023としてPage直接Doodle、固定Sticker、Photo切り抜き技術Gate、同一Group再利用を確定 |
| 0.1.9 | 2026-07-23 | DEC-024としてRepository検証型の長期Project handoff運用を確定 |
| 0.1.10 | 2026-07-23 | DEC-025として可視Local terminalのCodex CLI実装と指揮官再監査を確定 |
| 0.1.11 | 2026-07-23 | DEC-026としてiOS bundle identifierとApple / EAS外部設定deferを確定 |
| 0.1.12 | 2026-07-23 | DEC-027としてM4 HOLDと独立M5 read-only preflightへの切替を確定 |
| 0.1.13 | 2026-07-30 | DEC-028としてVideo inspection分離、同一object論理昇格、quarantine cleanup期限を確定 |
| 0.1.14 | 2026-07-30 | DEC-029としてOwner投入型CLI handoff、簡潔な結果報告、薄い独立再監査を確定 |
| 0.1.15 | 2026-07-31 | DEC-030としてServer発行identity、worker再計算、Clip / Thumbnailの二object一体Gateを確定 |
| 0.1.16 | 2026-08-03 | DEC-031としてmeasurement / production分離、24時間local staging、foreground retry、hash / job順序、Video Asset aggregate ownershipを確定 |
| 0.1.17 | 2026-08-03 | DEC-032としてPrivate readの帰属証拠、active-only Membership、metadata-free NOT_FOUND、Public配布前準備とActivation別Gateを確定 |
| 0.1.18 | 2026-08-03 | DEC-033としてTST-033のSolo owner evidence、operation分離、metadata-free NOT_FOUND、active-only accessを確定 |
| 0.1.19 | 2026-08-03 | DEC-034としてTST-058のrequested Group / Membership evidence、active-only Group、固有のmetadata-free NOT_FOUND、Invite発行との分離を確定 |
| 0.1.20 | 2026-08-04 | DEC-035としてPrivate Solo Completion、recipient-bound Invite lifecycle、RLS / Server責任分担、migration / environment境界をlocal preparation限定で確定 |
| 0.1.21 | 2026-08-08 | DEC-036としてdomain User tombstone、現在Membership / 履歴分離、重複・矛盾fail-closed、active-only lifecycleと非active保持境界を確定し、実装をdefer |
| 0.1.22 | 2026-08-08 | DEC-037としてGroup RLSのidentity mapping、Membership shape、二層防御、helper、grant、denial、negative test、additive migration境界を確定し、実装をdefer |
| 0.1.23 | 2026-08-08 | DEC-038としてGroup relation foundationの6技術判断を確定し、Docker installed-state確認結果と未承認操作を記録 |
| 0.1.24 | 2026-08-09 | DEC-039としてdisposable cloud development環境、relation foundation限定例外、接続・適用別承認、synthetic data、検証負債を確定 |
| 0.1.25 | 2026-08-10 | DEC-040としてrelation foundation migrationの物理名、最小column、constraint／index、structural test、target明示、preview／apply分離を確定し、実装を別Gateへ維持 |
| 0.1.26 | 2026-08-15 | DEC-041としてGroupから入るEditor内Asset tray、独立画面・route非追加、既存ID利用、非有効化scopeを確定 |
| 0.1.27 | 2026-08-26 | DEC-042としてGroup Membership helperのSECURITY DEFINER例外、empty search_path、ACL、owner evidenceと分離Gateを確定し、実装・applyをdefer |
| 0.1.28 | 2026-08-28 | DEC-043としてid-only public Group identity read、SELECT-only RLS、authenticated最小grant、private直接権限禁止と別Gate境界を確定 |
| 0.1.29 | 2026-09-07 | DEC-045として既存Codex CLI経路を維持したCodex appのApproved Local Implementation Executor追加を確定 |
