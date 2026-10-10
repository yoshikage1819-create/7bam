# Project State

## Mission

7bam is an iOS closed-beta product for small private groups to turn ordinary daily photos into a collaboratively edited ZINE. It prioritizes lightweight posting, private creation, non-competitive participation, and a quiet completed reading experience. Photo is the beta core; Video and Public remain gated. Current implementation uses local mocks while preserving the approved Expo / React Native / TypeScript and future Supabase boundaries.

## Current Phase

PHASE 6 implementation is active; the local-only Relation Foundation、DEC-042 helper、DEC-043 minimum Group identity read RLS、and DEC-044 Group Post physical foundation are completed static subphase checkpoints, not completion of PHASE 6. M4-DS-04 Photo cutout feasibility remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains OFF. `M2-AUTH-01a`、`03f7c397` TST-004、`5268625` TST-033、`86d9331` TST-058 are completed local checkpoints, but M2 remains unpassed. The 2026-08-26 docs-only DEC-042 Security Review and 2026-08-28 docs-only DEC-043 boundary remain historical. `4d4d494655222fd992199a1e0bcbdb9b8741647b` plus the 2026-08-27 isolated execution complete the helper checkpoint; `705fc5f2bbafe2cedf0813c68853d5dccdba05c5`、`ef48983f9964df0c07b8ace6a5c556505dfe0afa`、and the 2026-08-30 isolated execution complete the minimum Group identity read RLS local-only checkpoint. DEC-044 adds only `public.posts` with the approved three-column Group Post surface, SELECT-only RLS, focused pgTAP, and static repository guard; local pgTAP execution remains separately approval-gated and unexecuted. Linked/remote Supabase、Production、formal staging、real data remain unapplied and unchanged. `DEC-012` remains `PROVISIONAL / EXPERT REVIEW`, `RSK-016` remains in force, and Member removal / Group deletion remain feature OFF. Solo Workspace remains PROVISIONAL. TST-034 still has only the DEC-035 minimum Private Solo Completion boundary approved. Actual RLS overall remains incomplete and `NOT READY`. Public remains OFF.

## Current Objective

Obtain separate Product Owner approval before executing the focused DEC-044 local pgTAP against a local disposable database. Do not apply, reset, start, stop, or test a Supabase/Docker database without that approval; linked / remote / Production operations remain prohibited. DEC-045 permits this Codex app as the Approved Local Implementation Executor, while keeping the separate review and external-operation gates.

Maintain DEC-035〜040 as the approved Supabase、Membership、Group RLS、relation-foundation、cloud fallback、migration-design boundaries. `7bam-dev` is development-only, separate from real Production、formal staging、and friend beta, and may use synthetic data only. `167b193` implements only one additive migration file、one 54-assertion structural pgTAP file、and the repository guard. Product Owner-provided external evidence now records successful execution against an empty local-only Postgres in an isolated stopped Codespace; it is not evidence of linked/remote apply or actual RLS. The approved linked apply-prerequisite read-only preflight remains `Critical 0 / High 2 / NO-GO`, and linked/remote apply and Database tests remain unexecuted. Keep local reproducibility、corruption、rollback / rebuild、restore as explicit verification debt. Do not create a formal Work package / Test ID or treat static artifacts、link、preview、local execution、cloud evidence、or VM availability as actual RLS / M2 completion. Keep M2 and M5 unpassed, actual RLS `NOT READY`, Video and Public OFF, M4-DS-04 HOLD/unpassed, M4-DS-05 not started, Solo Workspace PROVISIONAL, TST-034 limited to its DEC-035 minimum boundary, DEC-012 provisional, and RSK-016 / Member removal / Group deletion feature OFF.

Separately maintain `DEC-041` as the approved UI boundary: Group Home enters `SCR-EDT-001`, and Group-scoped Photo selection occurs in the Editor Asset tray without a standalone Asset Library screen、route、Product scope、or new Screen / Test / Work package ID. Keep Public、Video、Photo cutout Sticker、other-author Sticker reuse、and real-time coediting disabled; Figma and implementation remain separately gated.

Maintain `DEC-042` as the approved helper Security Review boundary with its completed local-only checkpoint. Commit `4d4d494655222fd992199a1e0bcbdb9b8741647b` (`feat: add Group membership helper migration`) changed exactly `supabase/migrations/20260827000000_create_group_membership_helper.sql`、`supabase/tests/group_membership_helper.test.sql`、`tests/repository.test.mjs`; artifact SHA-256 values are `e537b9f193dd1856a164ffec6dd2d3449641a8bc39195048dc2d42893fa4b512` and `4d62ce1948af78dff01e40bb77b2d7e7e6e5201b49f1292b3deec881b2156b51`. Focused 46/46、typecheck、targeted lint、diff checks passed; full lint failed only on 49 pre-existing errors in scope-external `.tmp/ui-bridge-plugin/UI-Bridge-v0.1/code.js`. Product Owner-provided isolated Codespace evidence records `current_user=session_user=postgres`, all three private relation owners `postgres`, and prospective owner attributes `SUPERUSER=false`、`BYPASSRLS=true`、`LOGIN=true`, not `anon` / `authenticated` / `service_role`; the Product Owner separately approved this local-only prospective owner. Local migration apply exited 0, version `20260827000000` is recorded, exactly one helper exists, actual owner is `postgres` and matches the approved/common relation owner, and focused pgTAP exited 0 with `Files=1`、`Tests=27`、PASS. Existing foundation migration and 54-test artifact remain unchanged. Corruption behavior remains unverified with no corruption fixture. DEC-043 later grants `authenticated` EXECUTE only for the local minimum Group identity read slice; corruption behavior、broader RLS、and linked / remote apply remain unfinished. Linked / remote Supabase、Production、formal staging、and real data remain unapplied and unchanged.

Maintain `DEC-043` as the completed local-only checkpoint for the first actual RLS slice, not approval of broader or remote RLS. Commit `705fc5f2bbafe2cedf0813c68853d5dccdba05c5` implemented the approved four-file static boundary: id-only `public.groups` referencing authoritative `private.groups(id)`, RLS enablement without FORCE, one authenticated SELECT policy using only `private.is_active_group_member(id)`, authenticated table `SELECT` and helper `EXECUTE`, and no private schema USAGE / private relation direct privilege / DML policy or grant. Isolated local apply exited 0, version `20260828000000` is recorded, and actual owner `postgres` matches the separately approved prospective owner. Focused RLS pgTAP passed 31/31. The updated helper pgTAP first failed 2/27 because its PUBLIC / authenticated ACL assertions were inverted while the Database ACL was correct; `ef48983f9964df0c07b8ace6a5c556505dfe0afa` corrected only the test and repository guard, and corrected 27/27 passed. Group settings、Post / ZINE / Asset、corruption fixture / behavior、HTTP `NOT_FOUND`、linked / remote Supabase、Production、formal staging、real data remain unfinished. Use existing PER-001 / PER-031、SEC-002 / SEC-008 / SEC-014、TST-004 / TST-061 only; do not create a new Requirement、Test ID、formal Work package、or handoff. M2 remains unpassed and actual RLS overall remains `NOT READY`.

## Definition of Done

- 2026-08-15のProduct Owner判断を`DEC-041`として同期し、Asset Libraryを独立画面・route・Product scopeにせず、`SCR-EDT-001` Editor内Asset tray、既存ID、Group-scoped Photo、非有効化scopeを維持する。
- `f539fff`のProduct briefと`2775c32` / `3be80d0`のtechnical briefを非正本の判断入力として記録する。
- 2026-08-08のProduct Owner回答原文`4件すべての推奨案を承認する`を`DEC-036`、回答原文`8件すべての推奨案を承認する`を`DEC-037`として正本へ同期する。
- 2026-08-08のProduct Owner回答原文`判断1〜6の推奨案を承認する。`を`DEC-038`として正本へ同期し、Docker installed-state確認結果と未承認操作を分離して記録する。
- `0992d5f`のcloud fallback briefと2026-08-09のProduct Owner回答原文`5件すべての推奨案を承認する。`を`DEC-039`として正本へ同期する。
- `de4ae2a`のmigration technical briefと2026-08-10のProduct Owner回答原文`6件すべての推奨案を承認する。`を`DEC-040`として正本へ同期し、6判断本文を変更しない。
- DEC-037のAuth mapping、User / Group組合せごとのcurrent一件と複数Group所属、二層防御、helper、grant、denial、negative matrix、additive migrationの8境界を関連正本へ同期し、物理実装を確定しない。
- TST-034はDEC-035の最小境界だけ承認済みとし、詳細条件と実装は未完了のままとする。
- 外部接続なしlocal Supabase scaffold、technical decision read-only preflight、DEC-039 cloud connection preflight、個別承認されたloginとlink-only checkpoint、additive relation-foundation migration design preflight、`167b193` static-only artifact packageを完了済みとし、正式Work package IDを作らない。
- Actual Supabase / RLS readinessは`NOT READY`、M2は未合格のままとし、local-only migration／pgTAP実行をlinked/remote apply、actual RLS、Database実装の証拠にしない。RLS policy、Server function、runtime dependency、追加外部接続を導入しない。
- DEC-039のrelation-foundation限定cloud例外だけを認め、個別承認されたCLI login / link checkpointを実装完了へ昇格させない。Secret、migration作成・preview・適用、Project変更を個別承認のままとし、local再現、corruption、rollback／rebuild、restore負債を消さない。
- Operator evidenceによるremote migration-history readとdry-run preview成功を記録し、`20260810000000`のlinked/remote applyは0件、linked/remote Database testは未実行としてlocal external evidenceから分離する。
- Apply/recovery監査の`Critical 0 / High 2 / NO-GO`をlinked/remote境界として維持し、linked targetのBackup/rebuild/actual-empty evidenceとapply/test prerequisiteが解決するまでlinked/remote applyしない。
- Apply-prerequisite read-only preflightのDashboard項目`UNKNOWN`、Docker CLI installed `YES`、engine reachable `NO`、overall `NO-GO`を記録し、未確認項目を成功扱いしない。
- Docker-compatible DB検証はAzure Ubuntu VMを第一候補、別PCを第二候補とし、現在のWindows C driveを原則使用しない。VM起動、Docker install、image download、container／volume作成は引き続き別承認とする。
- M2 / M5未合格、Video / Public OFF、M4-DS-04 HOLD/unpassed、M4-DS-05未開始、Solo Workspace PROVISIONAL、DEC-012 PROVISIONAL / EXPERT REVIEW、RSK-016とMember除外 / Group削除feature OFFを維持する。

## Completed

- PHASE 0–5 documentation and audit baseline; PHASE 6 conditionally enabled.
- Local Git repository and Expo / React Native / TypeScript shell.
- Today, Reader, Group, and Editor resilient local mock states.
- `DEC-041`: Group Homeから入る`SCR-EDT-001` Editor内Asset trayをβのGroup-scoped Photo選択境界として承認し、独立Asset Library画面・route・Product scopeと新しいScreen / Test / Work package IDを追加しない。
- Page-local fixed-pen Doodle, shared 20-operation history, local revision/conflict mock, and SVG freehand slice.
- 2026-10-10 Group sharing slice (code complete, NOT yet verified against a Server): by explicit Product Owner judgment (Group sharing within the one-week demo; a new Supabase project; anonymous sign-in plus one-time invite links instead of Email OTP for this demo; migrations applied directly to that new project; photos in a private bucket readable only by active Members of the same Group; an in-app notice instead of the formal REV-001 review; one editor per Page), `supabase/migrations/20261010000000_create_group_sharing_demo.sql` adds group details / members / invites / post columns / ZINEs / Pages with a 60-second Page lock / approvals / private Storage policies with SELECT-only RLS and SECURITY DEFINER write functions, `src/group` adds the client API and UI, and `scripts/group-sharing-integration.mjs` is a three-user (two Members, one outsider) negative test against the live project. The migrations are NOT applied yet (the automated apply was blocked and awaits the Product Owner), so the integration script and every network path are unexecuted. Deviations from canonical decisions that still need to be recorded or reversed: Email OTP (DEC-008 / 016) is not used, invites are not Email-recipient-bound (DEC-035), Completion uses currently active Members rather than a proposal-time snapshot and has no Primary Theme (DEC-010 / 013), there is no Page revision history, and Docker-local verification (DEC-038) is skipped. M2〜M4 remain unpassed.
- 2026-10-10 afternoon demo polish slice (commits `3e9cdef`〜`f37291f`; implemented by Claude Code with Sonnet subagents at the Product Owner's direction "friends demo, modern UI, light animation"; verified only by unit tests, typecheck, lint, and web export unless stated in Verification Status):
  - UI kit `src/ui/kit.tsx` (tokens, PressableScale, FadeInView, PopInView, Skeleton, Avatar / AvatarStack, Chip, ProgressSegments, ProgressBar, Confetti, Toast, FadeImage; honours reduced motion) and line icons `src/ui/icons.tsx`. These are demo-only values and do not confirm a brand palette; the provisional `src/theme/tokens.ts` is unchanged.
  - Solo demo (`src/demo/DemoApp.tsx`, `DemoEditor.tsx`) and Group screens (`src/group/GroupApp.tsx`, `GroupOnboarding.tsx`, `GroupScreens.tsx`, `GroupEditor.tsx`, `groupUi.tsx`) restyled: icon tab bar, hero Today card, photo grid, ZINE cards, immersive dark Reader with page segments, tap left / right to turn pages, confetti when a completed ZINE opens.
  - Bundled Sticker set extended from 2 to 11 fixed artworks (`src/stickers/stickerSchema.ts`, `stickerGraphics.ts`), still provisional fixtures with fixed colours and no palette. Stickers are dragged with one finger and resized / rotated with two; one gesture is one Undo step (`set-bundled-sticker-transform` in `src/mocks/doodleHistory.ts`). Pen lines are drawn smoothed (`pointsToSmoothSvgPath`); stored points are unchanged except that a finished stroke is compacted (`src/doodle/compactStroke.ts`: 4 decimals, near-duplicate points dropped).
  - Reader "このページを画像で保存" renders photo, lines, and Stickers into one JPEG and hands it to the share sheet or downloads it (`src/demo/pageImage.ts`, `SavePageImageButton.tsx`). It exists only in the Reader (solo: any ZINE opened in the Reader; Group: completed ZINEs only).
  - Group: 「みんなの今日」 feed of other members' posts for today on the Today tab; three-step explainer in onboarding; invite link can go through the phone's share sheet when available; approval applies only to the ZINE revision shown on screen (if another member changed it, the user is asked to look again).
  - Group Editor robustness: a save whose response was lost is recognised as saved on retry (`resolveRetryAfterUnknownSave` in `src/group/groupLogic.ts`); a pending change is sent before the Page lock is released when leaving a page; a heartbeat answered during our own save no longer reports a stale revision.
  - `save_page` in `supabase/migrations/20261010000000_create_group_sharing_demo.sql` now validates the decoration shape (exactly the two layers, bounded counts) and caps its size at 1,000,000 bytes. The migration is still NOT applied to any Supabase project.
  - Group preview mode: `EXPO_PUBLIC_7BAM_APP_MODE=group-preview` runs the Group screens on an in-memory fake (`src/group/groupApiFake.ts`) with seeded members, posts, and ZINEs. Development aid only; data is lost on reload; never selected in a normal build.
  - Web shell `public/index.html` (Japanese locale, safe areas, boot wordmark, no white flash), `public/manifest.json` and icons for "Add to Home Screen", top-level error boundary `src/ui/AppErrorBoundary.tsx`, and photo picking that decodes through an image element so phone photos keep their rotation.
  - Hosting preparation: `app.config.js` (optional `SEVENBAM_WEB_BASE_URL` for subfolder hosts) and `scripts/build-web-demo.mjs` / `npm run build:web:demo` (`--mode demo|solo|group-preview`, `--base /repo`), which builds `dist-web/` with `.nojekyll` and `404.html`. Nothing has been deployed. This completes no M2〜M4 Test ID.
  - Independent review follow-up (same day, after `f37291f`): an independent read-only review of the day's diff found 19 items; the following were changed. `approve_zine` no longer refuses while another Member holds a Page lock (a Member who only has the Editor open holds one too, so two Members could block each other indefinitely; a later save still changes the revision and withdraws earlier approvals). `save_page` accepts the holder's own expired lease as long as nobody else took the Page (a phone that slept past the 60 s lease no longer loses the edit made on return). Both rules are mirrored in `src/group/groupApiFake.ts` and `scripts/group-sharing-integration.mjs`. The Group Editor renews its lock when the page becomes visible again, waits for a just-left visit of the same Page to finish saving and releasing before taking the lock again, reloads the ZINE revision after its own save, and shows a specific message when the Server refuses a Page as too large instead of reporting a network failure.
  - Page decorations are drawn in fixed Page units (`pageStyle.referenceWidth` in `src/demo/pageImage.ts`), so lines and Stickers keep the same proportions at every screen size and in the saved image, and no longer wait for a measured layout.
  - The Home Screen manifest uses `display: browser` and the iOS standalone meta tags were removed: membership is an anonymous session in the browser's storage, and an iOS standalone app has separate storage, so a friend who joined in Safari would otherwise appear as a new person. Onboarding now says that membership is kept in this browser and that in-app browsers (LINE) should be avoided. This limitation itself is NOT solved: clearing site data, another browser, or another device loses the membership, and an invite is single-use.
  - `scripts/migration-dry-run.mjs` keeps the PGlite dry run in the repository. It also passes the rows and function results that Postgres really returns through the app's own validators (`src/group/groupApiMapping.ts`), so a column or shape mismatch between the migrations and the client is caught without a Supabase project; this passed for every table and result the client reads. PGlite is deliberately not a project dependency (`npm install --no-save @electric-sql/pglite` for one run).
  - Editor layout (both Editors): the Page is sized to the space above a bottom dock (`fittedCanvasWidth` in `src/demo/demoUi.tsx`); the dock holds the pen, Undo / Redo / clear, and the Sticker tray, and switches to the Sticker controls with a 「完了」 button while a Sticker is selected. Editing no longer needs scrolling. In the Group Editor `PageSession` now owns the scroll view and the dock and receives the header and footer from its parent; its lock / save logic was not changed by this restructure. The Reader Page is fitted to the screen the same way (`fittedReaderWidth`).
  - Group Editor: an approval pressed right after the Member's own save is accepted (own saves are counted against the revision shown) instead of being reported as someone else's change; a change by another Member in between is still refused and shown first. When a lock answer reports that the ZINE completed, the ZINE data is reloaded at once so the Reader opens without waiting for the next poll.
  - `src/group/groupApi.ts`: Server requests that never answer fail after 45 s as a network error, which every screen already offers to retry.
  - Second independent review (of the changes after `f37291f`) found no way to overwrite another Member's Page, to complete a ZINE at an unapproved revision, or to mark unsaved work as saved, and 9 smaller items; these were changed: an edit undone before it was sent no longer leaves the Page shown as unsaved (which had disabled approval); exits of one Page are waited for together and a cancelled visit no longer takes or releases a lock; `save_page` locks the ZINE before the Page (the same order as `approve_zine`, removing a deadlock with a completing approval) and saves on a Page nobody holds when the revision matches; the save sent while leaving a Page is counted as the Member's own and an approval waits for it; the completed panel says when an unsaved change was not applied; the join and start screens keep the name field and the button on the first screen of small phones. Closing the tab now gives the Page lock back at once (`pagehide` plus a keep-alive request; not verified in a browser or on a phone). A one-Member Group is nudged on Today to invite friends. Not changed: a ZINE completed by the last approval drops another Member's edit that was not yet saved (now stated on screen); very short viewports (under about 600 px) can hide the bottom of the Page behind the dock while the pen is on.
- 2026-10-09 Web demo slice: by explicit Product Owner judgment (demo in friends' hands within about one week; web is acceptable if TestFlight is slow; commit and push approved), `react-native-web` / `react-dom` / `@expo/metro-runtime` were added and `src/demo` implements a single-device flow: daily Theme photo → Other → select photos → ZINE → fixed-pen Doodle and bundled Sticker → Complete → Reader, stored only in the browser's IndexedDB with no network calls. Web starts the demo; native keeps the M1 mock preview. Verified by unit tests and a manual Chrome run on desktop (sample photo, mouse drawing, sticker, completion, reload persistence); the real file / camera chooser, iOS Safari touch drawing, and accessibility on a device are not verified. It is not hosted or distributed yet, and it completes no M2〜M4 Test ID. Web as a platform is outside the iOS / TestFlight baseline and is not yet recorded as a Decision.
- 2026-10-09 Phase 1-A (committed `e3e4f5f` / `4c3d551` / `6a7df39`): development-only preview switcher makes the Today / Group / Editor / Reader mocks and their presentation states reachable at runtime; the Editor current-Page lock display is derived from the same Doodle access state that gates editing; full lint now passes because `.tmp/**` is ignored. This is not Product navigation and does not decide `SCR-NAV-001` or Expo Router. By explicit Product Owner judgment on 2026-10-09, Claude Code performed this implementation instead of Codex; `AGENTS.md` OPS-CODEX-014 / DEC-045 have not yet been updated to record that change.
- Provisional code-native bundled Sticker Placement sharing the Doodle history.
- `a94239e`: compile-ready Apple Vision cutout prototype scaffold with synthetic fixtures, cancel/late-result suppression, private temporary PNG, cleanup, optional-module fail-closed behavior, and isolated harness.
- `5644bd7`: repository-local `project-handoff` Skill, routing files, current-state snapshot, and verified checkpoints committed as an isolated 13-file governance change.
- `M4-DS-04p-02a`: read-only build preflight completed with result `SOURCE FIX REQUIRED`. Static Expo SDK 57 autolinking and module DSL checks passed; no definite Swift source compile blocker was found, but native compilation remains unverified.
- `18d7b33`: dependency-free one-build measurement harness added process-footprint sampling, true-alpha inspection, cancellation latency, cleanup/residue diagnostics, invalid/high-workload/orientation/P3-HDR synthetic fixtures, 10-run history, and device/lifecycle metadata.
- `7a33dab`: cancellation terminal results now derive cleanup absence and temp evidence from one diagnostics snapshot; fail-closed validation and negative tests reject contradictory cleanup metadata.
- `M4-DS-04p-02b` / `M4-DS-04p-02c`: local source-readiness implementation and commander audit completed. No Critical or High source finding remains from the current static audit.
- `0500ce9` / `M4-DS-04p-03a`: root `.easignore` now preserves the complete `.gitignore` boundary and adds exact root-anchored exclusions for the five protected concurrent-work files. A dependency-free static test guards the boundary.
- `f26c698` / `M4-DS-04p-03b`: `app.json` now resolves the approved iOS bundle identifier `com.kodaisaito.zine`; `eas.json` contains only the future `m4-device-measurement` internal physical-device profile, with a fail-closed static configuration test.
- `DEC-025`: established visible Codex CLI implementation and commander re-audit instead of delegation to the separate code Chat; its commander-launched execution path is superseded by `DEC-029`.
- `DEC-026`: the iOS bundle identifier is confirmed, while paid Apple Developer enrollment and all Apple / EAS external setup remain deferred.
- `60caf2c`: the verified iOS identity, future measurement profile boundary, validation state, and deferred external setup were recorded in governance.
- `DEC-027`: M4-DS-04 is held without changing its Gate result; active work moves to the independent M-005 Video read-only preflight while Video remains OFF.
- `7bfaa0a`: phase checkpoint records M4 HOLD and the independent M5 preflight boundary.
- `M5-VP-01`: read-only Repository and official-source feasibility preflight completed. The Repository had no Video implementation or media dependencies; local contract work was ready, while native output policy and server/external boundaries remained blocked by TBDs.
- `3803c01` / `M5-VP-02a`: dependency-free fail-closed Video Gate contract and tests now reject original-source provenance, invalid 1–5 second boundaries, missing local evidence/idempotency, and incomplete server-policy evidence. Video remains OFF and no runtime operation is implemented.
- `M5-VP-02b`: Product Owner approved the first local Spike output profile and measurement-only cancellation, metadata-inspection, and cleanup boundary while leaving byte and Server policy unapproved.
- `M5-VP-03a`: source-ready Expo iOS local module and dependency-free TypeScript contract/tests now trim an app-private fixture with AVFoundation, generate and inspect a saved JPEG Thumbnail, return actual output evidence, suppress late cancellation results, and immediately clean Clip/Thumbnail/partial files. No UI, picker, upload, Server, dependency, or external operation was added.
- `M5-VP-04a`: read-only build preflight confirmed that Edge Functions should orchestrate only and media parsing requires a separate isolated worker; provider, account, Secret, and cost remain TBD.
- `8f348d0` / `M5-VP-04b`: dependency-free pure TypeScript quarantine lifecycle and tests model exact identity/evidence schemas, inspection, same-object logical promotion, idempotency, failure/discard cleanup, orphan detection, and zero-residue deletion evidence while keeping M5 and Video OFF.
- `29ed6f1`: commander audit correction restricts object keys to an opaque quarantine format and rejects cleanup completion one millisecond beyond the approved one-hour or 24-hour deadline.
- `DEC-028`: Product Owner confirmed Edge Function orchestration with isolated media inspection, same immutable object logical promotion, and the failed/discarded/orphan cleanup deadlines without approving external worker setup.
- `DEC-029`: Product Owner confirmed a token-efficient CLI handoff: the commander writes one bounded instruction, the Product Owner submits it in a visible local terminal, only a compact result returns to Chat, and the commander performs a thin independent Repository audit without ingesting full logs.
- `DEC-030`: Product Owner confirmed authenticated-Server-issued opaque quarantine identity, isolated-worker authoritative SHA-256 / byte recomputation, and a two-object Clip / selected-Thumbnail job that requires both objects to pass or be cleaned up atomically; no external setup was approved.
- `16f9f82` / `M5-VP-04c`: the dependency-free quarantine lifecycle now models distinct Clip / Thumbnail object keys in one Server-issued job, provisional claims, authoritative worker recomputation, two-object promotion, atomic cleanup, deterministic idempotency, and exact fail-closed schemas while keeping M5 and all runtime operations OFF.
- `M5-VP-04d` post-implementation seam audit: `M5-VP-02a`, `M5-VP-03a`, and `M5-VP-04c` remain deliberately unconnected; 37 focused tests pass and no App/runtime import exists. The result is `BLOCKED AS DESIGNED / PRODUCTION HANDOFF DECISION REQUIRED`.
- `cab1f12` / `M5-VP-04e`: dependency-free production handoff state contract and TST-081〜085 negative tests now model production-only job-private Clip / Thumbnail / manifest staging, provisional claims, authenticated-Server job binding, foreground User retry, two receipts before cleanup, 24-hour retention, zero-residue evidence, exact schemas, and deterministic idempotency. M5 remains unpassed and Video remains OFF; no runtime or external operation was added.
- `458c003` / `M5-VP-04e` commander audit correction: removed the unapproved 32-attempt and 64-replay-receipt limits without replacing them with another fixed cap. The focused contract audit passed 11/11, including 65 sequential explicit foreground User retries with unique identities, idempotency keys, and non-regressing timestamps.
- `d52db44` / `M2-AUTH-01a`: dependency-free Invite claim / Membership local state contract and TST-001〜003 negative/idempotency tests are complete. The contract covers Invite expiry, revoked and invalid boundaries, redacted failure, duplicate Membership prevention, idempotency replay/conflict, exact schemas, timestamps, and input immutability.
- `672c589` / `M2-AUTH-01a` commander audit correction: User or Invite identity mismatch is redacted and idempotent without invalidating a valid opened Invite; a later correct claim succeeds. Opaque identities are non-empty strings, and M4/M5 Gate state is not included in the Auth local state.
- `03f7c397` / TST-004 local authorization: dependency-free exact-schema Private visibility contract covers Group、Group Post、指定Private ZINE、Private Asset. Only an exactly `active` Membership for the resolved target Group permits read; unauthorized、nonexistent、不正入力は同じ metadata-free `NOT_FOUND`となり、Private Assetはprivate parent reference evidenceを要求する。
- TST-004 read-only preflight: repository and canonical requirements were separated into bounded local-contract evidence versus actual Supabase / DB / Storage enforcement. The result was local authorization contract readiness `CANONICAL DECISION REQUIRED` and actual Supabase RLS readiness `NOT READY`; `DEC-032` resolves the canonical-decision requirement only.
- `DEC-032`: Product Owner confirmed authoritative Group / Post / ZINE / Private Asset ownership evidence, exactly `active` target-Group Membership, and a shared metadata-free `NOT_FOUND` for unauthorized and nonexistent resources. Public remains OFF; implementation preparation is required before distribution to 10〜20 friends, while Activation requires a separate explicit Decision and human Review Gates.
- TST-033 read-only preflight: canonical requirements and repository state were separated into a dependency-free local authorization contract boundary versus actual Supabase / RLS. Local readiness was `CANONICAL DECISION REQUIRED`; actual RLS readiness was `NOT READY`.
- `DEC-033`: Product Owner approved all four Solo owner boundary recommendations on 2026-08-03. TST-033 now has authoritative requested-context owner evidence, separate read / create / update / remove operations, one metadata-free `NOT_FOUND`, and exactly `active` SoloWorkspace access without code, schema, migration, or RLS policy.
- [`TST-033 Solo owner decision brief`](TST033_SOLO_OWNER_DECISION_BRIEF.md): the approved input is recorded as `DEC-033`; the brief is not a source of truth.
- TST-058 read-only preflight: the all-active-Member Invite principle had no canonical conflict, but requested Group / Membership evidence, Group lifecycle, write denial, and issuance separation returned local readiness `CANONICAL DECISION REQUIRED`; actual Supabase / RLS readiness was `NOT READY`.
- [`382ea819` TST-058 Invite authorization decision brief](TST058_INVITE_AUTHORIZATION_DECISION_BRIEF.md): created the four recommended decisions as a non-canonical proposed input. On 2026-08-03 the Product Owner responded `4件すべての承認`.
- `DEC-034`: records all four approved TST-058 recommendations as a local-authorization-only boundary: authoritative requested Group / active Membership evidence, exactly `active` Group lifecycle, a TST-058-specific metadata-free `NOT_FOUND`, and separation from token / Invite record / Email / Membership creation. The brief is approved input but not a source of truth.
- `86d9331`: TST-058 Invite creation authorization local contract and negative tests completed in exactly `src/auth/inviteCreationAuthorization.ts` and `tests/invite-creation-authorization.test.mjs`. It requires authenticated actor, requested target Group, exactly `active` Group, and exactly `active` Membership evidence; role / creator attributes are not alternate evidence. Denials share metadata-free `NOT_FOUND`; exact schema, fail-closed behavior, determinism, input immutability, and frozen results were verified. Focused 13/13, Auth regression 54/54, full suite 204/204, typecheck, lint, and diff checks passed; commander re-audit passed 54/54 with Critical / High findings 0. Actual Supabase, RLS, DB, Email, Invite issuance, and iOS build remain unimplemented and unverified.
- M2 remaining-work read-only prioritization preflight: completed the acceptance inventory, repository readiness, completed-contract reuse boundary, Supabase connection readiness, approval matrix, and dependency order without changing files or contacting external services.
- `40b6954`: added only `M2_SUPABASE_BOUNDARY_DECISION_BRIEF.md` as `PROPOSED DECISION INPUT / NOT SOURCE OF TRUTH / NOT APPROVED`. On 2026-08-04 the Product Owner responded `4件すべて推奨案を承認する`.
- `DEC-035`: records the approved minimum Private Solo Completion, recipient-bound Invite lifecycle, RLS / authenticated Server transaction split, and Git migration / environment progression as `LOCAL PREPARATION ONLY / EXTERNAL SETUP DEFERRED`. The brief is approved input but not a source of truth. No schema、SQL、migration、RLS policy、Server function、dependency、Supabase / Resend connection was implemented or approved.
- `87cf2af657de922333b585ab39d7ef2c2eb33e58` (`chore: scaffold local Supabase tooling`, parent `e58f3c2a7434f9eb72270743098c5122b8efac0d`) records the separately approved external-connection-free CLI scaffold. Product Owner approval covered the exact CLI dev dependency, npm registry download, and six-file local change only; Docker、schema、migration、RLS、external connection、Secret、`@supabase/supabase-js` were outside approval. The six changed files were `.gitignore`、`.easignore`、`package.json`、`package-lock.json`、`supabase/config.toml`、`tests/repository.test.mjs`.
- `f539fff8667c411ed49b5b102669ef0462185f71`: added only `M2_GROUP_RLS_PRODUCT_DECISION_BRIEF.md` as a proposed non-canonical input. On 2026-08-08 the Product Owner responded exactly `4件すべての推奨案を承認する`.
- `DEC-036`: records all four Group Membership safety recommendations as `CONFIRMED / GROUP MEMBERSHIP SAFETY BOUNDARY / IMPLEMENTATION DEFERRED`. The brief is `APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH`; no schema、SQL、migration、RLS policy、Server function、pgTAP、dependency、DB、or external connection is implemented or approved.
- `2775c32a58f1a71b0cc8337d24b02c0bcef21a1e` added only `M2_GROUP_RLS_TECHNICAL_DECISION_BRIEF.md` as proposed non-canonical input; `3be80d096f5a96a073de0210466fdd4e488d1473` aligned its Auth mapping recommendation with the completed preflight.
- `DEC-037`: records the Product Owner's 2026-08-08 response `8件すべての推奨案を承認する` as `CONFIRMED / GROUP RLS TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED`. The technical brief is `APPROVED INPUT / RECORDED AS DEC-037 / NOT SOURCE OF TRUTH`; no formal Work package、schema、SQL、migration、RLS policy、function、pgTAP、dependency、DB、or external connection is implemented or approved.
- `48510bb6fa2ac8c3e298e99629a1b88d2a6b8036`: added only `M2_GROUP_RELATION_FOUNDATION_DECISION_BRIEF.md` as proposed non-canonical input. On 2026-08-08 the Product Owner responded exactly `判断1〜6の推奨案を承認する。`; DEC-038 is the durable canonical record. Docker installed-state read-only confirmation is complete, while install、start、image download、container／volume creation、cleanup remain unapproved.
- `de4ae2a7075985c8a02331419eef1d336fa4efe1`: added only `M2_GROUP_RELATION_FOUNDATION_MIGRATION_DECISION_BRIEF.md` as proposed non-canonical input. On 2026-08-10 the Product Owner responded exactly `6件すべての推奨案を承認する。`; `DEC-040` is the durable canonical record and the brief is approved non-canonical input. No schema、SQL、migration、RLS、function、grant、pgTAP file、preview、apply、Database test、or Project change was performed.
- `167b193f7863f733f63c66974d2dc593a2c6d1a6` (`feat: add Group relation foundation migration`, parent `edb042395b5c25c58e34435ecee69d1f99efd7ab`) created only the approved additive migration artifact、54-assertion structural pgTAP artifact、and repository guard update. CLI validation reported focused `33/33`、full `205/205`、typecheck、lint、and diff checks passed. Commander re-audit confirmed the exact three-file scope、DDL boundary、54 planned assertions、transaction rollback、forbidden-DDL absence、and focused `33/33`; full suite、typecheck、lint were not redundantly rerun. SQL and pgTAP remain unexecuted, and no preview、apply、Database / Project change、RLS、function、grant、Docker、or network operation occurred.
- Operator-executed `migration list --linked` and `db push --linked --dry-run` checkpoints completed with exit `0`: local `20260810000000`、remote history empty、planned migration exactly one、no prompt、actual apply zero. These are operator evidence and were not reconnected or rerun by the commander.
- Apply/recovery read-only audit completed with `Critical 0 / High 2 / NO-GO`; the static migration is ready, but target Backup/rebuild/actual-empty evidence and linked pgTAP/Docker prerequisites are not ready.
- [`2026-08-12 relation-foundation preview / pre-apply checkpoint`](../handoffs/2026-08-12-1917-project-handoff.md): records the Repository-verified state, operator preview evidence, apply blockers, untracked visual-work boundary, and successor instructions without changing implementation or external state.
- DEC-039 read-only cloud connection preflight completed without login、link、Secret access、Repository change、Docker operation、or external Project mutation. It confirmed the exact local Supabase CLI `2.111.0` boundary、expected metadata、Secret exposure risks、target identity checklist、stop conditions、and separate login / link / migration preview / migration apply approvals.
- After a separate Product Owner approval, login alone was performed. The initially created PAT named `7bam-local-cli-2026-08` was confirmed `Never used` and revoked; no PAT value、prefix、suffix、or other Secret information is recorded. The CLI's agent auto-detection selected JSON non-interactive mode, and login finally succeeded through browser authentication with `--agent no`; success is based on the Product Owner's visible Terminal confirmation.
- The login checkpoint found no plaintext `~/.supabase/access-token` and no newly created trace file. Existing trace contents were not read. `telemetry.json` had a timestamp update, but its contents were not read. `cmdkey` / `vaultcmd` did not expose a Supabase-named credential target, so the native credential location and login persistence remain independently unverified. The login operation itself left the Repository unchanged and unlinked; no Project list、link、Secret retrieval、schema、SQL、migration、RLS、Database / Project change was performed.
- [`M5 production handoff decision brief`](M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md): Product Owner approved all five recommendations on 2026-08-03; the durable decision is recorded as `DEC-031` without adding code, schema, provider, Upload, or runtime behavior.
- [`Plain-language project progress and implementation plan`](PROJECT_PROGRESS_PLAIN_LANGUAGE.md): a non-technical snapshot now explains completed work, unfinished work, the implementation sequence, and the five useful visual-designer collaboration points. The first collaboration point is now, before the mock UI hardens.
- [`2026-08-01 phase checkpoint`](../handoffs/2026-08-01-0006-project-handoff.md): a Repository-verified handoff records the current M4/M5 Gate state, decision blocker, designer timing, Git baseline, validation evidence, and next actions.
- [`OBSIDIAN-PILOT-00`](OBSIDIAN_LOCAL_PILOT.md): a local-only, core-plugin-only viewing pilot is specified without installing Obsidian, creating a second source of truth, enabling Sync or Community plugins, or indexing protected concurrent-work files.
- `2ee5b35` / `OBSIDIAN-PILOT-01a`: root `/.obsidian/` is excluded from Git and the EAS upload prefix; the focused boundary test and commander re-audit passed, while Obsidian installation, launch, vault creation, Sync, and plugins remain unapproved.
- `OBSIDIAN-PILOT-01b`: after explicit Product Owner approval, Obsidian 1.12.7 opened `C:\7bam` as a local vault. Restricted Mode was visually confirmed; Sync and Publish are disabled; no Community or AI plugin is installed; the protected files, legacy folders, generated output, dependencies, and native generated folders are covered by one local exclusion filter. Obsidian completed its first local index before the normal GUI exposed exclusion settings, so pre-index exclusion was not achieved and must not be claimed.
- Read-only M5 seam preflight: the measurement, local Video Gate, and quarantine lifecycle contracts remain unconnected and their 33 focused tests passed. The measurement module deletes Clip and Thumbnail before returning `uploadAllowed: false`; `M5-VP-04c` now models the later two-object quarantine job, but no direct handoff or runtime integration is currently valid.

## In Progress

- The 2026-08-18 account-transfer handoff is prepared for a separate-account successor. It changes only this current-state snapshot and the timestamped handoff; it does not authorize staging、commit、external access、or implementation.
- No implementation mutation is active after the `167b193` static-only checkpoint.
- The approved linked apply-prerequisite read-only preflight completed with `NO-GO`. Its linked-target Dashboard evidence and apply/test prerequisites remain unresolved; the separate 2026-08-26 local-only execution does not resolve or supersede that result.
- Docker work is being redirected away from the current Windows C drive. Azure Ubuntu VM is the preferred runner and another computer is the fallback. Commander read-only Azure Portal inspection confirmed the existing VM boundary, but VM-internal Docker and free-space checks remain unexecuted because the VM was not started.
- Visual design review can start now against the existing Today, Group, Editor, and Reader mocks, design tokens, resilient states, Doodle, and bundled Sticker interactions. This review does not approve final UI or any gated Photo/Video quality.
- The current code is source-ready evidence and a pure state contract only. It does not pass M5 or validate Swift compilation, device execution, actual codec/color/metadata output, visual quality, playback, upload, Server inspection, physical promotion/deletion, or accessibility behavior.

## Blocked

- Native Swift compile, Apple Vision / AVFoundation execution, iOS device measurements, and visual quality cannot be validated in the current Windows-only environment.
- The Product Owner has not created a paid Apple Developer account because of cost. EAS Build, Apple enrollment/account/credential operations, device registration, signing, and any associated cost require a later explicit approval before external action.
- Human review remains required for cutout edge quality and final visual acceptance.
- The first local Spike codec/container/resolution/color/Thumbnail target and quarantine cleanup deadlines are approved, but a hard byte ceiling, frame-rate allowlist, audio channel/sample-rate allowlist, deadline-breach handling, and several failure/retry details remain TBD.
- The Edge Function / isolated-worker responsibility split is approved, but worker provider, account, cost, Privacy/processor terms, Secret, deployment, and external-service setup are not. Server-side implementation and upload/runtime proof cannot start from local assumptions.
- `DEC-031` local production preparation and data-ownership boundary is implemented by `M5-VP-04e`, but this does not authorize runtime Upload, Storage, DB, Server, worker, provider, Secret, account, cost, deploy, or measurement-harness wiring. The measurement harness remains cleanup-first and must not be connected to Upload.
- The approved local contract does not authorize a hard `maxBytes` policy, provider protocol, Upload execution, Storage, physical schema / migration, Server / worker runtime, or external integration.
- Actual Supabase RLS readiness is `NOT READY`: the relation-foundation migration and structural pgTAP passed only against an empty local Postgres; the helper was implemented、applied、and verified by 27 focused tests in the local-only checkpoint. Linked/remote apply remains unperformed, and no RLS policy、grant、DB negative integration、Storage environment、or Server enforcement has been implemented or verified. `DEC-033`〜`DEC-040`、`167b193`、history read、dry-run preview、and local-only execution do not implement or approve actual RLS behavior.
- Linked apply prerequisites remain blocked: linked-target evidence, valuable-data absence, rebuild safety, and linked test readiness remain unresolved. The isolated local-only execution does not authorize linked/remote apply.
- Public route, mutation, derivative generation, and feature remain OFF. Pre-distribution implementation preparation is required, but Activation and its concrete approver, revocation, takedown, UI, schema, and provider remain unapproved.

## Next Actions

1. In the separate-account successor Chat, read and verify [`2026-08-18-1846-project-handoff.md`](../handoffs/2026-08-18-1846-project-handoff.md) against the current Repository before destructive local cleanup or further external work.
2. In the successor chat, inventory current-PC Docker Desktop data paths read-only, confirm that no needed container/volume data exists, then request a narrowly scoped deletion approval. Do not start the local engine merely to inspect it.
3. Prepare a separate Azure Ubuntu VM runtime-readiness check. Start the VM only with explicit approval, inspect Docker and free space without installing or downloading, then deallocate it again.
4. Re-run only the missing Supabase Dashboard prerequisite checks after fresh approval and a usable signed-in browser. Do not fall back to CLI、API、or SQL.
5. Obtain explicit Product Owner acceptance before treating full rebuild of disposable `7bam-dev` as the recovery path. If all High findings are later resolved, keep apply、post-apply history read、and Database test as distinct approvals.
6. Continue visual-designer review independently using the current local mocks and [`PROJECT_PROGRESS_PLAIN_LANGUAGE.md`](PROJECT_PROGRESS_PLAIN_LANGUAGE.md).

Friends-demo track (2026-10-10, separate from the items above):

7. Product Owner applies the migrations to the new Supabase project (`npx supabase db push --linked`) and confirms "Allow anonymous sign-ins" is on.
8. Run `npm run test:integration`, fix failures, then walk the Group flow with two browser sessions.
9. Product Owner creates the public hosting repository (or chooses another host); build with `npm run build:web:demo -- --base /<repo>` and publish `dist-web/`.
10. Real-phone check: photo picker, drawing, Sticker drag / pinch, image saving, invite share.

## Active Decisions

- `DEC-021` — current 7bam is isolated from old Mewri / old 7bam and their skills, handoffs, code, schemas, and prompts.
- `DEC-023` — Page-direct fixed-pen Doodle, bundled Sticker baseline, and gated on-device Photo cutout scope.
- `DEC-024` — long-running chat handoffs use repository-verified checkpoints and a concise current-state snapshot without duplicating existing canonical decisions or operating rules.
- `DEC-026` — iOS identity is `com.kodaisaito.zine`; paid Apple Developer enrollment and Apple / EAS external setup are deferred.
- `DEC-027` — M4-DS-04 remains HOLD/unpassed and M4-DS-05 remains not started while active work moves to the independent M-005 read-only preflight; Video remains feature OFF.
- `DEC-028` — Edge Function orchestration and isolated media inspection are separated; promotion preserves inspected object identity; failed/discarded/orphan quarantine media has approved cleanup deadlines, while external worker setup remains deferred.
- `DEC-029` — the commander writes a bounded implementation instruction, the Product Owner submits it to Codex CLI in a visible local terminal, and a compact result is followed by a thin independent Repository audit. `DEC-025` is superseded.
- `DEC-030` — authenticated Server orchestration issues opaque identity; isolated worker recomputation is authoritative; processed Clip and selected Thumbnail are separate immutable objects in one job and must both pass or be cleaned up as one set. External setup remains deferred.
- `DEC-031` — measurement and production preparation are separate; production staging retains the two local files until both receipts, uses foreground retry and a 24-hour incomplete-job cleanup bound, computes provisional hashes before Server job issuance, and models one Video Asset aggregate with primary Clip and immutable Thumbnail derivative. External setup remains deferred.
- `DEC-032` — Private Group content read uses authoritative requested-context Group ownership, exactly `active` target-Group Membership, and the same metadata-free `NOT_FOUND` for unauthorized and nonexistent resources. Public remains OFF; pre-distribution implementation preparation is required, while Activation is separately gated.
- `DEC-033` — TST-033 Solo access uses authoritative requested-context SoloWorkspace owner evidence, separate read / create / update / remove operations, exactly `active` Workspace access, and the same metadata-free `NOT_FOUND` for unauthorized, nonexistent, and unknown inputs. Solo Workspace remains PROVISIONAL; Completion was outside DEC-033 and now has only the separate DEC-035 minimum boundary.
- `DEC-034` — TST-058 Invite creation authorization uses authenticated actor, requested target Group, authoritative exactly `active` Membership, and exactly `active` Group evidence. Creator / Group Admin equivalent / Platform Role is not alternate evidence; all denials use the TST-058-specific metadata-free `NOT_FOUND`. Invite issuance remains outside DEC-034 and now has only the separate DEC-035 logical lifecycle boundary.
- `DEC-035` — Private Solo Completion requires the exact active owner’s explicit operation and a fixed immutable Completed revision without Group Approval or Public. Invite lifecycle is bound to one Group, active inviter evidence, and one Email recipient with hash-only token storage, one-time / expiry / revocation states, creation idempotency, and minimal Audit. Simple Private reads require RLS; atomic multi-row mutations require authenticated Server transactions. Git-managed migration proceeds from external-connection-free local preparation to synthetic-data isolated staging before separately gated production actions. Physical implementation and external setup remain deferred.
- `DEC-036` — Auth deletion immediately revokes Login / Session while a minimized domain User tombstone preserves required work / Membership / Audit integrity without unconditional cascade. Each User / Group has one current Membership separated from history / Audit; duplicate or contradictory current evidence is never auto-selected and fails closed for read / create / update with an auditable repair entry. Only exactly `active` current Membership allows authorization; nonactive records are not immediately physically deleted. Physical implementation, complete lifecycle, retention, repair, and recovery details remain deferred; DEC-012 and RSK-016 remain unchanged.
- `DEC-037` — stable domain User plus nullable unique Auth mapping; one current Membership per User / Group pair with multiple Group membership allowed; write duplicate prevention plus read exact-one; non-exposed boolean helper first candidate; explicit minimum grants and internal boundaries; metadata-free denial without privileged existence fallback; existing-ID negative matrix; and additive first migration. The physical relation foundation and helper security mode / function / focused harness were resolved by the DEC-040／DEC-042 local-only checkpoints. Current / history expansion、RLS、grant、actual integration、and external setup remain unfinished; actual RLS is `NOT READY`.
- `DEC-038` — Database-generated random UUID v4, nullable unique Auth mapping within domain User, authenticated-Server detach plus `SET NULL` equivalent, relation-specific delete-action candidates without domain-data cascade, minimal active / nonactive marker, and existing CLI＋pgTAP first candidate with local-only guard. Docker read-only confirmation is complete; Docker install and all runtime operations remain separately gated. Physical implementation and actual RLS remain deferred.
- `DEC-039` — `7bam-dev` is disposable isolated development only with synthetic data. It creates a narrow exception to DEC-038's Docker-runtime prerequisite for additive relation-foundation structural verification, while keeping CLI connection、migration apply、Project mutation、real data、RLS、staging / Production separately gated and retaining all local verification debt.
- `DEC-040` — non-exposed `private` relation names, minimal columns, nullable unique Auth mapping, User／Group pair unique, non-cascade FK, one Group lookup index, safe structural pgTAP scope, explicit local／linked targets, and separate file / preview / apply / test Gates are confirmed. `167b193` implements only the static files; the local-only execution Gate passed on 2026-08-26, while linked/remote apply、linked Database verification、and actual RLS remain separately gated / `NOT READY`.
- `DEC-041` — Asset Library is not a standalone beta screen、route、or Product scope. Group Home enters `SCR-EDT-001`, where the Editor Asset tray selects only authorized Group-scoped Photo Assets. No new Screen / Test / Work package ID is created; Public、Video、Photo cutout Sticker、other-author Sticker reuse、and real-time coediting remain disabled, while Figma and implementation remain separately gated.
- `DEC-042` — the private Group Membership helper's exact three-file static implementation、local validation、local-only prospective-owner approval、apply、and actual-owner verification are complete. DEC-043 later grants `authenticated` EXECUTE only for its local minimum Group identity read slice; corruption behavior、broader RLS、and linked / remote apply remain unfinished. M2 is unpassed and actual RLS is `NOT READY`.
- `DEC-043` — the id-only `public.groups` Group identity SELECT backed by authoritative `private.groups(id)` and `private.is_active_group_member(id)` is implemented and verified only in an isolated local Postgres. The local migration、approved owner、minimum authenticated ACL、31-test RLS suite、and corrected 27-test helper suite passed. Write、settings / content、corruption fixture / behavior、HTTP mapping、linked / remote operations、and broader actual RLS remain separately gated.

## Open Questions

- What hard byte ceiling, if any, should be approved after device measurements?
- Are any frame-rate, audio channel, or audio sample-rate allowlists required after actual fixture evidence is available?
- Which isolated worker provider and runtime will inspect duration, signature, bytes, codec, and malformed media, and what are its account, cost, Privacy, processor, and Secret requirements?
- How should foreground retry and a cleanup deadline breach be surfaced to the User without creating a Post or READY Asset?
- M4 questions remain open: native Swift compile, eligible iOS 17+ device, paid Apple enrollment/build approval, device measurements, and human cutout-quality review.
- TST-034 detail remains open: page count、required content、Primary Theme、empty Page、active lock、post-completion editing.
- Invite / Supabase technical choices remain open: Email normalization、token format / entropy、concrete expiry、hash algorithm、rate limit、physical fields、SQL / policy / function names、security mode、account / Project / region / plan / billing / CLI / directory names.
- DEC-036 technical and operational details remain open: concrete domain User tombstone content / retention / complete deletion / Backup erasure / legal and Privacy conditions、physical current-Membership / history representation、table / field / constraint、event schema、status enum、rejoin transition、repair actor / UI / notice / deadline / automation、complete lifecycle、retention、recovery deadline / procedure.
- DEC-037 implementation details remain open beyond the relation foundation、helper、and DEC-043 minimum local RLS slice: current / history expansion、broader API schema、HTTP mapping、corruption fixture / behavior / harness、rollback command、Group content RLS、linked / remote apply. DEC-043 resolves local static implementation、owner approval、apply、and focused negative integration only for id-only `public.groups`; it does not make actual RLS overall or M2 ready.
- DEC-038 details narrowed by DEC-040 and `167b193`: full status vocabulary、rejoin / retention / recovery、detach Server implementation and Audit / retry behavior、local-only corruption guard / fixture / command remain open. Docker runtime operations remain separately gated.
- DEC-039 login、link、history read、and dry-run preview completed only as individually approved checkpoints. Target identity and development-only / synthetic-data-only use are human-confirmed. The later linked apply-prerequisite preflight could not obtain the required linked-target evidence; Backup、valuable-data absence、linked test readiness、and rebuild acceptance remain open. The separate local-only execution does not authorize any linked/remote mutation.
- DEC-040 and `167b193` fix the initial static artifact contents. Local-only migration and pgTAP execution is complete, while linked/remote apply、linked Database test、forward-fix implementation、and Project rebuild remain separately gated.

## Verification Status

2026-10-10 afternoon demo polish slice (HEAD `f37291f`):

- Freshly executed: `node --test --test-isolation=none` — passed, 295 pass / 0 fail. `npm.cmd run typecheck` — passed. `npx eslint .` — passed. `node scripts/build-web-demo.mjs --mode solo` — built (writes only the Git-ignored `dist-web/`).
- Migration dry run: all five migrations were applied to an in-process Postgres (PGlite, kept outside the repository, with minimal stand-ins for the Supabase `auth` and `storage` schemas), and about 45 permission / rule checks passed (outsider sees nothing, direct writes refused, lock / save / approve rules, invite single use). This is NOT a substitute for the real project: real Supabase auth, Storage, PostgREST, and RLS on `storage.objects` remain unverified. `scripts/group-sharing-integration.mjs` has still never been run. The PGlite run was not repeated in this documentation update.
- Browser checks (desktop Chrome, local static server): solo demo Welcome → Today → post → Photos → create ZINE → Editor with Stickers was seen and looked right; Group preview Today and Photos (with the selection sheet) were seen; ZINE list, Group tab, and invite creation were confirmed through the DOM only.
- NOT verified: Sticker drag / pinch / drawing after this slice's gesture rewrite (the browser window was hidden, so the canvas never received layout), image saving, share sheet, Reader, Group Editor and approval flow on screen, any real phone (iOS Safari / Android Chrome), the real photo picker, screen readers. Visual, Dynamic Type, Safe Area, and VoiceOver acceptance remain open.
- Later the same day (review follow-up): Sticker drag and pen drawing were exercised in desktop Chrome through synthetic mouse events on the solo Editor; the dragged Sticker moved to the expected Page position and the stroke was stored and drawn as a smoothed path. A two-finger pinch was later exercised the same way with synthetic touch events (tap selected the Sticker; the pinch changed its size and angle, kept its position, and was stored as one step). Real fingers and every phone remain unverified. The migration dry run was repeated after the rule changes above (own expired lease can save, takeover blocks the earlier holder, approval is not blocked by another Member's lock) and passed.
- Group preview walk-through (desktop Chrome, in-memory fake, driven through the DOM with synthetic mouse events because the browser window stayed in the background; no screenshots): select photos → create ZINE → Editor shows the fitted Page with the dock below it → place a Sticker → drag it (position changed as expected) → 「完了」 → pen stroke (stored) → 「保存しました」 → approve immediately (accepted, 1 of 4) → the other seeded Members approve → Reader opens by itself → Page with decorations fits above the pager and the save button → 「このページを画像で保存」 produced an image and offered 「画像を保存・共有する」 (the share sheet itself was not opened). The same Editor layout was measured in the solo demo. `npm.cmd run build:ios` still exports. None of this replaces a real phone or the real Server.
- Known open issues at that HEAD (the first was addressed later the same day, see the review follow-up bullets under Completed): closing the tab does not release a Page lock (it expires after 60 s); a save response arriving late after a heartbeat failure can confuse a newer save (rare, data safe); if the user keeps editing after a lost save, the retry is reported as stale; the governance document `AGENTS.md` still names Codex as the executor although the Product Owner switched implementation to Claude Code on 2026-10-09 (not edited, needs Owner decision); the deviations listed under the 2026-10-10 Group sharing slice (no email auth, invites not bound to a recipient, approvals by current members, no page history) are unchanged.
- No M2〜M4 Test ID, actual RLS readiness (`NOT READY`), or Gate state changed; nothing was deployed, applied, or pushed by this documentation update.

DEC-043 docs-only minimum Group identity read RLS checkpoint on 2026-08-28:

- The Product Owner approved decisions 1〜6 for documentation only. The first actual RLS target is limited to id-only `public.groups`, with `private.groups(id)` as authoritative internal identity and a future SELECT policy condition of only `private.is_active_group_member(id)`.
- A future policy migration may grant `authenticated` only `SELECT` on `public.groups` and `EXECUTE` on the helper. It must not grant direct access to private relations or add `INSERT` / `UPDATE` / `DELETE`, Group settings、Post、ZINE、Asset、corruption fixture、or HTTP `NOT_FOUND` implementation.
- This checkpoint created no SQL、relation、migration、RLS policy / enablement、grant execution、Database test、linked / remote operation、Requirement、Test ID、formal Work package、or handoff. M2 remains unpassed and actual RLS remains unimplemented、unverified、and `NOT READY`.

DEC-043 local-only minimum Group identity read RLS execution checkpoint on 2026-08-30:

- `705fc5f2bbafe2cedf0813c68853d5dccdba05c5` implemented the exact approved four-file static package. Migration / focused RLS pgTAP SHA-256 values are `4b715cd51a2f39f27cbbbf0900330fc3df8230683f186797d6da97fd321de057` and `c9dcb2cf5af6ca2b8917a1974feafff10b809a19ca5f4529f38ac0e3f4556c04`; existing foundation and helper migrations remain unchanged.
- In the isolated local Postgres, `current_user=session_user=postgres`; the Product Owner separately approved `postgres` as prospective `public.groups` owner. Apply exited 0, version `20260828000000` is recorded, one id-only `public.groups` exists, actual owner matches `postgres`, RLS is enabled without FORCE, one authenticated SELECT policy uses only `private.is_active_group_member(id)`, and DML policies are absent. Authenticated has table SELECT and helper EXECUTE only; private schema USAGE and direct private-relation privileges remain absent.
- Focused RLS pgTAP SHA `c9dcb2cf5af6ca2b8917a1974feafff10b809a19ca5f4529f38ac0e3f4556c04` passed 31/31. The first updated helper pgTAP run failed 2/27 because two ACL assertions were inverted, while read-only catalog evidence confirmed the Database ACL was correct. `ef48983f9964df0c07b8ace6a5c556505dfe0afa` changed only the helper test and repository guard; corrected helper pgTAP SHA `67c0e4ffe1f5fed7c94ac9888be97a3609af662cc3ec70540b5ab3fa85e729be` then passed 27/27.
- Closeout found one running healthy Postgres container、zero temporary `pg_prove` containers、and only `supabase/gotrue:v2.194.0`、`supabase/postgres:17.6.1.156`、`supabase/pg_prove:3.36` images; the Codespace reached `Shutdown`. No linked / remote Supabase、Production、formal staging、real data、corruption fixture / behavior、broader Group content RLS、HTTP mapping、new Decision、Requirement、Test ID、formal Work package、or handoff was created or completed. M2 remains unpassed and actual RLS overall remains `NOT READY`.

DEC-042 docs-only Security Review checkpoint on 2026-08-26:

- The Product Owner-approved helper boundary is recorded without implementation. `private.is_active_group_member(target_group_id uuid) RETURNS boolean` resolves authentication internally and allows only the exact-one mapped domain User / exact-one target-Group current Membership case with `is_active=true`; every other case returns false.
- `SECURITY DEFINER` is conditionally approved only with empty `search_path`, schema-qualified static references, no dynamic SQL or `LEAKPROOF`, no `ALTER OWNER` or owner-role hardcode, and transactional create plus revocation from `PUBLIC`、`anon`、`authenticated`、`service_role`. No owner-external EXECUTE grant or RLS change is approved.
- The ordered remaining Gates are separately approved future exact three-file static implementation、local static validation、prospective-owner evidence verification、Product Owner approval of that exact evidence、separately approved Database apply and execution、then post-apply actual-owner verification. No SQL、Database、linked / remote Supabase、Production、formal staging、or real-data action occurred. M2 remains unpassed and actual RLS remains unimplemented、unverified、and `NOT READY`.

DEC-042 local-only helper execution checkpoint on 2026-08-27:

- Commit `4d4d494655222fd992199a1e0bcbdb9b8741647b` (`feat: add Group membership helper migration`) contains the exact three approved static files. Migration SHA-256 is `e537b9f193dd1856a164ffec6dd2d3449641a8bc39195048dc2d42893fa4b512`; pgTAP SHA-256 is `4d62ce1948af78dff01e40bb77b2d7e7e6e5201b49f1292b3deec881b2156b51`. Focused 46/46、typecheck、targeted lint、and diff checks passed. Full lint failed on the pre-existing 49 errors in scope-external `.tmp/ui-bridge-plugin/UI-Bridge-v0.1/code.js`.
- Product Owner-provided isolated Codespace evidence recorded `current_user=session_user=postgres`, all three private relation owners `postgres`, and `SUPERUSER=false`、`BYPASSRLS=true`、`LOGIN=true`; the role was not `anon`、`authenticated`、or `service_role`. The Product Owner separately approved this local-only prospective owner.
- Local migration apply exited `0`; version `20260827000000` is `recorded=true`; exactly one helper exists; actual owner is `postgres` and matches the approved owner and common relation owner. Focused helper pgTAP exited `0` with `Files=1`、`Tests=27`、PASS.
- Post-test evidence reports Postgres running and healthy, temporary `pg_prove` container count `0`, and matching artifact SHA values. The TUI exited and the Codespace is stopped. The commander did not reconnect to or rerun the Database operation.
- Existing foundation migration and 54-test artifact are unchanged. Linked / remote Supabase、Production、formal staging、and real data were not applied or changed. RLS policy / enablement、`authenticated` EXECUTE grant、actual RLS negative integration、corruption fixture / behavior remain unimplemented or unverified. M2 remains unpassed and actual RLS remains `NOT READY`. No new Decision、Requirement、Test ID、formal Work package、or handoff was created.

Local-only Relation Foundation execution checkpoint on 2026-08-26:

- Product Owner-provided external Codespace evidence records a visually confirmed Personal Codespaces product budget of `$0` with `Stop usage` `Yes`; the same isolated blank-template Codespace was used and is now stopped. The target was an empty local-only Postgres, not linked or remote Supabase, and linked/remote Supabase、Production、formal staging、and real data were not accessed or changed.
- Migration `20260810000000` was reported `recorded=true`. The corrected canonical test SHA-256 is `cf964377311d45d4a212617ae8bc3de9afecda4c5fc45ef7ea71541255c5fd8c`; local pgTAP returned exit `0`, `Files=1`, `Tests=54`, `Result=PASS`.
- Post-test inventory reported exactly one Postgres container, running and healthy; zero temporary `pg_prove` containers; and only `supabase/gotrue:v2.194.0`、`supabase/postgres:17.6.1.156`、`supabase/pg_prove:3.36` images. The commander did not reconnect or independently rerun the Database operation. This passes only the local Relation Foundation execution checkpoint; M2 remains unpassed, actual RLS remains unimplemented、unverified、and `NOT READY`, and all unfinished TST、Auth / OTP、Server enforcement、RSK-016、and other existing Gates remain unchanged.

Account-transfer handoff verification on 2026-08-18:

- Branch `main` and HEAD `8dc5aa02c9af610355068250591deda2e8b81ce4` were verified with no remote/upstream、empty stash、one worktree、and no pre-handoff tracked staged/unstaged change.
- Twenty-two pre-existing untracked paths were preserved unread and unchanged: five protected artifact/data/model-routing files、one repository-local UI review Skill、and 16 files under `design/ui-bridge-v0.1/`.
- `git show --check` passed for `35d7809` and `8dc5aa0`; `node --test tests/repository.test.mjs` passed `33/33`.
- No full suite、typecheck、lint、build、native compile、migration apply、SQL、pgTAP Database test、Docker/Azure operation、Figma write、or external action was run for this docs-only handoff.

Static-only relation foundation checkpoint on 2026-08-10:

- `167b193f7863f733f63c66974d2dc593a2c6d1a6` contains exactly `supabase/migrations/20260810000000_create_group_relation_foundation.sql`、`supabase/tests/group_relation_foundation.test.sql`、and `tests/repository.test.mjs`.
- CLI validation reported focused repository `33/33`、full suite `205/205`、typecheck、lint、diff / cached / committed checks passed. Commander re-audit reran focused `33/33` and statically confirmed 54 planned pgTAP assertions、begin / finish / rollback、approved DDL only、and exact parent / scope; full suite、typecheck、lint were not redundantly rerun.
- The migration and pgTAP have not been previewed、applied、or executed. Database structure、constraints、Auth detach behavior、actual RLS、and Project state remain unverified / unchanged.

Post-login link preflight and Dashboard target confirmation on 2026-08-10:

- The go / no-go preflight returned `NOT READY` with Critical `0` and High `3`: credential persistence / actual CLI identity, target identity, and trace redaction. Commander re-audit confirmed HEAD unchanged, exact CLI `2.111.0`, expected metadata directories absent, and repository test `33/33` passed.
- Read-only Dashboard inspection confirmed the exact `7bam-dev` display name, internal reference consistency without recording the value, intended account / Organization owner, Free plan, Tokyo region, Healthy status, PostgreSQL 17, and paid add-ons disabled. No Secret page was opened and no setting changed.
- The Product Owner confirmed the intended account / Organization and that `7bam-dev` remains disposable development-only with synthetic data, not real Production, formal staging, or friend beta. This resolves the target-identity High finding.
- A later blocker-resolution preflight and commander official-source verification confirmed that PR `#5891` redacts API keys at the tracing boundary and PR `#5913` fixes stale Windows logout credentials and closes issue `#5890`; both are listed in v2.110.0 release notes, and installed v2.111.0 is its direct successor. Technical link readiness is therefore `READY WITH APPROVAL` through route A. Link remains unexecuted, and actual RLS remains `NOT READY`.

Supabase CLI link-only checkpoint on 2026-08-10:

- After separate Product Owner approval and the isolated `7c534c5` emergency handoff commit, exact CLI `2.111.0` link-only execution completed in a visible local Terminal using a masked, human-supplied Project reference. No Project list、login rerun、Secret display、DB password input、schema、SQL、migration、RLS、or Database / Project mutation was requested or recorded.
- Commander verification found `supabase/.temp/project-ref` and expected non-empty link metadata, confirmed the metadata path is ignored, and found tracked worktree / index clean. Metadata values and Secret / trace contents were not displayed or read.
- The Repository is linked, but M2 remains unpassed and actual RLS remains unimplemented, unverified, and `NOT READY`. Migration creation / static audit、preview、apply、and every Project mutation remain separate approvals.

Supabase CLI login checkpoint on 2026-08-09:

- The read-only cloud connection preflight completed before login. It confirmed the exact local CLI `2.111.0`、expected local metadata and exclusion boundaries、Secret risks、target identity checklist、stop conditions、and four separately gated approvals without contacting a Supabase account or Project.
- Based on a separate Product Owner approval, only CLI login was executed. The first PAT named `7bam-local-cli-2026-08` was confirmed `Never used` and revoked; no token value、prefix、suffix、Database password、API key、or connection string is recorded.
- CLI agent auto-detection selected JSON non-interactive mode. Login ultimately succeeded through browser authentication with `--agent no`, as confirmed by the Product Owner in a visible Terminal.
- No plaintext `~/.supabase/access-token` or new trace file was detected. Existing trace contents and `telemetry.json` contents were not read; only the latter's timestamp update was observed. `cmdkey` / `vaultcmd` did not detect a Supabase-named credential target, so native storage and persistence are not independently verified.
- No Project list、link、Secret retrieval、schema、SQL、migration、RLS、Database / Project mutation、Docker、or Azure operation occurred. The Repository remained unchanged by login and remains unlinked. M2 remains unpassed, actual RLS remains `NOT READY`, and all M4 / M5 / Video / Public / Solo and other existing Gates remain unchanged.

Cloud development fallback and DEC-039 recording on 2026-08-09:

- `0992d5f7cf8a4782b5b22436d0506c78ee3e5425` added only `M2_CLOUD_DEV_FALLBACK_DECISION_BRIEF.md` as proposed non-canonical input. The Product Owner response was exactly `5件すべての推奨案を承認する。`; `DEC-039` is the durable canonical record and the brief is approved, non-canonical input.
- The five boundaries are disposable isolated development with synthetic data only; a relation-foundation-only exception to local-first; separate CLI login / link / Secret approvals; Git migration with separated preview and per-apply approval plus destructive-operation prohibition; and supplemental cloud evidence with local / restore verification debt retained.
- This checkpoint creates no Work package or Test ID and performs no CLI login／link、Secret access、schema、SQL、migration、RLS、function、pgTAP、Docker、Database、Project change、Backup、or deploy. M2 and actual RLS remain unpassed / `NOT READY`; all other Gates remain unchanged.

Group RLS technical boundary and DEC-037 recording on 2026-08-08:

- `2775c32a58f1a71b0cc8337d24b02c0bcef21a1e` added only `M2_GROUP_RLS_TECHNICAL_DECISION_BRIEF.md`; `3be80d096f5a96a073de0210466fdd4e488d1473` aligned the Auth mapping recommendation. Both changes were docs-only and the brief remained proposed, non-canonical input until Product Owner approval.
- The Product Owner response on 2026-08-08 was exactly `8件すべての推奨案を承認する`; `DEC-037` is the durable canonical record with status `CONFIRMED / GROUP RLS TECHNICAL BOUNDARY / IMPLEMENTATION DEFERRED`, and the brief is `APPROVED INPUT / RECORDED AS DEC-037 / NOT SOURCE OF TRUTH`.
- The eight approved boundaries are stable domain User plus nullable unique Auth mapping; one current Membership per User / Group pair with multiple Group membership allowed; write duplicate prevention plus read exact-one; non-exposed boolean helper first candidate; explicit minimum grants and internal boundaries; metadata-free denial without privileged existence fallback; the existing-ID minimum negative-test matrix; and additive first migration with synthetic local verification, separately approved isolated staging, environment-specific human approval, and forward-fix for data-loss Risk.
- This checkpoint creates no formal Work package and does not implement or validate schema、table / column / field / constraint / index、SQL、migration file、RLS policy、function、pgTAP、dependency、code、test harness、DB、Docker、Supabase CLI runtime、or external connection. `SECURITY INVOKER` / `DEFINER`、owner、`search_path` and other physical choices remain unconfirmed; `DEFINER` would require a separate Security Review.
- M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video and Public remain OFF; M4-DS-04 remains HOLD/unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL; TST-034 has only the DEC-035 minimum boundary; DEC-012 remains `PROVISIONAL / EXPERT REVIEW`; RSK-016 and Member removal / Group deletion feature OFF remain unchanged.
- The next candidate is only an external-connection-free, no-change physical schema / minimum Group-read RLS implementation-boundary read-only preflight. It may compare boundaries but creates no formal Work package、schema、SQL、migration、RLS、function、or pgTAP.

Group Membership Product boundary and DEC-036 recording on 2026-08-08:

- `f539fff8667c411ed49b5b102669ef0462185f71` added only `M2_GROUP_RLS_PRODUCT_DECISION_BRIEF.md` as `PROPOSED DECISION INPUT / NOT SOURCE OF TRUTH / NOT APPROVED`.
- The Product Owner response on 2026-08-08 was exactly `4件すべての推奨案を承認する`; `DEC-036` is the durable canonical record and the brief is `APPROVED INPUT / RECORDED AS DEC-036 / NOT SOURCE OF TRUTH`.
- The four approved boundaries are immediate Login / Session revocation plus minimized domain User tombstone without unconditional Auth cascade; one current Membership per User / Group separated from history / Audit; duplicate / contradiction fail-closed with no automatic priority and an auditable repair entry; and exactly `active` current Membership as the only allow evidence with nonactive records not immediately physically deleted.
- This docs-only checkpoint does not implement or validate schema、table / field / constraint、status enum、SQL、migration、RLS policy、Server function、pgTAP、dependency、code、test、DB、Docker、Supabase CLI runtime、or external connection.
- DEC-012 remains `PROVISIONAL / EXPERT REVIEW`; RSK-016 and Member removal / Group deletion feature OFF remain unchanged. Existing Post / Asset handling is not inferred.
- M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video and Public remain OFF; M4-DS-04 remains HOLD/unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL; TST-034 has only the DEC-035 minimum boundary approved.
- The then-next physical schema / minimum Group-read RLS technical decision read-only preflight is complete, and its approved result is recorded as DEC-037 without implementation.

M2 Supabase boundary preflight and DEC-035 recording on 2026-08-04:

- The read-only M2 remaining-work prioritization preflight completed without file mutation or external access. It found completed local contracts but no Supabase dependency、client、environment contract、schema、migration、RLS / Storage policy、Server function、integration harness、or external project connection.
- `40b6954343b4267c0ca44e8e24a17e2c088b0430` added only `M2_SUPABASE_BOUNDARY_DECISION_BRIEF.md` as proposed non-canonical input. The Product Owner response on 2026-08-04 was exactly `4件すべて推奨案を承認する`.
- `DEC-035` is the durable canonical record. The brief status is `APPROVED INPUT / RECORDED AS DEC-035 / NOT SOURCE OF TRUTH`.
- The four approved boundaries are Private Solo Completion、Invite record / recipient / lifecycle、RLS / Server function responsibility、migration / rollback / environment. TST-034 has only its minimum boundary approved; detailed Completion conditions and implementation remain incomplete.
- This docs-only checkpoint does not implement or validate code、test、dependency、schema、SQL、migration、RLS policy、Server function、Supabase / Resend connection、account、Project、Secret、cost、Backup、deploy.
- M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video and Public remain OFF; M4-DS-04 remains HOLD/unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL.
- The next candidate was an external-connection-free local Supabase scaffold / RLS test-harness read-only preflight, without a formal Work package ID; this candidate is complete.

Supabase local scaffold closeout on 2026-08-04:

- The external-connection-free local Supabase scaffold preflight completed. Docker-compatible runtime and Supabase CLI were not detected during the preflight, and no Docker, DB, account, Project, or external connection was used.
- Product Owner approval covered only the exact Supabase CLI dev dependency, npm registry download, and six-file local scaffold change. Docker、schema、migration、RLS、external connection、Secret、`@supabase/supabase-js` were outside approval.
- `87cf2af657de922333b585ab39d7ef2c2eb33e58` (`chore: scaffold local Supabase tooling`) has parent `e58f3c2a7434f9eb72270743098c5122b8efac0d` and exactly six changed files: `.gitignore`、`.easignore`、`package.json`、`package-lock.json`、`supabase/config.toml`、`tests/repository.test.mjs`.
- Supabase CLI `2.111.0` is an exact dev dependency; `@supabase/supabase-js` is absent. The 15 added lockfile resolved URLs are all under `registry.npmjs.org`. `project_id` is `7bam`; no actual Secret、service role、remote Project、or external public host is configured. Supabase local state is excluded from Git and EAS upload. No schema、SQL、migration、seed、RLS、Storage policy、or Function exists.
- CLI validation passed: repository test 33/33, EAS upload boundary test 1/1, full suite 205/205, typecheck, lint, and diff checks. Commander independently confirmed commit、parent、six-file scope、Git state、dependency/version/registry boundaries, reran repository 33/33 and EAS 1/1, confirmed CLI 2.111.0, and found Critical / High 0. The commander did not rerun full suite、typecheck、or lint; those remain the CLI implementation validation results.
- M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video and Public remain OFF; M4-DS-04 remains HOLD/unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL; TST-034 has only its approved minimum boundary, with detailed conditions and implementation incomplete. Supabase account、Project、Secret、staging、and Production remain unapproved and unconnected.
- The physical schema / minimum Group-read RLS technical decision read-only preflight later narrowed by DEC-036 is complete, and its approved result is recorded as DEC-037 without implementation.

TST-058 read-only preflight and DEC-034 recording on 2026-08-03:

- The preflight returned local TST-058 contract readiness `CANONICAL DECISION REQUIRED` and actual Supabase / RLS readiness `NOT READY`. It found no conflict with DEC-017's all-active-Member Invite principle and did not implement code or tests.
- `382ea8192bd129bcf776798b45807bc0c873f566` added only `TST058_INVITE_AUTHORIZATION_DECISION_BRIEF.md` as proposed, non-canonical decision input. On 2026-08-03 the Product Owner's actual response was `4件すべての承認`, approving all four recommendations.
- `DEC-034` is the durable canonical record. Local TST-058 canonical readiness is resolved for a dependency-free authorization contract only: requested target Group / active Membership evidence, exactly `active` Group lifecycle, TST-058-specific metadata-free `NOT_FOUND`, and separation from Invite issuance.
- This documentation-only checkpoint does not implement or validate code、test、token、Invite record、Email、Membership creation、recipient binding、expiry、cancellation、hash、creation idempotency、Audit、rate limit、timeout、DB、schema / migration、RLS policy、Server, or external operations. Actual RLS remains `NOT READY` and M2 remains unpassed.
- Public and Video remain OFF, M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Solo Workspace remains PROVISIONAL. TST-034 was undecided at this 2026-08-03 checkpoint; DEC-035 now approves only its minimum boundary.

TST-058 Invite creation authorization local contract closeout on 2026-08-03:

- `86d9331da4b5703caa9027eabde564c38258809e` (`feat: model Invite creation authorization`) completed the dependency-free contract and negative tests in exactly two files: `src/auth/inviteCreationAuthorization.ts` and `tests/invite-creation-authorization.test.mjs`.
- The contract requires authenticated actor, requested target Group, exactly `active` Group evidence, and exactly `active` Membership evidence. Role or creator attributes are not alternate evidence. All denials return the same metadata-free `NOT_FOUND`; exact schema, fail-closed behavior, determinism, input immutability, and frozen allow/deny results are covered.
- CLI validation passed: focused 13/13, Auth regression 54/54, full suite 204/204, typecheck, lint, and diff checks. Commander independent re-audit passed Auth regression 54/54 and confirmed commit, scope, hunks, Git state, and DEC-034 boundaries with Critical / High findings 0.
- `MODULE_TYPELESS_PACKAGE_JSON` remains a known non-blocking warning; package configuration was not changed. Actual Supabase, RLS, DB, Email, Invite issuance, and iOS build remain unimplemented and unverified.
- M2 remains unpassed; actual RLS remains `NOT READY`; M5 remains unpassed; Video and Public remain OFF; M4-DS-04 remains HOLD/unpassed; M4-DS-05 remains not started; Solo Workspace remains PROVISIONAL. The M2 remaining-work preflight and DEC-035 recording are now complete; TST-034 has only its minimum boundary approved and its details / implementation remain incomplete.

TST-033 read-only preflight and DEC-033 recording on 2026-08-03:

- Product Owner approved all four recommendations in `TST033_SOLO_OWNER_DECISION_BRIEF.md`; `DEC-033` is the durable canonical record and the brief is not a source of truth.
- Static documentation review traces `DEC-033` to `PER-019` and `TST-033`, covering Solo Workspace / Post / ZINE / Asset, read / create / update / remove, requested-context owner evidence, exactly `active` access, metadata-free `NOT_FOUND`, and object ID substitution negative cases.
- This documentation-only checkpoint does not add or validate code, dependency, SQL, schema / migration, RLS policy, DB, Storage, Server, UI, network, external Service, account, Secret, cost, Completion, Public, Group migration, Asset sharing, physical deletion, or retention. Actual RLS remains `NOT READY`.
- Solo Workspace remains PROVISIONAL, M2 and M5 remain unpassed, Public and Video remain OFF, M4-DS-04 remains HOLD/unpassed, and M4-DS-05 remains not started. TST-034 was undecided at this DEC-033 checkpoint; DEC-035 now approves only its minimum boundary.

TST-033 Solo authorization local contract closeout on 2026-08-03:

- `52686258977ddedea3d40ec121b00faa71a8d4bc` completed the dependency-free DEC-033／PER-019／TST-033 contract in exactly two files: `src/auth/soloAuthorization.ts` and `tests/solo-authorization.test.mjs`.
- Solo Workspace、Solo Post、Solo ZINE、Solo Assetの4 resourceに対するread、create、update、通常表示からのremoveを分離し、requested-context SoloWorkspace owner evidence、Solo Asset private parent context、exact `active` lifecycle、metadata-free `NOT_FOUND`、exact schema、fail-closed、入力非破壊、決定性、frozen result、dependency-free境界を検証した。
- Focused test passed 16/16、Invite／Private visibility／Solo regression passed 41/41、full suite passed 191/191、typecheckとlintがpassした。Commander独立再監査でfocused 16/16とtypecheckを再合格し、Critical / High findingは0だった。
- `MODULE_TYPELESS_PACKAGE_JSON` warningは残るがpackage設定変更の理由にはしない。Actual Supabase、RLS、DB、Storage、schema、migration、Server、UI、networkは未実装・未検証で、actual RLSは`NOT READY`のままとする。
- M2は未合格、Solo Workspace全体はPROVISIONAL、Public／VideoはOFF、M4-DS-04はHOLD/unpassed、M4-DS-05は未開始、M5は未合格のままとする。この時点ではTST-034の判断がなかったが、DEC-035が現在は最小境界だけを承認し、詳細条件と実装は未完了のままとする。

TST-004 Private visibility local contract closeout on 2026-08-03:

- `03f7c397de95914561f7e5d14b7e32eb8ec93bb6` completed the dependency-free DEC-032／PER-031／TST-004 contract for Group、Group Post、指定Private ZINE、Private Asset. Exactly `active` target-Group Membership is required; unauthorized、nonexistent、不正入力 return the same metadata-free `NOT_FOUND`; Private Asset requires authoritative private parent reference evidence.
- Focused Private visibility test passed 12/12; Invite test passed 13/13; full suite passed 175/175; typecheck and lint passed. Commander independent re-audit repeated focused 12/12 and typecheck, with Critical / High findings 0.
- Actual Server evidence、Supabase、RLS、DB、Storage、schema、migration、UI、network remain unimplemented and unverified. Actual RLS remains `NOT READY`.
- M2 remains unpassed, Public and Video remain OFF, M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, and M5 remains unpassed.
- The TST-058 read-only preflight, DEC-034 canonical clarification, and `86d9331` local authorization contract closeout are complete. The later M2 remaining-work preflight, DEC-035 recording, and `87cf2af` local scaffold closeout are also complete. At this historical checkpoint, the next candidate was an external-connection-free local Supabase scaffold / RLS test-harness read-only preflight; it is now complete and no formal Work package ID or implementation is authorized for the next design preflight.

TST-004 read-only preflight and DEC-032 recording on 2026-08-03:

- The preflight distinguished a bounded dependency-free local authorization contract from actual Supabase RLS. `DEC-032` supplies the previously missing canonical ownership, Membership allow-state, and denial-redaction decisions.
- Actual Supabase RLS readiness remains `NOT READY`; no code, dependency, SQL, schema / migration, RLS policy, DB, Storage, Server, UI, Public runtime, external Service, account, Secret, network, or cost operation was implemented or verified.
- Public remains OFF. Implementation preparation is a required independent Gate before distribution to 10〜20 friends, not Activation approval.
- M2 remains unpassed. M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains feature OFF.

M2-AUTH-01a closeout on 2026-08-03:

- `d52db44` added only `src/auth/inviteClaim.ts` and `tests/invite-claim.test.mjs`; `672c589` modified only those same files for the commander audit correction.
- The final focused Invite claim test passed 13/13; the full suite passed 163/163; typecheck and lint passed. The contract remains dependency-free and does not execute Auth, Supabase, Email OTP, Resend, DB, RLS, UI, or external operations.
- This documentation-only closeout does not rerun code tests, typecheck, or lint. TST-004以降, actual Auth, Supabase, Email OTP, Resend, DB, RLS, UI, and external communication remain unimplemented and unverified.
- M2 remains unpassed. M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains feature OFF.

M5-VP-04e closeout on 2026-08-03:

- `cab1f12` added only `src/video/videoProductionHandoff.ts` and `tests/video-production-handoff.test.mjs`; `458c003` modified only those same files to remove unapproved retry/replay caps and add the 65-retry regression.
- Commander focused audit of the final contract passed 11/11. The local state contract remains dependency-free and does not execute Upload, Storage, DB, Server, worker, provider, Secret, account, cost, deploy, or external operations.
- This documentation-only closeout does not rerun code tests. M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains feature OFF.

Decision recording on 2026-08-03:

- Product Owner approved all five recommendations in `M5_PRODUCTION_HANDOFF_DECISION_BRIEF.md`; the durable record is `DEC-031`.
- Canonical Media, Data, Acceptance, Delivery, Index, and this Project State were updated to preserve the approved local-only boundary and external-setup exclusions.
- No code, dependency, Upload, Storage, schema / migration, Server, worker, Secret, account, cost, deploy, or external operation was performed.
- M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains feature OFF.

Checkpoint documentation verification on 2026-08-01:

- Repository and Git state were re-read from `docs/INDEX.md`, the routed canonical documents, `PROJECT_STATE.md`, recent commits, branch, remote/upstream, stash, worktree, staged, unstaged, and untracked state.
- The M5 decision brief and plain-language progress plan are documentation-only decision inputs. No code, schema, dependency, Upload, Storage, Server, worker, Secret, account, cost, or external operation was performed.
- No test suite was rerun for this documentation-only checkpoint. The most recent relevant code evidence remains the 37/37 focused M5 seam test result recorded below.
- M4-DS-04 remains HOLD/unpassed, M4-DS-05 remains not started, M5 remains unpassed, and Video remains feature OFF.

Freshly executed for the read-only `M5-VP-04d` post-implementation seam audit on 2026-07-31:

- `node --test tests/video-gate.test.mjs tests/video-measurement-harness.test.mjs tests/video-quarantine-lifecycle.test.mjs` — passed, 37/37.
- Static import audit found no App/runtime import of `videoGate`, `videoMeasurementHarness`, `videoQuarantineLifecycle`, or `VideoMeasurement`.
- Type audit confirmed that `M5-VP-02a` requires a surviving Clip `localUri`; `M5-VP-03a` returns `uploadAllowed: false`, `promotionEligible: false`, zero-residue cleanup, bytes but no URI or SHA-256; and `M5-VP-04c` requires two Server-issued object keys plus provisional SHA-256 / bytes.
- Canonical data audit confirmed DAT-010 Asset, DAT-011 UploadAttempt, and DAT-012 ProcessingJob exist, but their two-object ownership and idempotency relationship is not defined.
- No code, dependency, Upload, Server, Storage, worker, Secret, account, cost, or external operation was performed.

Freshly executed for the commander audit of `16f9f82` / `M5-VP-04c` on 2026-07-31:

- `git show --check 16f9f82` — passed; the commit contains only `src/video/videoQuarantineLifecycle.ts` and `tests/video-quarantine-lifecycle.test.mjs`.
- `node --test tests/video-quarantine-lifecycle.test.mjs` — passed, 17/17.
- `npm.cmd run typecheck` — passed.
- Static source audit found no import, dependency, network, Storage, DB, media, or Post runtime marker in the changed contract.
- Commander hunk audit confirmed distinct Clip / Thumbnail keys, Server-issued job scope, provisional Client claims, retained authoritative worker evidence, two-object promotion, whole-job cleanup, two-object deletion evidence, exact deadline boundaries, and deterministic idempotency conflicts.
- The CLI reported `npm.cmd test` passed 139/139 and lint passed; the commander did not duplicate the full suite or lint under the thin re-audit rule.
- No upload, Server, Storage, worker, Secret, account, cost, or external write was performed. M4 and M5 Gate states remain unchanged.

Freshly executed for the read-only M5 seam preflight and `OBSIDIAN-PILOT-01b` on 2026-07-31:

- `node --test tests/video-gate.test.mjs tests/video-measurement-harness.test.mjs tests/video-quarantine-lifecycle.test.mjs` — passed, 33/33.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run lint` — passed.
- Static import audit found no runtime connection among the measurement, local Gate, and quarantine lifecycle modules.
- Obsidian 1.12.7 opened `C:\7bam` locally. Restricted Mode was visually confirmed; Sync and Publish are disabled; no Community plugin configuration or plugin directory exists.
- `.obsidian/app.json` contains the local exclusion filter, and `git check-ignore -v --no-index .obsidian/app.json` resolves to root `/.obsidian/`.
- Obsidian performed its first local index immediately after opening the vault and before exclusion settings were available through the normal GUI. No protected file was manually opened, no external sync/publish/plugin operation was performed, and pre-index exclusion is not validated.
- No upload, Server, Storage, worker, Secret, account, cost, or external write was performed.

Freshly executed for `OBSIDIAN-PILOT-01a` at `2ee5b35` on 2026-07-30:

- `node --test tests/eas-upload-boundary.test.mjs` — passed, 1/1 during CLI validation and commander re-audit.
- `git check-ignore -v --no-index .obsidian/workspace.json` — resolved to root `/.obsidian/`.
- `git show --check 2ee5b35` — passed; commit scope is only `.gitignore` and `.easignore`.
- `.obsidian` does not exist. Obsidian installation, launch, indexing, Search exclusions, Restricted Mode UI, Sync, plugins, and external behavior remain unvalidated and unapproved.

Freshly executed for `M5-VP-04b` at `29ed6f1` on 2026-07-30:

- `node --test tests/video-quarantine-lifecycle.test.mjs` — passed, 13/13.
- `npm.cmd test` — passed, 135/135.
- `npm.cmd run typecheck` — passed.
- `npm.cmd run lint` — passed.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export; this did not compile Swift or exercise a media/Server runtime.
- `git show --check` for `8f348d0` and `29ed6f1` — passed; each commit contains only `src/video/videoQuarantineLifecycle.ts` and `tests/video-quarantine-lifecycle.test.mjs`.
- Commander re-audit confirmed strict opaque object keys, same-key/SHA-256/bytes promotion, injected `maxBytes`, one-hour failure/discard cleanup, 30-minute orphan threshold, 24-hour orphan cleanup, deadline boundary enforcement, zero-residue evidence, no Post, no runtime dependency, and no external action.

Previously executed for `M5-VP-03a` on 2026-07-30:

- `node --test tests/video-measurement-harness.test.mjs` — passed, 11/11 for `M5-VP-03a` on Windows.
- `npm.cmd test` — passed, 122/122 after the final `M5-VP-03a` contract adjustment.
- `npm.cmd run typecheck` — passed after the final contract adjustment.
- `npm.cmd run lint` — passed after the final contract adjustment.
- Expo Modules Autolinking `resolve` and `verify` for Apple — passed and found `video-measurement` and `vision-cutout`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export; it did not compile Swift or run AVFoundation.
- Commander re-audit after `8347f23` repeated the focused 11/11 test, full 122/122 test, typecheck, lint, Apple autolinking resolve/verify, 715-module iOS Metro export, committed scope review, and Git checks successfully.

Previously executed during commander takeover and governance audit on 2026-07-23:

- `node --test tests/video-gate.test.mjs` — passed, 9/9 at `3803c01`.
- `npm.cmd test` — passed, 111/111 at `3803c01`.
- `npm.cmd run typecheck` — passed at `3803c01`.
- `npm.cmd run lint` — passed at `3803c01`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export at `3803c01`; this did not compile or run native Video code.
- `git show --check 3803c01`, `git diff --check`, and `git diff --cached --check` — passed.
- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed.
- `npm.cmd test` — passed, 102/102 at `f26c698`.
- `node --test tests/vision-cutout-prototype.test.mjs` — passed, 14/14 at `7a33dab`.
- `node --test tests/eas-upload-boundary.test.mjs` — passed, 1/1 at `0500ce9`.
- `node --test tests/ios-measurement-build-config.test.mjs` — passed, 1/1 at `f26c698`.
- Expo public config — resolved `ios.bundleIdentifier` as `com.kodaisaito.zine` at `f26c698`.
- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed with a 715-module iOS Metro export at `f26c698`; this did not compile Swift or validate signing.
- Expo Modules Autolinking `resolve` and `verify` for Apple/iOS — passed and found `vision-cutout` at `7a33dab`.
- `git diff --check` and `git diff --cached --check` — passed.

Read-only `M4-DS-04p-02a` preflight on 2026-07-23:

- No application/config change exists between `a94239e` and the governance-only successor commit.
- Expo Modules Autolinking `resolve` and `verify` for Apple/iOS — passed and found `vision-cutout`.
- Expo prebuild config — found the local module but exposed missing explicit app identity as `com.placeholder.appid`.
- Expo Modules Core SDK 57 source — confirmed `AsyncFunction.runOnQueue` and `OnDestroy` availability.
- Swift/Xcode/CocoaPods/EAS CLI — unavailable in the current Windows environment; native compile was not run.
- The source now includes device/OS, sampled memory, cancellation-latency, cleanup-verification, synthetic orientation/P3-HDR, lifecycle, and repeated-run evidence. Real-fixture quality and native runtime behavior remain unverified.

Previously executed during the 09:15 initial handoff on 2026-07-23:

- `$env:EXPO_NO_TELEMETRY='1'; npm.cmd run build:ios` — passed, iOS Metro export with 715 modules.
- `quick_validate.py` for `project-handoff` with UTF-8 mode — passed.
- Handoff template — 19 required numbered headings found.

The Metro export does not compile Swift or prove native iOS behavior. The existing `MODULE_TYPELESS_PACKAGE_JSON` warning remains non-blocking and is not a reason to add `type: module` without a separate compatibility review. M4-DS-04 remains unpassed and M4-DS-05 remains not started.

## Last Updated

2026-10-10 JST

## Latest Handoff

[2026-09-08-0139-project-handoff.md](../handoffs/2026-09-08-0139-project-handoff.md)
