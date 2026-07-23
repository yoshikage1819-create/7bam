# Project Handoff

## 1. Handoff Metadata

- Created at: `2026-07-23 16:38:40 +09:00`
- Branch: `main`
- Checkpoint base HEAD: `60caf2cf6a3db498fd78ed63a0eb5eec8461fe71`
- Working directory: `C:\7bam`
- Reason: `M4 hold and switch to independent M5 Video preflight`
- Source role: `Commander Chat`
- Successor role: `Commander Chat / recovery context`

## 2. Project Mission

Build an iOS closed beta where small private groups turn ordinary daily photos into a collaboratively edited ZINE. Photo remains the beta core; Video and Public are gated. Participation is private, non-competitive, and consent-preserving.

## 3. Current Objective

Complete `M5-VP-01`, a read-only feasibility preflight for the independent maximum-five-second Video Gate. Determine the smallest safe local follow-up without enabling Video, uploading media, adding a dependency/service, using a Secret, or incurring cost.

## 4. Current Phase

PHASE 6 is active. M4-DS-04 Photo cutout feasibility is on HOLD and remains unpassed; M4-DS-05 is not started. Active work has moved to the independent M-005 preflight only.

## 5. Verified Current State

- Current M4 source/configuration baseline is `f26c698`; governance state through `60caf2c`.
- `app.json` resolves `ios.bundleIdentifier` as `com.kodaisaito.zine`.
- Paid Apple Developer enrollment and all Apple/EAS external setup remain deferred.
- M5 canonical scope requires device-side trimming/compression, processed-clip-only upload, quarantine and server inspection, promotion/cleanup, thumbnail, playback controls, Data Saver, and Reduced Motion behavior.
- M5 has no completed implementation evidence in this checkpoint. Several media parameters and external boundaries remain TBD.

## 6. Completed Work

- M0/M1 local Expo/React Native/TypeScript shell and resilient mock states.
- M4 Page-local Doodle and bundled Sticker baseline.
- Apple Vision cutout prototype, measurement harness, cleanup consistency fix, static autolinking/configuration audit, EAS upload boundary, and future internal-device configuration.
- Latest full local validation reported and independently rechecked at `f26c698`: 102/102 unit tests, typecheck, lint, iOS Metro export, and Expo public config.
- `DEC-025` established visible Codex CLI implementation; `DEC-026` fixed the bundle identifier and deferred Apple/EAS setup.

## 7. Decisions and Rationale

- `DEC-027` records the Product Owner's instruction to hold M4 without changing its Gate result and move active work to M5 read-only preflight.
- M-005 is an independent Gate and not a prerequisite for the photo beta.
- Video remains feature OFF because codec/container, limits, cleanup, worker, cost, Privacy, processor, and Secret boundaries are not all approved.

## 8. Rejected or Superseded Approaches

- Do not treat lack of a paid Apple Developer account as M4 failure.
- Do not start M4-DS-05 from static source readiness.
- Do not begin M5 implementation by guessing unresolved media or server parameters.
- Do not use the separate code Chat for new implementation; use visible Codex CLI after commander preflight.

## 9. Files and Components Changed

This checkpoint changes governance only:

- `docs/project/PROJECT_STATE.md`
- `docs/00-governance/decisions-and-changes.md`
- `docs/handoffs/2026-07-23-1638-project-handoff.md`

No application, package, schema, native, test, or protected concurrent-work file is changed.

## 10. Git and Working Tree State

Verified before checkpoint edits:

- Branch: `main`
- HEAD: `60caf2cf6a3db498fd78ed63a0eb5eec8461fe71`
- Upstream/remotes: none
- Stash: empty
- Worktrees: one, `C:/7bam`
- Tracked staged/unstaged changes: none
- Untracked: exactly the five protected concurrent-work files under `artifacts/`, `data/`, and `docs/gpt-5.6-*`

Checkpoint governance files are expected to be the only new tracked diff until their independent local commit.

## 11. Commands and Tests Executed

At checkpoint base:

- `git status --short --branch`, `git status`, `git log --oneline --decorate -12`, `git remote -v`, `git stash list`, and `git worktree list` were checked.
- Current handoff template was verified to contain 19 numbered headings.
- M5 canonical requirements were read from delivery, media lifecycle, flows/states, data model, security/privacy, and acceptance traceability documents.
- Previously verified at `f26c698`: `npm.cmd test` 102/102, typecheck passed, lint passed, Expo iOS Metro export passed with 715 modules, and iOS public config resolved `com.kodaisaito.zine`.
- No native Swift compile, CocoaPods/Xcode build, EAS upload, Apple account operation, or device runtime test has been executed.

## 12. Known Failures and Blockers

- M4 native/device/visual Gate is blocked by Windows-only development, no paid Apple Developer account, no approved cost, and no eligible device evidence.
- M5 codec/container allowlist, resolution/bytes, cleanup timing, worker/provider, cost, Privacy/processor, Secret, and some retry/failure behaviors remain unresolved.
- Server inspection and quarantine behavior cannot be proven by local client-only work.

## 13. Open Questions

- What exact processed Video output contract is approved?
- Which local iOS APIs and Expo boundary can produce it without a new dependency?
- Which worker/service inspects actual duration, signature, bytes, codec, and malformed media?
- What cleanup deadlines and offline/retry rules are approved?
- What is the smallest contract/state test that can be implemented without deciding those questions?

## 14. Assumptions and Unverified Information

- No claim is made that current code supports Video.
- No claim is made that a Windows static audit proves iOS trimming, compression, thumbnail generation, playback, signing, or runtime behavior.
- Current official platform/API behavior must be checked against primary documentation during preflight if it affects the recommendation.

## 15. Risks and Watchouts

- A local happy-path mock could accidentally hard-code an unapproved codec, size, or worker contract.
- Sending an original long Video to a server, log, crash reporter, or external tool violates `MED-007` and `PRV-006`.
- A processed five-second clip is not safe until server-side actual-content inspection and cleanup are approved and implemented.
- Protected untracked files must remain unread, unmodified, unstaged, and uncommitted.

## 16. Next Recommended Actions

1. Finish `M5-VP-01` read-only readiness classification against current Repository code and official primary platform documentation.
2. Report locally ready, source-decision required, externally blocked, and unverified items.
3. Select one smallest local task only if it preserves Video OFF and makes no unresolved Product or service choice.
4. If implementation is selected, run Codex CLI visibly in a local terminal and re-audit the result.

## 17. Do Not Do

- Do not resume M4 external/native work without later explicit Apple/cost approval.
- Do not mark M4-DS-04 passed or failed; do not start M4-DS-05.
- Do not enable Video, upload media, add dependencies/services, use credentials/Secrets, or incur cost.
- Do not use old Mewri/old 7bam materials or `mewri-ship-beta`.
- Do not read or touch the five protected concurrent-work files.
- Do not push, merge, or amend.

## 18. New Chat Startup Instructions

```text
あなたはこのプロジェクトの新しい指揮官チャットです。

作業を開始する前に、次の順序で状態を確認してください。

1. ルートのAGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. docs/INDEX.mdを読み、現在の正本ルートを確認する
3. docs/project/PROJECT_STATE.mdを読む
4. docs/project/DECISIONS.mdとdocs/project/OPERATING_RULES.mdが示す正本を読む
5. docs/handoffs/2026-07-23-1638-project-handoff.mdを読む
6. git statusと最近のコミットを確認する
7. 引き継ぎ内容と実際のリポジトリ状態の矛盾を確認する

引き継ぎ文書を無条件に信用せず、コード、Git状態、テスト結果で検証してください。

確認後、現在のプロジェクト目的、工程、完了済み作業、未完了作業、ブロッカー、未確認事項、次に実行する作業を簡潔に報告してください。

重大な矛盾や不可逆な判断がなければ、確認だけで停止せず、最優先の次タスクへ着手してください。
```

## 19. Acceptance Checklist

- [x] Repository authority and project-isolation rules were followed.
- [x] Branch, HEAD, staged, unstaged, untracked, upstream, and stash were checked.
- [x] Verified facts are separated from chat reports and unverified assumptions.
- [x] Test and build results identify when and how they were obtained.
- [x] Decisions use explicit status labels and preserve superseded history.
- [x] Protected or parallel changes were not modified.
- [x] No secret or personal value is included.
- [x] `PROJECT_STATE.md` points to this handoff.
- [x] The successor prompt contains this handoff's exact path.
