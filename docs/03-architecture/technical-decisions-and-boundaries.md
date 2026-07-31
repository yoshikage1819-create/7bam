# Technical Decisions and Service Boundaries

**Status:** DRAFT  
**Version:** 0.1.4
**Last updated:** 2026-07-31
**Owner:** Technical reviewer / Product Owner  
**Canonical responsibility:** 技術構成、Service境界、環境、CI、Error・Idempotencyの技術原則  
**Related documents:** [Data model](data-model.md)、[Security](access-privacy-security.md)、[Recovery](../05-operations/recovery-migrations-rollbacks.md)  
**Source references:** SRC-001、Expo / Supabase / Resend / OWASP / OpenAI公式資料  
**Decision references:** DEC-001〜DEC-003、DEC-008、DEC-014〜DEC-020、DEC-028、DEC-030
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

## Authentication / Invite案

1. active Group Memberが招待を作成する。Group Admin専用操作にしない。
2. 一回限り・期限付きtokenを発行し、hashだけ保存する。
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
