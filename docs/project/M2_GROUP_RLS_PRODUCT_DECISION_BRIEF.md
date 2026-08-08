# Group-read RLS前のProduct判断brief

**Status:** APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH

**Authority:** NOT SOURCE OF TRUTH

**Document type:** 正式Decisionではない / 正式Work packageではない

この文書は、Product Ownerが4件のProduct判断へ回答するために使用した承認済み入力です。正式な記録は`DEC-036`であり、このbrief自体は正本へ昇格しません。

## 承認記録

- Date：2026-08-08
- Product Owner回答原文：`4件すべての推奨案を承認する`
- Canonical record：`DEC-036`
- Authority：`APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH`

## 先に知っておく言葉

- **RLS**：Database（データを保存する仕組み）が、記録ごとに「この人は読めるか」を確認する安全機能です。
- **row（行）**：Databaseにある一件分の記録です。この文書では物理的なtableやfieldを決める意味では使いません。
- **domain User**：ログインサービス上のAccountとは別に、7bam内の作品・参加関係・操作履歴を正しく結び付けるためのUser記録です。
- **tombstone**：元の人を識別する情報をできるだけ減らし、「削除済みのUserが以前存在した」という最小限の整合だけを残す記録です。
- **fail-closed**：情報が欠けている、重複している、または矛盾しているとき、安全のため許可しない考え方です。
- **soft delete**：通常の利用対象から外しますが、監査や安全な復旧に必要な記録を直ちに物理消去しない扱いです。

## なぜ今、Product判断が必要か

Groupの非公開情報は、対象GroupへのMembership（UserとGroupの参加関係）が正確に`active`な場合だけ読める、という境界まで承認されています。一方、Account削除後のUser記録、現在のMembershipと履歴の分け方、重複・矛盾時の扱い、非active記録の保持境界は未確定です。この4点を先に決めないまま技術設計へ進むと、同じ人へ複数の「現在」ができたり、削除によって作品との関係が壊れたり、矛盾した記録から誤って閲覧を許可したりするおそれがあります。

## 判断1：Authアカウント削除時の保持境界

### 判断すること

ログイン用のAuthアカウントを削除したとき、7bam内の作品、Membership、Audit（重要操作の履歴）と結び付くdomain User記録を、同時に物理削除するか、最小化して一定期間残すかを判断します。

### 推奨案

ログイン権限と全Sessionは直ちに失効させます。一方、作品・Membership・Auditとの整合に必要なdomain User記録は、個人情報を減らしたtombstoneとして必要期間保持します。Auth削除をきっかけにした無条件のcascade物理削除（関連記録を連鎖的に消すこと）は行いません。

既存`DEC-012`は`PROVISIONAL / EXPERT REVIEW`です。Profileの削除または匿名化に30日以内という暫定境界はありますが、domain User tombstoneの具体的保持日数や完全な削除手順まで確定したものとして扱いません。

### 代替案

- Authアカウントと同時にdomain User、Membership、関連履歴を物理削除する：消去は早い一方、作品のCredit、参加関係、監査証拠が壊れる可能性があります。
- domain User記録を元の個人情報のまま無期限に残す：整合は保ちやすい一方、不要な個人情報を持ち続けるRiskがあります。

### 推奨案の利点

- Loginは直ちに止めながら、Completed ZINEや参照中Assetを壊しません。
- 過去の参加関係と重要操作を、削除後も説明・監査しやすくなります。
- 元のProfileを残し続けず、必要最小限へ減らす方向を保てます。

### Risk / 注意点

- tombstoneへ残す情報を増やしすぎると、匿名化したつもりでも本人を推測できるおそれがあります。
- 保持目的、Accessできる人、最終削除の条件はPrivacy・法務Reviewが必要です。
- Auth側の削除完了と7bam側の匿名化・保持完了を同じ意味として表示しないUser説明が必要です。

### 今回まだ確定しないこと

具体的保持日数、tombstoneに残す情報、完全な削除手順、法的保持例外、Backupから消えるまでの期間、User向け文言は確定しません。`DEC-012`もPROVISIONALのままです。

### 承認後に可能になる次工程

正本への別途記録後、外部接続なしのread-only設計preflightで、Auth identityとdomain Userの分離、作品・Membership・Auditを壊さない削除境界、必要なnegative test観点を整理できます。実装や保持日数の確定はまだ行いません。

### 正本文書の根拠

- `docs/00-governance/decisions-and-changes.md:28` — `DEC-012`はAccount停止時のSession即時失効とProfile削除・匿名化を暫定方針としており、Statusは`PROVISIONAL / EXPERT REVIEW`です。
- `docs/03-architecture/access-privacy-security.md:155` — Account deletionで作品が壊れることをHigh threatとして扱っています。
- `docs/03-architecture/access-privacy-security.md:204` — Account deletion方針は法務・Privacy Review後に確定するとしています。
- `docs/03-architecture/access-privacy-security.md:206` — Login停止とactive Session即時失効を求めています。
- `docs/03-architecture/access-privacy-security.md:209` — Credit匿名化と参照中Asset保持を求めています。
- `docs/03-architecture/access-privacy-security.md:213` — 一括cascade deleteを実装しないと明記しています。
- `docs/04-verification/acceptance-accessibility-traceability.md:84` — Session失効・Profile非表示後も参照中ZINE Assetを壊さないことをTest境界にしています。

## 判断2：現在のMembershipと履歴の分離

### 判断すること

同じUserとGroupの組合せについて、「今の参加関係」と「過去に参加・退出・停止などが起きた履歴」を同じ現在記録へ混ぜるか、役割を分けるかを判断します。

### 推奨案

UserとGroupの一組につき、現在のMembershipは一つだけにします。過去の変更履歴やAuditは、現在の判断に使う記録とは別の履歴として保持します。「現在どの状態か」と「過去に何が起きたか」を分けます。

### 代替案

- 一つの現在rowへ履歴も混在させる：一件で済むように見えますが、どの値が現在で、どれが過去かを読み違えやすくなります。
- 同じUserとGroupへ複数のcurrent候補を許す：再参加などをそのまま追加できますが、どの一件で権限を判断するかが曖昧になります。

### 推奨案の利点

- Groupを今読めるかという質問へ、一つの現在状態で答えられます。
- 過去の退出や再参加を消さず、監査・問い合わせ・復旧で確認できます。
- 再送や同時操作で二重Membershipが作られても、それを正常な複数候補として扱わずに済みます。

### Risk / 注意点

- 再参加時に現在記録を再利用するか、新しい関係へ切り替えるかは、後続のlifecycle判断が必要です。
- 現在記録と履歴の更新が片方だけ成功すると説明が食い違うため、後続の技術設計では一体性の検証が必要です。
- 履歴を権限判定へ誤って使わない境界が必要です。

### 今回まだ確定しないこと

保存形式、物理table／field、履歴のevent語彙、再参加時の詳細な遷移、履歴の保持期間、Audit payloadは確定しません。

### 承認後に可能になる次工程

正本への別途記録後、外部接続なしのread-only設計preflightで、「現在の一件だけをauthorizationに使う」「履歴は説明と修復に使う」という検証条件を整理できます。物理schemaや実装方式はまだ決めません。

### 正本文書の根拠

- `docs/03-architecture/data-model.md:33` — domain UserはProfileとMembershipへ結び付く論理Entityです。
- `docs/03-architecture/data-model.md:36` — MembershipはUserとGroupの関係を表す論理Entityです。
- `docs/03-architecture/data-model.md:60` — AuditRecordは重要操作履歴を担います。
- `docs/04-verification/acceptance-accessibility-traceability.md:44` — Invite claimでMembershipが一つだけ作られることを要求しています。
- `docs/04-verification/acceptance-accessibility-traceability.md:46` — 再送で二重Membershipを作らないことを要求しています。
- `docs/06-delivery/milestones-and-work-packages.md:73` — 完了済みlocal contractもduplicate Membership preventionを境界に含めています。

## 判断3：重複・矛盾Membershipの扱い

### 判断すること

同じUserとGroupへ複数の現在Membershipがある、または互いに矛盾する状態がある場合に、自動で一件を選ぶか、安全のため処理を止めるかを判断します。

### 推奨案

どれかを勝手に優先しません。重複・矛盾がある場合はread許可に使わず、新しい作成・更新も拒否してfail-closedにします。その事実を監査できる形で残し、人が確認できる修復手順へ送ります。

### 代替案

- 最新時刻の一件を自動採用する：時計、再送、遅延した処理の順序が正しいとは限りません。
- `active`に見える一件を自動採用する：本来は退出・停止済みなのに、古い`active`を選んで情報を見せるおそれがあります。
- 最初に見つかった一件を採用する：結果が実行ごとに変わる可能性があり、理由を説明できません。

### 推奨案の利点

- 不整合を「閲覧を許可してよい証拠」と誤認しません。
- 別Groupの情報漏えい、退出後の誤許可、Inviteの誤作成を避けやすくなります。
- 修復前後の事実をAuditで追いやすくなります。

### Risk / 注意点

- 安全側に止めるため、正当なMemberも修復完了までGroupを利用できない可能性があります。
- 修復者の権限、本人確認、修復結果の通知が弱いと、別の誤操作を生むおそれがあります。
- Error表示でGroupの存在やMembership状態を漏らさない必要があります。

### 今回まだ確定しないこと

修復を実行できる人、修復UI、通知、対応期限、どの履歴を正しいと確認する方法、内部Error code、物理的な重複防止方法は確定しません。

### 承認後に可能になる次工程

正本への別途記録後、外部接続なしのread-only設計preflightで、重複・矛盾をallowへ変換しないnegative test、作成・更新拒否、監査可能な修復入口という要件を整理できます。自動修復や実Data変更は行いません。

### 正本文書の根拠

- `docs/00-governance/decisions-and-changes.md:50` — 既存`DEC-034`は重複・矛盾をfail-closedで拒否する境界を明記しています。
- `docs/03-architecture/data-model.md:107` — actor、Group、Membershipの関係一致を要求しています。
- `docs/03-architecture/data-model.md:108` — evidenceの重複・矛盾をfail-closedで拒否します。
- `docs/03-architecture/access-privacy-security.md:96` — 重複・矛盾をmetadata-freeな`NOT_FOUND`へ写像し、Membership状態や存在確認を漏らさない境界です。
- `docs/04-verification/acceptance-accessibility-traceability.md:54` — TST-058は重複・矛盾を許可せず、同一のmetadata-freeな結果にするnegative caseを要求しています。

## 判断4：Membership lifecycle・soft delete・復旧境界

### 判断すること

退出、除外、停止などでMembershipが`active`ではなくなったとき、read権限と過去記録をどう扱うかを判断します。

### 推奨案

authorizationでは、正確に`active`な現在Membershipだけを許可し、それ以外はすべて拒否する既存境界を維持します。そのうえで、退出・除外・停止等は、後から監査または承認済み手順で復旧できる非active記録として扱い、直ちに物理削除しない最小方針にします。

これはMember除外やGroup削除機能を有効化する判断ではありません。`RSK-016`が解決するまでのfeature OFF境界を変えず、既存Post / Assetをどう扱うかも推測しません。

### 代替案

- 非active化と同時にMembershipを物理削除する：現在の一覧は単純になりますが、退出・除外の理由、承認、復旧の証拠を失います。
- `active`以外にも一部の曖昧な状態でreadを許可する：利用継続はしやすく見えますが、停止・退出済みの人へPrivate Groupを誤って見せるおそれがあります。
- すべての非active状態を永久保持する：監査には有利ですが、必要性を超えた保持になり得ます。

### 推奨案の利点

- Group-readの許可条件は「正確にactiveだけ」という一つの安全な基準のままです。
- 退出・除外・停止の経緯を後から説明しやすくなります。
- 誤操作が判明した場合に、証拠を残したまま承認済み復旧方法を検討できます。
- 参照中の作品やAssetを、Membership変更から連鎖的に物理削除することを避けられます。

### Risk / 注意点

- 非active記録にも個人との関係が残るため、保持目的・期間・閲覧者を後続判断で絞る必要があります。
- 状態語彙を増やしすぎると、似た状態の扱いが分かれ、誤許可や復旧ミスの原因になります。
- feature OFF中でも、既存不整合の監査・修復が必要になる可能性があります。

### 今回まだ確定しないこと

完全なstatus語彙、各状態への遷移、保持期間、復旧期限、復旧できる人と手順、Member除外・Group削除機能、既存Post / Assetの詳細な扱いは確定しません。`RSK-016`と既存feature OFF境界も変更しません。

### 承認後に可能になる次工程

正本への別途記録後、外部接続なしのread-only設計preflightで、`active`だけを許可するnegative test、非active記録を権限証拠に使わない境界、監査・復旧に必要な最小情報を整理できます。Member除外・Group削除の実装や有効化は行いません。

### 正本文書の根拠

- `docs/00-governance/decisions-and-changes.md:48` — 既存`DEC-032`は正確に`active`なMembershipだけでPrivate readを許可し、完全なlifecycle語彙は確定していません。
- `docs/03-architecture/access-privacy-security.md:60` — Group readはactive Membership必須です。
- `docs/03-architecture/access-privacy-security.md:123` — inactive、unknown、その他すべてをfail-closedで拒否します。
- `docs/03-architecture/access-privacy-security.md:81` — 本人退出時も進行中Proposalの取消・再計算が必要です。
- `docs/03-architecture/access-privacy-security.md:83` — Group削除はsoft deleteとretention checkから始め、単独物理削除を許可しません。
- `docs/03-architecture/data-model.md:221` — Group soft deleteからAsset参照・保持を壊すcascade deleteを行わない境界です。
- `docs/04-verification/acceptance-accessibility-traceability.md:58` — 本人退出と最後のactive Member退出のsoft delete境界です。
- `docs/04-verification/acceptance-accessibility-traceability.md:60` — Group soft delete後も参照中ZINE Assetを物理削除しないことを要求しています。
- `docs/06-delivery/milestones-and-work-packages.md:117` — `RSK-016`解決までMember除外 / Group削除をfeature OFFにし、既存contentを推測しない境界です。

## このbriefが変えない境界

- 物理schema、table／field、SQL、migration、RLS policy、Server function、security-definer function、pgTAP、RLS topology、helper schema、grant、index、fixture方式を作成・確定しません。
- actual RLSは`NOT READY`、M2は未合格のままです。
- M5は未合格、VideoはOFF、PublicはOFFのままです。
- `M4-DS-04`はHOLD / unpassed、`M4-DS-05`は未開始のままです。
- Solo WorkspaceはPROVISIONALのままです。
- TST-034は既存`DEC-035`の最小境界だけ承認済みで、詳細条件と実装は未確定のままです。
- Docker、Supabase CLI runtime、local DB、Supabase接続、Secret、network、account、Projectは使用しません。

正本上の状態根拠：`docs/project/PROJECT_STATE.md:9`、`docs/project/PROJECT_STATE.md:13`、`docs/project/PROJECT_STATE.md:23`、`docs/06-delivery/milestones-and-work-packages.md:95`、`docs/06-delivery/milestones-and-work-packages.md:99`、`docs/04-verification/acceptance-accessibility-traceability.md:166`。

## Product Owner回答template

### 一括承認

> 4件すべて推奨案を承認する

### 個別修正

> 判断番号：
>
> 修正内容：
>
> 理由または守りたい境界（任意）：

複数ある場合は、判断番号ごとに上の3行を繰り返してください。
