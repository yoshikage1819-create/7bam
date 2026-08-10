# Backup, Recovery, Migration, and Rollback

**Status:** DRAFT  
**Version:** 0.1.7
**Last updated:** 2026-08-10
**Owner:** Technical / Operations / Product Owner  
**Canonical responsibility:** Backup、Restore、Migration、Rollback、Production data保護  
**Related documents:** [Technical decisions](../03-architecture/technical-decisions-and-boundaries.md)、[Data model](../03-architecture/data-model.md)、[Operations](beta-operations-admin-analytics.md)  
**Source references:** Supabase公式Database Backup / Storage download資料、SRC-001  
**Decision references:** DEC-001、DEC-018、DEC-035、DEC-037〜DEC-040
**Requirement IDs:** OPS-BKP-001〜OPS-BKP-012、OPS-MIG-001〜OPS-MIG-010

## Objectives

- 誤操作、migration失敗、Service障害から復旧できる。
- Backupが存在するだけでなく、stagingへ復元できることを確認する。
- App、DB、Storageのversion差をRollback時に管理する。
- Production dataへ破壊的変更を直接適用しない。

Supabase公式Backup資料：

https://supabase.com/docs/guides/platform/backups

Storage object取得：

https://supabase.com/docs/guides/storage/management/download-objects

| Evidence | 確認日 | Source更新日 | 確度 | 7bamへの適用 |
|---|---|---|---|---|
| Supabase Database BackupはStorage APIのobject本体を含まない。有料Planは日次Backupを提供する | 2026-07-21 | 公式Page上で明示確認できず | High / official | DBとAssetを別Backupにする直接根拠 |
| Supabase StorageはCLI / S3互換clientでobjectをcopyできる | 2026-07-21 | 公式Page上で明示確認できず | High / official | portableなsecondary copy候補。具体providerとcommandはM0後に承認 |

費用影響はSupabase有料Planとsecondary Storage容量・転送。Vendor lock-inはDBが低〜中、Storage copyがS3互換等なら低〜中、移行難易度は中。Plan、価格、保持仕様は変更され得るため契約直前に再確認する。独立Backup先へのPrivate Media送信はPrivacy / 委託先Review対象とする。

## Backup scope

| Layer | Backup / source of recovery | Status |
|---|---|---|
| Application code | Git commit / reviewed release | PROVISIONAL |
| Database schema | migration files in Git | CONFIRMED direction |
| Database data | Supabase有料Planの毎日Backup + migration前approved export | CONFIRMED policy / external setup gate |
| Storage objects | 独立Access境界への暗号化日次copy + inventory / checksum | CONFIRMED policy / provider approval gate |
| Public snapshot | source revision + derivative inventory | PROVISIONAL |
| Configuration | Git管理対象 + secret値を含まないenvironment inventory | CONFIRMED direction |
| Secrets | 値をBackupへ複製せず、approved secret managerと再作成ownerを記録 | CONFIRMED direction / external setup gate |

Database BackupはStorage object本体を含まない。DB metadataとStorage copyを同じbackup run ID / inventory時点で対応付ける。Supabase Project削除ではprovider側Backupも失われるため、Project削除はProduction禁止操作とし、明示承認と事前exportなしに実行しない。

## RPO / RTO

- RPO目標：24時間以内。
- RTO目標：Incident宣言から、検証・承認済みの復旧環境でβ参加者がCore dataを安全にreadできるまで24時間以内。

これは7bamのβ目標でありprovider保証ではない。月1回の復元演習で実測し、24時間を超えた場合は原因と改善を記録する。β配布前の初回演習が失敗した場合はNo-Goとする。

## Backup checklist

OPS-BKP-001：

- Backup対象、実行時刻、retention、owner。
- DBとStorageの対応version。
- encryption / access。
- restore先。
- 成功 / failure alert。
- 最終restore test。

OPS-BKP-002：migration前に対象environmentのBackup状態を確認する。  
OPS-BKP-003：Production restoreを最初の検証場所にしない。  
OPS-BKP-004：Backup fileやsigned URLを公開Chat / Issueへ貼らない。  
OPS-BKP-005：DB BackupとStorage object inventoryの対応時点を記録する。  
OPS-BKP-006：Backup / restore権限を最小化し、操作をAuditする。  
OPS-BKP-007：Backup failureとStorage欠落を検知・通知する。  
OPS-BKP-008：β開始前にstaging restore testを成功させる。
OPS-BKP-009：Database Backupを毎日取得し、利用可能な世代と最終成功時刻を毎日確認する。  
OPS-BKP-010：Private Storage objectを独立Access境界へ暗号化日次copyし、copyを30日保持する。Access keyはApp / Mobileと共有しない。  
OPS-BKP-011：月1回、Productionを上書きしないisolated stagingへDBとStorageを復元し、inventory / checksum、RLS negative test、Core readを検証する。  
OPS-BKP-012：RPO / RTO各24時間、Backup失敗alert、pre-migration確認、restore結果をAudit可能なrun recordへ残す。

## Restore rehearsal

1. Incidentまたは検証対象の時点を選ぶ。
2. 新しいstaging / isolated projectを準備する。外部作成は承認必須。
3. DBを復元する。
4. schema versionを確認する。
5. 対応するStorage copyを復元する。
6. Storage inventory / checksumとAsset recordを照合する。
7. RLSを適用し、negative testを実行する。
8. Core flowのreadを確認する。
9. RPO / RTO、欠落、時間、手作業を記録する。
10. Product OwnerがProduction復旧手順を承認する。

## Migration rules

| ID | Rule |
|---|---|
| OPS-MIG-001 | migration fileをGitで順序管理する。 |
| OPS-MIG-002 | 手作業でProduction schemaだけを変更しない。 |
| OPS-MIG-003 | 追加 → backfill → read切替 → write切替 → 旧field廃止の順を基本とする。 |
| OPS-MIG-004 | 初回releaseで破壊的drop / renameを行わない。 |
| OPS-MIG-005 | migrationはstaging data copyではなく安全なTest dataで検証する。 |
| OPS-MIG-006 | RLS policy変更をschema変更と同じRiskで扱う。 |
| OPS-MIG-007 | migration前後のrow count、constraint、permissionを検査する。 |
| OPS-MIG-008 | migration適用は人間承認。 |
| OPS-MIG-009 | rollbackまたはforward-fix手順なしに適用しない。 |
| OPS-MIG-010 | App旧versionとの互換期間を定義する。 |

### DEC-035 local preparation boundary

- schemaとRLS policyはGit管理されたmigrationだけで変更する。
- 最初の候補は外部接続なしのlocal scaffoldとtest harnessまでとし、最初からProductionへ接続しない。
- synthetic Test dataでlocalを検証し、人間承認後のisolated stagingでmigration、RLS negative test、restore rehearsalを行う。
- migration適用はenvironmentごとに毎回人間承認を必要とし、初回releaseへdestructive drop / renameを入れない。
- staging適用前に検証項目と復旧手順を記録する。安全に戻せる場合はrollbackし、data lossの恐れがある場合はforward-fixする。
- Production接続、Backup、費用、Secret、deployは別Gateとする。account、Project、region、plan、billing、CLI version、具体的directory / file名、production commandは未確定である。

DEC-035はmigration file、schema、SQL、RLS policy、test harness、外部environmentを作成せず、migration適用、restore、Backup設定、deployを承認しない。

## Rollback strategy

### Application

- 前の承認済みBuildを保持する。
- 新機能は必要に応じfeature flagで停止可能にする。
- DB schemaは少なくとも一つ前のApp versionと互換にする。
- TestFlightでの配布停止 / 新build配布は人間承認。

### Database

- 安全なdown migrationがない場合、無理に逆変換せずforward-fixする。
- Data lossを伴うdown migrationを実行しない。
- 実行前Backupとrestore pathを確認。

### DEC-037 additive first-migration boundary

- 初回のGroup RLS migrationはadditiveに段階化し、destructive drop / renameを行わない。
- relation準備、identity / FK / uniqueness、helper hardening、RLS default-deny、minimum grantsは具体的適用順序を別のimplementation-boundary preflightで比較し、このDecisionでは物理schemaやmigration fileを確定しない。
- synthetic dataによるlocal negative test合格後だけ、別途人間承認されたisolated stagingを候補にできる。local contract合格はactual RLS合格の代替にしない。
- migration適用はenvironmentごとに毎回人間承認を必要とし、staging / Production操作、Backup / restore command、account / Project / Secretは別Gateとする。
- data loss Riskがある場合は無理なrollbackよりforward-fixを優先し、Production constraintを弱めるcorruption fixtureを使用しない。

DEC-037はmigration file、SQL、schema、constraint、index、RLS policy、function、pgTAP、test harness、外部environmentを作成せず、migration適用、restore、Backup設定、deployを承認しない。

### DEC-038 relation-foundation local test boundary

- relation foundationのlocal DB structural testは、Docker-compatible runtimeが利用可能になり、別途承認された場合だけlocal disposable DBを候補にできる。remote／linked／staging／Productionを対象にせず、local-only guardが一つでも確認できなければ実行しない。
- corruption fixtureはtest transactionまたは一時local状態へ限定し、rollbackまたはlocal DB再作成で消す候補とする。Production constraintを恒久的に弱めず、migration、SQL、pgTAP file、command、Docker操作はこのDecisionで作成・承認しない。
- Docker installed-stateの読み取り確認だけは完了したが、Docker未検出は未installの可能性を示すだけである。install、起動、image download、container／volume作成、cleanupは未承認であり、runtime利用前に個別承認を要する。

### DEC-039 cloud development fallback boundary

- Product Owner報告の既存`7bam-dev`は、Production、正式staging、友人βと兼用しないdisposableなisolated development専用環境とする。synthetic Test dataだけを候補にし、実在する友人Dataを入れない。
- DEC-038のlocal runtime先行停止条件はrelation foundationのadditive構造検証に限り例外化するが、local disposable DB再現、empty DB migration、corruption fixture、remote誤実行guard、rollback／rebuild、restore rehearsalを検証負債として残す。
- schema変更はGit管理migrationだけを候補とし、file作成、静的監査、対象Project確認、preview、実適用を分離する。cloudへの実適用はmigration単位で毎回Product Owner承認を必要とする。
- 初回候補はadditive relation／constraintだけとし、drop、rename、truncate、reset、force、自動seed、corruption fixture、constraint一時解除、破壊的negative test、Dashboard手作業schema変更を禁止する。
- cloud結果は補助証拠であり、isolated staging、restore、actual RLS、M2合格の代替にしない。RLS／helper／grant前とstaging／Production／友人β前に別Gateを置く。

DEC-039はCLI login／link、Secret、migration file、preview、適用、Project変更、Backup／restore、cleanupを実行・承認しない。接続と各外部書込みは別承認とする。

### DEC-040 relation-foundation migration execution boundary

- 最初のcandidateは`private` schemaの三additive relation、最小column、unique／FK／index、safe structural testだけに限定し、RLS、helper、grant、history／Audit、他Entityを含めない。
- migration／test／repository guard file作成、offline静的監査、linked target／migration history確認、preview、migration単位のapply承認、apply、synthetic structural test、docs-only closeoutを別Gateにする。
- Database commandはlocal／linked targetを明示する。linked testは別承認された補助証拠だけとし、通常package scriptへ常設せず、connection string経路を最初のpackageへ追加しない。
- drop、rename、truncate、reset、force、自動seed、Dashboard手作業schema変更、corruption fixture、constraint一時解除、破壊的negative test、無承認down／repair／cleanupを禁止する。
- target不一致、未知migration／Data／schema、Secret／password要求、費用、Project設定変更、destructive operationがあれば停止する。適用後の訂正はdata loss Riskのあるdownよりadditive forward-fixを第一候補とし、Project rebuild／cleanupは別承認とする。

DEC-040はmigration file、preview、apply、Database test、Project変更、Backup／restoreを実行・承認しない。local empty DB再現、corruption、rollback／rebuild、restore負債とactual RLS `NOT READY`を維持する。

### Public snapshot

- 新snapshotをhiddenにし、前versionへrouteを戻せる構造候補。
- Private production revisionを変更しない。
- Takedownは公開停止であり、直ちにsource削除しない。

### Video

- Video feature flagをOFF。
- 新uploadを停止。
- quarantine / failed jobを保全し、勝手に再処理しない。
- Photo core flowを継続可能にする。

## Incident severity

Critical：

- Private data公開。
- Auth / Permission bypass。
- Data消失。
- Backup破損 / 復旧不能。

High：

- Core flow不能。
- 誤った公開範囲。
- migration / rollback不能。

Criticalではβ配布と対象機能を止める。復旧作業自体が削除・Production変更を伴う場合も人間承認を得る。

## Production protection

- Production project名を明示する。
- stagingと異なるcredentials。
- destructive commandのtargetを表示して再確認。
- wildcard / broad path deletion禁止。
- 最後のPlatform Admin保護。
- audit / correlation id。
- data export / restoreのAccessを最小化。

## Storage recovery activation gate

方針はDEC-018で解決済み。次をすべて満たすまで外部βを開始しない。

- 人間がsecondary Storage provider、契約、費用、Data locationを承認。
- encryption、Access owner、key rotation、failure alertを設定。
- object inventory / checksumとDB Assetのorphan / missing照合が成功。
- 日次copyが連続3回成功。
- isolated stagingへの初回restoreがTST-032 / 059〜061を満たす。

Provider作成、契約、Secret、Production接続はCodexが自動実行しない。

Primary Storageから削除済みのobjectも、最終日次copyから最大30日Backupに残る。Primaryの30日復旧期間と合算して削除起点から最大約60日残り得るため、Backupからの通常App readは禁止し、法務・Privacy ReviewとUser説明をβ配布Gateにする。

## PITR

PITRは費用とプラン条件を確認して別Decisionとする。10〜20人のβでは自動採用しない。基本Backupとrestore rehearsalで不足することが実証された場合に比較する。

## TBD

- Supabase planとsecondary Storage providerの具体的契約。人間承認が必要。
- 実Repository確認後のBackup / restore command。
- Release / rollback commands。
- Incident ownerと連絡手段。

## Risks

- Database backupだけでMediaも復旧できると誤認すること。
- Backup成功通知だけでrestore可能と判断すること。

## Change history

| Version | Date | Change |
|---|---|---|
| 0.1.0 | 2026-07-21 | Backup / recovery / migration初稿 |
| 0.1.1 | 2026-07-21 | PHASE 5でBackup受け入れ要件を補強 |
| 0.1.2 | 2026-07-21 | DEC-018に基づき日次DB / Storage Backup、30日保持、月次restore、RPO / RTO目標を確定 |
| 0.1.3 | 2026-08-04 | DEC-035に基づきGit migration、外部接続なしlocal scaffold、synthetic data、isolated staging、人間承認、non-destructive初回release、rollback / forward-fix境界を追加 |
| 0.1.4 | 2026-08-08 | DEC-037に基づきGroup RLS初回migrationのadditive段階化、synthetic local、environment別承認、forward-fix境界を追加 |
| 0.1.5 | 2026-08-08 | DEC-038に基づきrelation-foundation local-only test、corruption cleanup、Docker別操作Gateを追加 |
| 0.1.6 | 2026-08-09 | DEC-039のcloud development限定fallback、migration個別承認、破壊操作禁止、local検証負債を追加 |
| 0.1.7 | 2026-08-10 | DEC-040のstatic file作成、target確認、preview、apply、test別Gateとadditive forward-fix／停止条件を追加 |
