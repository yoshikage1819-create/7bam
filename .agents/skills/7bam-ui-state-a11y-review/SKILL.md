---
name: 7bam-ui-state-a11y-review
description: Use when reviewing a current 7bam UI state or Accessibility boundary read-only; inspect canonical project documents, verify existing IDs and resilient states, audit forbidden scope, and stop for human approval when information is missing, conflicting, or requires external action.
---

# 7bam UI state and Accessibility review

1. Read `C:\7bam\AGENTS.md`, `C:\7bam\docs\INDEX.md`, and only the current canonical documents required for the target work.
2. Do not read legacy, archive, reference, protected files, or unapproved design JSON. Do not use old Project material as input.
3. Identify the existing Screen, Decision, Requirement, and Test IDs. Reuse existing IDs only; never create or infer IDs.
4. Check the target UI state for loading, empty, ready, saving, success, error, retry, offline, permission denied, and read-only as applicable. For Page lock, check owner, lease, connection loss, recovery, expiry, expected revision, conflict, and fail-closed read-only behavior.
5. Check that Undo / Redo covers only the canonical recent-operation limit and that canonical Page revisions and recovery retention are not treated as an unconfirmed write path. Record unresolved count, retention, display, and copy decisions as unconfirmed.
6. Check Accessibility: VoiceOver label and hint, focus order, selected, disabled, and busy semantics, Dynamic Type, 44×44pt major targets, non-color state cues, gesture alternatives, and Reduced Motion.
7. Audit and report that Public, Video, Photo cutout Sticker, other-author Sticker reuse, real-time co-editing, independent Asset Library screen/route/Product scope, and new IDs are not enabled or introduced.
8. Keep Product decisions, visual tokens, copy, implementation feasibility, and aesthetic approval unresolved. Separate human aesthetic review items from mechanical checks.
9. Stop and request human approval when a source is missing or conflicting, when a new Product decision is needed, or when external access, write, install, payment, Secret, or service operation is required.
10. Report only these sections: Outcome, Target IDs, State / Accessibility checklist, Forbidden scope, Human review items, Unconfirmed items, Risks, and Approval needed.
