# Technical Decisions and Service Boundaries

**Status:** DRAFT  
**Version:** 0.1.9
**Last updated:** 2026-08-10
**Owner:** Technical reviewer / Product Owner  
**Canonical responsibility:** 技術構成、Service境界、環境、CI、Error・Idempotencyの技術原則  
**Related documents:** [Data model](data-model.md)、[Security](access-privacy-security.md)、[Recovery](../05-operations/recovery-migrations-rollbacks.md)  
**Source references:** SRC-001、Expo / Supabase / Resend / OWASP / OpenAI公式資料  
**Decision references:** DEC-001〜DEC-003、DEC-008、DEC-014〜DEC-020、DEC-028、DEC-030、DEC-035、DEC-037〜DEC-040
**Requirement IDs:** ARC-001〜ARC-014

## 推奨Stack

| Layer | Choice | Status |
|---|---|---|
| Mobile | Expo + React Native + TypeScript | CONFIRMED |
| Navigation | Expo Router | PROVISIONAL |
| Development build | Expo development build / EAS Build | PROVISIONAL |
| Backend | Supabase | CONFIRMED |
| Database | Managed PostgreSQL | CONFIRMED |
| Authentication | Supabase Auth + Email OTP | CONFIRMED for beta |
| Authorization | PostgreSQL RLS + critical server functions | CONFIRMED |
| Media | Supabase Storage private buckets | PROVISIONAL |
| Analytics | First-party event table / controlled append function | PROVISIONAL |
| Monitoring | Supabase logs + privacy-reviewed error monitor | TBD |
| CI | GitHub Actions | PROVISIONAL / external setup approval required |
| Distribution | TestFlight | CONFIRMED |

公式根拠：

- Expo EAS: https://docs.expo.dev/eas/
- Expo development builds: https://docs.expo.dev/develop/development-builds/introduction/
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Storage access control: https://supabase.com/docs/guides/storage/security/access-control

## Architecture原則

| ID | Requirement |
|---|---|
| ARC-001 | UI、DB、Storageの各層でPrivate / Public境界を一致させる。 |
| ARC-002 | Client入力、Client role、Clientの完了表示を信頼境界にしない。 |
| ARC-003 | service role keyをMobile appへ置かない。 |
| ARC-004 | Critical transitionはServer transactionで実行する。 |
| ARC-005 | Public ReaderはPrivate production table / objectを直接参照しない。 |
| ARC-006 | 破壊的migrationをβ初期に行わない。 |
| ARC-007 | Retry対象mutationはIdempotentにする。 |
| ARC-008 | Local / staging / productionを論理・物理的に分離する。 |
| ARC-009 | VideoはM5検証合格前にproductionで有効化しない。 |
| ARC-010 | 外部書込み・課金・secret・deployは人間承認後だけ行う。 |
| ARC-011 | 監視・分析へMedia内容やComment本文を送らない。 |
| ARC-012 | Feature flagは権限の代替にしない。 |
| ARC-013 | Database BackupとStorage object copyを分離し、独立Access、暗号化、inventory / checksum、restore testを持つ。 |
| ARC-014 | Group Membershipに管理Role差を作らず、7bam全体のPlatform RoleをGroup権限と分離する。 |

## Service boundary

### Mobile client

- UI、Camera / Picker、端末側Photo / Video準備。
- User sessionの利用。
- Serverへ意図とidempotency keyを送る。
- RLSまたはServer functionの結果を表示する。
- Permission、Completion、PublicationをClientだけで確定しない。

### Supabase Auth

- Session、user identity。
- 招待済みuserだけのsignup / claim flow。
- βの本人認証はEmail OTP（一回限りの認証コード）。Magic LinkとSign in with Appleは初期βへ入れない。
- custom SMTPはResend。6桁OTPは10分で失効、再送は同一Email 60秒、Project全体30通/時。
- Sessionは最大30日。Account削除、Member削除、権限変更等は15分以内の再認証を要求し、停止・削除時は全Sessionを即時失効する。
- Resend account、Domain / DNS、SMTP secretの作成・設定は人間承認後だけ行う。

### PostgreSQL / RLS

- Group membership、Post、ZINE、Page、Approval、Platform role、auditの正本。
- Private dataのobject-level authorization。
- Critical transitionのtransactionとrevision check。

### Storage

- Private Photo / processed Video / Thumbnail。
- Video quarantineではprocessed Clipと選択済みdevice-generated Thumbnailを、一つのjobで結ぶ別々のimmutable objectとして扱う。
- Public snapshot用の公開可能derivative。
- DBのAsset recordなしにobjectを正規Assetとして扱わない。
- Database Backupにはobject本体が含まれないため、独立Access境界へ暗号化日次copyし、30日保持する。

### Server functions

候補：

- invite claim。
- lock acquire / renew / release。
- post commit。
- Completion proposal / approval / completion。
- Group settings save / Member removal proposal / Group delete proposal。
- Public snapshot build request。
- Platform role change / Incident access grant。
- Theme correction。
- analytics append。

関数追加は入力schema、auth、authorization、idempotency、audit、failure result、testを定義してから行う。

### DEC-035 RLS / Server function responsibility

- 単純なPrivate row readはRLSを必須防御とし、Group / Membership / resource relationをDB側で検証する。
- Invite発行、claim、Membership作成等の複数row原子的変更は、認証済みServer function / DB transactionへ分離する。
- Mobileへservice roleを置かず、UI / feature flagを権限の代替にしない。unauthorizedとnonexistentを不要に区別してresource存在情報を漏らさない。
- RLSとServer functionの両方へnegative integration testを要求する。
- SQL、policy名、function名、security definer / invoker設定は後続技術選定とする。Actual RLS、Server function、schema、dependencyは未実装である。

### Media validation worker

Videoの実時間・codec・size・thumbnailを検証する境界。認証済みServer orchestrationがopaque object keyとidempotency scopeを発行し、isolated workerが保存済みClip / Thumbnail bytesからSHA-256・bytesを独立再計算して権威ある検証結果を作る。Client申告は暫定値としてだけ扱い、両objectの合格前に正規Assetへ昇格しない。採用ServiceはTBDで、新規Service・課金・secret・個人データ移転の承認が必要。

## Environment

| Environment | Purpose | Data | External effect |
|---|---|---|---|
| local | Mock / fixtureによる画面・unit test | 実User data禁止 | なし |
| staging | Auth、RLS、upload、migration、restore rehearsal | 合成・同意済みTest data | 限定 |
| production | 承認済みβ | β参加者data | 人間承認必須 |

Rules：

- Project、database、bucket、secretをenvironment間で共有しない。
- Production dataをlocalへcopyしない。
- stagingで未検証のmigrationをproductionへ適用しない。
- Preview buildはstagingへだけ接続する。
- environment名やURLをsource codeへ直書きしない。

DEC-035の準備順序：

1. 外部接続なしのlocal scaffoldとtest harnessを最初の候補とする。
2. synthetic Test dataでlocalを検証してから、人間承認済みのisolated stagingでRLS、migration、restoreを検証する。
3. schemaとRLS policyはGit管理されたmigrationだけで変更し、migration適用は毎回人間承認とする。environmentごとに承認を分ける。
4. 初回releaseへdestructive drop / renameを入れず、staging適用前に検証項目と復旧手順を記録する。
5. 安全に戻せる場合はrollbackし、data lossの恐れがある場合はforward-fixする。
6. Production接続、Backup、費用、Secret、deployは別Gateとする。

Account、Project、region、plan、billing、CLI version、具体的directory / file名は未確定である。DEC-035はSupabase / Resend接続、migration適用、外部書込みを承認しない。

### DEC-037 Group RLS technical boundary

1. Auth identityとは別のstableでopaqueなdomain Userを持ち、Auth mappingはnullableかつuniqueとしてAuth削除時に切り離せるようにする。Auth IDのdomain User IDへの直接使用は採用せず、独立mapping relationはmulti-identity等が必要になった場合の将来候補とする。物理field / relation / FK方式は未確定である。
2. current MembershipはUserとGroupの組合せごとに一件だけとし、history / Auditを分離する。一つのUserは複数Groupへ同時所属でき、User全体を一Groupへ制限しない。
3. 正常writeでは重複を作らせず、readでもcurrent evidenceのexact-oneと、その一件だけが正確に`active`であることを要求する。duplicate / contradiction時はfail-closedとし、constraintだけまたは単純なactive存在確認だけへ依存しない。
4. Group-read RLSはnon-exposed boolean authorization helperを第一候補とする。helperは認証identityを内部解決し、target Groupだけを入力候補としてbooleanだけを返す。`SECURITY INVOKER` / `DEFINER`、owner、`search_path`等は未確定で、`DEFINER`採用時は別Security Reviewを必要とする。
5. explicit minimum grantsとinternal境界を採用し、`anon` / `PUBLIC`へ不要な権限を与えず、internal identity、Membership、history、Audit、helperをData APIへ直接公開しない。Mobileへservice roleを置かず、grantとRLSを別々にtestする。
6. DB / RLSはunauthorizedとnonexistentをともに0 row相当とし、App / Serverは同一のmetadata-freeな`NOT_FOUND`へ変換する。service role等による存在確認fallbackを行わず、HTTP status / field名は未確定とする。
7. minimum negative-test matrixにはunauthenticated、非Member、別Group、inactive、missing、duplicate、contradiction、Auth mapping欠落、tombstone、object ID差替え等を含める。local contract合格をactual RLSの証明にせず、fixture、pgTAP / 別harnessは未確定とする。
8. 初回migrationはadditiveに段階化し、destructive drop / renameを行わない。synthetic local検証後だけ別途承認されたisolated stagingへ進み、environmentごとのmigration適用に毎回人間承認を要求する。data loss Risk時は無理なrollbackよりforward-fixを優先する。

DEC-037はschema、table、column、field、constraint、index、SQL、migration file、RLS policy、function、pgTAP、runtime、外部接続を実装・承認しない。Actual RLSは`NOT READY`、M2は未合格のままとする。

### DEC-038 Group relation foundation technical boundary

1. User、Group、Membershipのphysical IDはDatabase生成random UUID v4を第一候補とし、Auth identityとは別にする。型名、生成式、物理名、migrationは未確定である。
2. 最小βはdomain User内のnullable unique Auth mappingを第一候補とし、独立mapping relationはmulti-identity、複数provider、mapping履歴が必要になった場合の将来候補とする。Auth IDをdomain User IDへ直接使用せず、mapping欠落、duplicate、tombstoneはfail-closedとし、Email一致だけの自動relinkを行わない。
3. Auth削除は認証済みServer workflowによる明示detachを第一防御、`SET NULL`相当を第二防御とする候補であり、domain User、Membership、Group、作品、Auditへ`CASCADE`しない。
4. current Membership→domain User／Groupは`RESTRICT`相当、Auth mapping→Auth identityは`SET NULL`相当を第一候補とする。User／Group組合せごとのcurrent一件、User単独unique禁止、複数Group所属、statusをunique keyへ含めない境界を維持する。
5. current Membershipはauthorization用の最小active／nonactive markerを第一候補とし、exact activeだけを許可する。完全status vocabulary、enum、再参加transition、retentionは未確定である。
6. local DB testは既存Supabase CLI＋pgTAPを第一候補とし、remote／linked環境で実行不能なlocal-only guardを必須にする。最初のstructural packageへ`@supabase/supabase-js`を追加せず、corruption fixtureはProduction constraintを恒久的に弱めない。Docker-compatible runtimeが利用可能になるまでrelation-foundation実装を開始しない。

Dockerのinstalled-state読み取り確認は2026-08-08に完了した。Docker CLI、Docker Desktop実行ファイル、bundled CLI、Docker service／process／登録済みアプリは未検出であり、WSL commandは存在するが詳細状態は権限制限で未確認である。Docker未installの可能性が高いが断定しない。install、起動、image download、container／volume作成、cleanup、権限昇格は未実行・未承認のままとする。DEC-038はschema、SQL、migration、RLS、function、pgTAP file、command、runtime、外部接続を実装・承認しない。actual RLSは`NOT READY`、M2は未合格のままとする。

### DEC-039 Cloud development fallback

1. Product Owner報告の既存`7bam-dev`をdisposableなisolated development専用環境とし、Production、正式staging、友人βと兼用しない。synthetic Test dataだけを候補にし、実在する友人のEmail、写真、Video、作品、招待、利用履歴を入れない。
2. DEC-038のDocker-compatible runtime先行停止条件は、relation foundationのadditive構造検証に限って例外化する。stable domain User、nullable unique Auth mapping、Group、User／Group組合せごとのcurrent Membership一件を越えて、RLS、helper、grant、history／Audit、Invite、Post、ZINE、Asset、Solo、Public、Videoへ拡張しない。local検証負債は廃止しない。
3. CLI loginとProject linkは別々の外部操作として実行直前に個別承認を必要とし、接続前に表示名、用途、region、planを人間確認する。SecretをRepository、tracked file、通常log、Chat、decision briefへ保存・転記せず、接続承認をDatabase変更承認とみなさない。
4. schema変更はGit管理migrationだけを候補とし、file作成、静的監査、対象Project確認、preview、実適用を分離する。実適用はmigration単位で毎回Product Owner承認を必要とし、drop、rename、truncate、reset、force、自動seed、corruption fixture、constraint一時解除、破壊的negative test、Dashboard手作業schema変更を禁止する。
5. cloud structural testは補助証拠に限定する。local disposable DB再現、empty DB migration、corruption fixture、remote誤実行guard、rollback／rebuild、restore rehearsalを検証負債として残し、relation foundationだけでactual RLSやM2を合格にしない。RLS／helper／grant前にcloud-only継続かlocal runtime回復を再判断し、staging／Production／友人β前には再現性、negative matrix、Backup／restore、Privacy、Securityを別Gateとする。

DEC-039はCLI login／link、Secret、schema、SQL、migration file、preview、適用、RLS、function、pgTAP、Docker、Project設定変更、実Data、Backup／restore、staging／Production、費用、deployを作成・実行・承認しない。actual RLSは`NOT READY`、M2は未合格のままとする。DEC-038の6技術判断とlocal-only corruption test境界は、明示したcloud foundation例外以外では維持する。

### DEC-040 Group relation foundation migration technical boundary

1. Data APIへexposeしない`private` schemaへ`domain_users`、`groups`、`current_memberships`を置き、currentとhistory／Auditを物理名でも分離する。現行exposed schema設定は変更しない。
2. Database生成UUID v4候補を三relationのidentityとし、nullable Auth mapping、User／Group参照、NULL不可／default false候補のactive markerだけを最初のcolumn setにする。PII、完全lifecycle、timestamp、tombstone detailを追加しない。
3. nullable unique Auth mapping／`SET NULL`相当、NULL不可Membership FK／`RESTRICT`相当、User／Group pair unique、Group lookup用non-unique indexを候補とする。User単独unique、status込みunique、domain dataへの`CASCADE`を禁止する。
4. structural pgTAP候補は物理構造、constraint、複数Group所属、重複拒否、nullable mapping、Auth detach非cascadeをsynthetic transactionで検査し、RLS、corruption fixture、実Dataを含めない。
5. Database commandはlocal／linked targetを明示し、linked testを通常package scriptへ常設せず、connection string経路を最初のpackageへ追加しない。linked cloud testは別承認の補助証拠だけとする。
6. migration／test／repository guard file作成、offline静的監査、target／history確認、preview、apply承認、apply、synthetic test、closeoutを別Gateにする。drop、rename、truncate、reset、force、自動seed、Dashboard手作業schema変更、無承認down／repair／cleanupを行わず、必要時はadditive forward-fixを第一候補とする。

DEC-040は物理技術境界だけを確定する。正式Work package／Test ID、schema、SQL、migration file、RLS、function、grant、pgTAP file、preview、apply、Database test、Project変更、Secret、Backup／restoreを作成・実行・承認しない。actual RLSは`NOT READY`、M2は未合格のままとする。

## Authentication / Invite案

1. active Group Memberが招待を作成する。Group Admin専用操作にしない。
2. 一つのEmail recipient identityへ固定した一回限り・期限付きtokenを発行し、raw tokenではなく照合用hashだけ保存する。未使用時のrevocationとcreation idempotencyを要求する。
3. UserがSupabase AuthのEmail OTPで本人確認する。
4. Server functionがinviteとidentityをtransactionで照合する。
5. 同じrequestの再送は同一Membershipを返す。
6. tokenを利用済みにする。

Email OTPとResend運用値はDEC-008 / DEC-016で確定。M2ではstaging deliverability、generic error、rate limit、session失効を検証する。

## Idempotency

対象：

- Invite claim。
- Post commit。
- Video promotion。
- Page save。
- Completion proposal / approval。
- Publication。
- Delete request。
- Analytics event。

Idempotency recordはactor、operation、key、request hash、result reference、status、expiryを持つ候補。別内容で同じkeyが来た場合は拒否する。

## Concurrency

- Pageはrevision numberまたはupdated_atだけでなく、Server比較可能なversionを持つ。
- Page saveはexpected versionを要求する。
- Page lockはlease tokenを持ち、所有者以外がreleaseできない。
- Completion proposalは対象revisionを固定する。
- Public snapshotはCompleted revisionからのみ生成する。

## Error contract

User向け分類候補：

- authentication_required。
- invitation_invalid / expired / used。
- permission_denied。
- conflict。
- lock_held / lock_expired。
- validation_failed。
- upload_failed。
- rate_limited。
- temporarily_unavailable。
- unknown。

Error responseへsecret、SQL、stack trace、private object pathを含めない。User message、retryable、safe next action、correlation idを持つ。

## CI / Test / Preview

PRまたは変更単位で、設定後に次を実行する。

- format。
- lint。
- typecheck。
- unit test。
- RLS / permission integration test。
- non-destructive build。
- Markdown link / Requirement ID check。

Deploy、migration適用、production build配布は自動CIへ含めず、人間承認Gateを置く。E2EはMaestroを候補とする。

## Monitoring

最低限：

- Auth / invite失敗率。
- API / function error。
- upload / validation failure。
- RLS denial異常。
- Public snapshot failure。
- storage / egress急増。
- Database / Storage Backup失敗、inventory / checksum不一致、restore RPO / RTO超過。

Sentry等を使う場合は、PII scrub、Media除外、retention、第三者委託をReviewする。承認された監視手段がない場合、外部β配布を停止する。

## Vendor lock-in / migration

| Area | Lock-in | Mitigation |
|---|---|---|
| Expo | 中 | React Native / TypeScriptを維持し、EAS固有処理を境界化 |
| Supabase DB | 低〜中 | PostgreSQL schema / migrationをGit管理 |
| Supabase Auth | 中 | User identityとdomain profileを分離 |
| Resend SMTP | 低 | 標準SMTP接続に限定し、Auth domain modelへprovider固有IDを保存しない |
| Supabase Storage | 中 | Asset台帳とportable object keyを維持 |
| Secondary backup Storage | 低〜中 | S3互換等のportable copy、inventory / checksum、provider固有IDをdomain modelへ保存しない |
| Video worker | TBD | provider固有URLをdomain modelへ保存しない |

## Cost control

- 最大5秒Videoのprocessed Clipと選択済みdevice-generated Thumbnailだけを保存。
- User / Group別quota候補。
- Object size / MIME / durationをServer検証。
- Data Saverでpreload / autoplayを止める。
- storage、egress、failed upload、public trafficを観測する。
- Database Backup世代とStorage backup容量・copy失敗を観測する。
- Hard quota値は利用計画とUX承認後に確定する。

## TBD

- Video worker。
- Monitoring service。
- 実Repository commands。
- Quota、rate limit、timeout。

## Risks

- Supabaseを採用しただけでRLSが正しいとみなすこと。
- Expo Video再生機能をTrim / Export機能と誤認すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | 承認済み技術構成と境界の初稿 |
| 0.1.1 | 2026-07-21 | DEC-008に基づきSupabase Auth + Email OTPをβ方式として確定 |
| 0.1.2 | 2026-07-21 | DEC-014〜017のEditor / Video / Resend / Group権限方針を反映 |
| 0.1.3 | 2026-07-21 | DEC-018〜020のBackup境界、Group governance、Platform Roleを反映 |
| 0.1.4 | 2026-07-31 | DEC-028 / DEC-030のVideo orchestration、worker再検証、二object quarantine境界を反映 |
| 0.1.5 | 2026-08-04 | DEC-035のRLS / Server transaction責任分担と、外部接続なしlocalからisolated staging、別Gateのproductionへ進むmigration / environment境界を追加 |
| 0.1.6 | 2026-08-08 | DEC-037のGroup RLS identity、Membership、exact-one、helper、grant、denial、negative test、additive migration技術境界を追加 |
| 0.1.7 | 2026-08-08 | DEC-038のGroup relation foundation 6判断、Docker読み取り確認結果、runtime個別承認境界を追加 |
| 0.1.8 | 2026-08-09 | DEC-039のdisposable cloud development、relation foundation限定例外、接続・適用別Gate、検証負債を追加 |
| 0.1.9 | 2026-08-10 | DEC-040のinternal relation、最小column、constraint／index、structural test、target明示、preview／apply別Gateを追加 |
