---
name: project-handoff
description: Verify and transfer a long-running repository project to a new chat by recording current progress, decisions, unfinished work, validation, risks, and next actions from files and Git rather than chat alone. Use when the user asks for an 引き継ぎ, new-chat migration, context整理, commander-chat change, phase checkpoint, or says the chat is getting long; also use at major delivery boundaries or before a context reset. Do not use for ordinary short status reports, isolated code changes, or a simple git-status check.
---

# Project Handoff

Create a verified checkpoint for a successor chat. Treat the repository as the source of truth and the conversation as supporting context only.

## Select the mode

- Use **write mode** by default: inspect the repository, create a timestamped handoff, update current project state, and append a durable decision only when the user actually approved one.
- Use **preview mode** when the user says read-only, preview, or do not change files: inspect and present the proposed handoff in chat without writing files or performing Git mutations.
- Never claim that a successor chat exists or inherited context unless the user created it and supplied the handoff.

## Resolve repository-specific authority

1. Read the root and applicable nested `AGENTS.md` files.
2. Read `docs/INDEX.md` and follow its current canonical routes.
3. Read `docs/project/PROJECT_STATE.md` when present.
4. Read `docs/project/DECISIONS.md` and `docs/project/OPERATING_RULES.md` as routing files when present; follow the canonical targets they name instead of duplicating their content.
5. Read the newest tracked `docs/handoffs/*-project-handoff.md` when present.
6. Do not read archive, reference, legacy handoff, or old-project material unless the current user explicitly requests a legacy audit.

For this repository, keep current 7bam isolated from old Mewri / old 7bam. Never invoke or borrow from `mewri-ship-beta`.

## Decide whether a checkpoint is warranted

Create or propose a checkpoint when any of these applies:

- The user explicitly requests a handoff or new commander chat.
- Several phases or completed work packages have accumulated.
- Prior decisions or facts must repeatedly be re-established.
- A major phase, architecture change, branch split, interruption, or context reset is near.
- The user asks whether the chat should be split.

If the need is inferred rather than requested, explain that accumulated context warrants a checkpoint. Do not create a new chat automatically.

## Verify the current state

Inspect at least:

- current branch, `HEAD`, upstream, status, staged, unstaged, untracked, stash, and recent commits;
- changed major files and possible parallel-agent or worktree ownership;
- README, plans, requirements, architecture, acceptance criteria, and active risks routed by `docs/INDEX.md`;
- completed, in-progress, blocked, rejected, superseded, proposed, and unverified work;
- available scripts and the latest known lint, typecheck, tests, and build evidence;
- TODO, FIXME, failing tests, blockers, open questions, assumptions, and approval gates.

Prefer inspected code, Git, and fresh command results over chat claims. State contradictions explicitly. Mark unavailable facts as `未確認`; never infer them.

Do not rerun costly, external, destructive, credentialed, or production checks merely to create a handoff. Run safe local validation when proportionate. Distinguish:

- checks executed during this handoff;
- results verified from committed repository evidence;
- results reported in chat but not independently reproduced;
- checks not run.

## Protect information and user work

- Never copy API keys, tokens, passwords, private keys, `.env` values, personal data, or credentials into a handoff.
- Mention only the required setting name or storage location when necessary.
- Preserve all user, parallel-chat, agent, and worktree changes. Never discard, stage, commit, push, merge, or amend as part of handoff creation.
- Do not modify implementation files merely to create a checkpoint.
- Do not treat untracked files as disposable.

## Create a write-mode handoff

1. Read [references/handoff-template.md](references/handoff-template.md) completely.
2. Run `scripts/create-handoff.ps1` to create the timestamped file. Use `-Preview` first when the target path needs confirmation.
3. Fill every required section with concise verified information. Remove template placeholders.
4. Update `docs/project/PROJECT_STATE.md` to current state; do not preserve stale progress there.
5. Append to the canonical decision log only for a durable user-approved decision not already recorded. Preserve superseded and rejected history.
6. Put the exact new handoff path in `PROJECT_STATE.md` and the successor startup prompt.
7. Inspect the final Git diff and verify that unrelated or protected files were untouched.

Use this naming format:

`docs/handoffs/YYYY-MM-DD-HHMM-project-handoff.md`

If the target exists, stop instead of overwriting it.

## Write the successor startup prompt

Include a directly pasteable prompt that tells the new commander chat to:

1. read root and applicable nested `AGENTS.md`;
2. read `docs/INDEX.md` and the project routing files;
3. read the exact latest handoff path;
4. verify Git status and recent commits;
5. compare the checkpoint with actual code and test evidence;
6. report mission, phase, completed work, unfinished work, blockers, unverified facts, and next task;
7. continue with the highest-priority safe task unless a material contradiction or approval gate blocks it.

## Validate the result

- Confirm all 19 template headings remain.
- Confirm the new handoff and `PROJECT_STATE.md` agree on branch, `HEAD`, current objective, blockers, next action, and latest handoff path.
- Confirm decision status labels distinguish accepted, provisional, proposed, rejected, and superseded items.
- Confirm unrun tests are not reported as passed.
- Scan generated content for likely secrets without printing their values.
- Run `quick_validate.py` when modifying this skill itself.
- Confirm `git diff --check` and report the full working-tree state.

## Report completion

Use this compact form:

```markdown
## Handoff created

- Handoff file:
- Project state updated:
- Decisions updated:
- Git state:
- Verification performed:
- Remaining uncertainty:

## Paste into the new chat

(successor startup prompt)
```
