---
status: boundary-ready-installation-deferred
owner: Founder / Product Owner
last_verified: 2026-07-30
decision: DEC-029
---

# Obsidian Local-only Viewing Pilot

## Status and authority

This document defines a reversible local viewing pilot. It is not a Product, technical, security, or project-state source of truth.

Canonical authority remains:

1. `AGENTS.md` for Codex operating and safety rules.
2. `docs/INDEX.md` for canonical document routing.
3. The canonical documents linked from the Index.
4. `docs/project/PROJECT_STATE.md` for the current verified snapshot.
5. Git, Repository files, and validation results for implementation evidence.

Obsidian must not copy, replace, summarize into a second authority, or silently rewrite those sources.

## Goal

Reduce unnecessary Chat and CLI context by helping the Product Owner locate the smallest relevant read set before work starts.

Obsidian itself does not reduce model tokens. The pilot succeeds only if it reduces repeated document reads, raw-log transfer, and irrelevant context while preserving Repository verification.

## Pilot scope

- Use `C:\7bam` as one local vault so existing Markdown remains the stored data.
- Do not create a nested vault.
- Use `docs/INDEX.md` as the Home note and routing entry.
- Use only the Search, Backlinks, and Properties core plugins needed for navigation.
- Keep Restricted Mode enabled.
- Do not enable Community plugins, Sync, Publish, AI features, or external integrations.
- Do not add an Obsidian database, duplicated project state, duplicated Decision log, or generated summaries as new authorities.
- Do not store raw CLI logs, full Test output, full diffs, Secrets, credentials, or protected concurrent-work content in notes.

Obsidian stores notes as Markdown files in a local folder and automatically reflects external file changes. Its official guidance recommends avoiding nested vaults and notes that `.obsidian` contains vault configuration: [How Obsidian stores data](https://obsidian.md/help/Files%2Band%2Bfolders/How%2BObsidian%2Bstores%2Bdata).

## Required exclusions

Before the first vault launch, configure the following paths as excluded from Obsidian Search and routine navigation:

- `.git/`
- `.tmp/`
- `node_modules/`
- `.expo/`
- `dist/`
- `web-build/`
- `ios/`
- `android/`
- `reference/`
- `archive/`
- `artifacts/`
- `data/`
- `docs/gpt-5.6-benchmark-report.md`
- `docs/gpt-5.6-routing-policy.md`

Historical handoffs are not default implementation input. Open only the current handoff linked from `PROJECT_STATE.md` when a handoff task requires it.

Obsidian Search supports excluded-file settings and path, filename, content, tag, and property filters: [Search](https://obsidian.md/help/Plugins/Search).

## Repository boundary before first launch

The pilot must not create tracked workspace-state churn.

`OBSIDIAN-PILOT-01a` completed the pre-launch Repository boundary at commit `2ee5b356405837b0e6d3e1a317c9c1920916d6c9`:

- root `/.obsidian/` is present in `.gitignore`;
- `.easignore` retains the complete `.gitignore` prefix and exact protected-file section;
- `tests/eas-upload-boundary.test.mjs` passed 1/1 during CLI validation and commander re-audit;
- `git check-ignore -v --no-index .obsidian/workspace.json` resolves to the root exclusion;
- the commit contains only `.gitignore` and `.easignore`;
- `.obsidian` does not exist.

The Repository boundary is ready, but installing, launching, or opening an Obsidian vault remains deferred until explicit Product Owner approval.

## Human navigation workflow

For each Work package:

1. Start at `docs/INDEX.md`.
2. Open `PROJECT_STATE.md`.
3. Open only the canonical documents routed for the task.
4. Open only the changed code and tests relevant to the Work package.
5. Keep raw CLI output under ignored `.tmp/`; return only the DEC-029 compact result.
6. Let the commander perform a thin Repository audit without importing the complete terminal log.

Properties may be used only for small atomic navigation metadata such as `status`, `owner`, `last_verified`, and `decision`. Obsidian stores Properties as YAML and describes them as small human- and machine-readable information: [Properties](https://obsidian.md/help/Editing%2Band%2Bformatting/Properties).

## Security boundary

- Restricted Mode remains enabled for the entire pilot.
- Community plugins require a separate independent security audit and explicit Product Owner approval.
- Sync, Publish, remote vaults, and external integrations require separate approval for external write, Privacy, account, and possible cost.
- Local filesystem and OS access controls remain responsible for protecting the unencrypted local vault files.

Obsidian states that Restricted Mode prevents third-party code execution by default and that Community plugins can inherit file, network, and program-installation access: [Plugin security](https://obsidian.md/help/Extending%2BObsidian/Plugin%2Bsecurity). Obsidian also states that local data is private by default, requires no account, and has no telemetry: [Security](https://obsidian.md/security).

## Measurement

Compare at least three reasonably similar Work packages before and during the pilot.

Record only compact metrics:

- commander input and output tokens when available;
- CLI token usage when available;
- number of canonical files opened;
- raw-log bytes transferred into Chat;
- validation failures and correction passes;
- Critical / High findings found after CLI completion;
- elapsed human handling time.

Do not claim a token-saving percentage until comparable Repository measurements exist.

## Pass conditions

The pilot passes only when all are true:

- no second source of truth was created;
- no protected or legacy content became implementation input;
- no Community plugin, Sync, Publish, AI integration, account, external write, or cost was used;
- `.obsidian` state did not enter Git or EAS upload scope;
- raw logs and full Test output were not transferred into Chat;
- commander token use decreased on comparable work without increasing missed Critical / High findings or correction loops.

## Stop conditions

Stop and revert the pilot setup when any occurs:

- Obsidian changes canonical Markdown unexpectedly;
- excluded or protected content appears in routine search;
- `.obsidian` becomes staged, committed, or uploadable;
- a plugin or integration requests file, network, Secret, or external-service access;
- duplicate state diverges from `PROJECT_STATE.md`;
- measured token use does not improve or audit safety regresses.

## Not approved by this pilot

- Installing or downloading Obsidian.
- Launching Obsidian or opening `C:\7bam` as a vault without explicit Product Owner approval.
- Community plugins, Sync, Publish, AI plugins, external storage, or automation.
- Moving or restructuring canonical documents.
- Reading, editing, staging, committing, uploading, or indexing the five protected concurrent-work files.
