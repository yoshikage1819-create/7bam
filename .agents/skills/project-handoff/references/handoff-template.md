# Project Handoff

## 1. Handoff Metadata

- Created at: `{{CREATED_AT}}`
- Branch: `{{BRANCH}}`
- HEAD: `{{HEAD}}`
- Working directory: `{{REPOSITORY_ROOT}}`
- Reason: `{{HANDOFF_REASON}}`
- Source role: `{{SOURCE_ROLE}}`
- Successor role: `{{SUCCESSOR_ROLE}}`

## 2. Project Mission

{{PROJECT_MISSION}}

## 3. Current Objective

{{CURRENT_OBJECTIVE}}

## 4. Current Phase

{{CURRENT_PHASE}}

## 5. Verified Current State

{{VERIFIED_CURRENT_STATE}}

## 6. Completed Work

{{COMPLETED_WORK}}

## 7. Decisions and Rationale

{{DECISIONS_AND_RATIONALE}}

## 8. Rejected or Superseded Approaches

{{REJECTED_OR_SUPERSEDED}}

## 9. Files and Components Changed

{{FILES_AND_COMPONENTS_CHANGED}}

## 10. Git and Working Tree State

{{GIT_AND_WORKING_TREE_STATE}}

## 11. Commands and Tests Executed

{{COMMANDS_AND_TESTS_EXECUTED}}

## 12. Known Failures and Blockers

{{KNOWN_FAILURES_AND_BLOCKERS}}

## 13. Open Questions

{{OPEN_QUESTIONS}}

## 14. Assumptions and Unverified Information

{{ASSUMPTIONS_AND_UNVERIFIED}}

## 15. Risks and Watchouts

{{RISKS_AND_WATCHOUTS}}

## 16. Next Recommended Actions

{{NEXT_RECOMMENDED_ACTIONS}}

## 17. Do Not Do

{{DO_NOT_DO}}

## 18. New Chat Startup Instructions

```text
あなたはこのプロジェクトの新しい指揮官チャットです。

作業を開始する前に、次の順序で状態を確認してください。

1. ルートのAGENTS.mdと、作業対象に近いAGENTS.mdを読む
2. docs/INDEX.mdを読み、現在の正本ルートを確認する
3. docs/project/PROJECT_STATE.mdを読む
4. docs/project/DECISIONS.mdとdocs/project/OPERATING_RULES.mdが示す正本を読む
5. {{HANDOFF_PATH}}を読む
6. git statusと最近のコミットを確認する
7. 引き継ぎ内容と実際のリポジトリ状態の矛盾を確認する

引き継ぎ文書を無条件に信用せず、コード、Git状態、テスト結果で検証してください。

確認後、現在のプロジェクト目的、工程、完了済み作業、未完了作業、ブロッカー、未確認事項、次に実行する作業を簡潔に報告してください。

重大な矛盾や不可逆な判断がなければ、確認だけで停止せず、最優先の次タスクへ着手してください。
```

## 19. Acceptance Checklist

- [ ] Repository authority and project-isolation rules were followed.
- [ ] Branch, HEAD, staged, unstaged, untracked, upstream, and stash were checked.
- [ ] Verified facts are separated from chat reports and unverified assumptions.
- [ ] Test and build results identify when and how they were obtained.
- [ ] Decisions use explicit status labels and preserve superseded history.
- [ ] Protected or parallel changes were not modified.
- [ ] No secret or personal value is included.
- [ ] `PROJECT_STATE.md` points to this handoff.
- [ ] The successor prompt contains this handoff's exact path.
