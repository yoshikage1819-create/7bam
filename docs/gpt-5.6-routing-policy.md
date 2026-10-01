# GPT-5.6 implementation routing policy

- **Status:** Proposed operational policy
- **As of:** 2026-07-21
- **Scope:** 7bam local software implementation
- **Evidence:** [full report](gpt-5.6-benchmark-report.md), [benchmark data](../data/gpt-5.6-benchmarks.csv), [source index](../data/gpt-5.6-source-index.csv)

This is a routing proposal, not a product requirement. It does not supersede `AGENTS.md`, the canonical documents under `docs/`, or human approval boundaries. Model/effort may be changed automatically inside an already approved Codex/API allowance; purchasing credits, changing plan, enabling Priority processing, or accepting a visually subjective result remains a human decision.

## One-screen rule

1. **Luna first** for bounded, deterministic, high-volume work with a clear oracle.
2. **Terra first** for normal repository work, multi-file implementation, diagnosis, and review.
3. **Sol first** for architecture, conflicting requirements, security/authorization/data migrations, hard debugging, or high cost of a wrong change.
4. Start at `low` or `medium`. Use `high` only for a measured need. Use `xhigh`/`max` only after a lower setting fails or an internal evaluation proves a quality gain.
5. Never send the whole repository merely because the model accepts 1.05M tokens. Keep input below **80K normally** and below **272K always unless explicitly justified**; the whole request is charged at 2× input and 1.5× output above 272K.
6. One failed attempt triggers diagnosis. The same failure twice triggers one model-tier promotion. Three correction loops trigger stop/report.

## Default route

| Work class | First choice | Effort | Per-attempt input cap | Billable output cap¹ | Typical examples |
|---|---|---:|---:|---:|---|
| T0: exact retrieval | Luna | none / low | 12K | 1.5K | file search, symbol location, fixed-schema classification |
| T1: bounded routine | Luna | low | 25K | 4K | boilerplate, mechanical tests, formatting, short docs |
| T2: normal engineering | Terra | medium | 60K | 8K | repository investigation, small feature, ordinary bug fix |
| T3: broad engineering | Terra | high | 100K | 12K | 4–8 related files, refactor, uncertain failure chain |
| T4: high-risk / high-rework | Sol | high | 120K | 16K | architecture, auth/RLS, migration, security, hard debugging |
| T5: exceptional | Sol | xhigh | 160K | 24K | unresolved cross-service issue, adversarial review, final release gate |

¹ Budget combines hidden reasoning work reported in usage and visible answer output for cost-control purposes. In Codex products where an exact output cap is unavailable, enforce it through a narrow task, concise reporting, and the stop rules below. `max` is not a default row.

## Model roles

| Model | Use when | Do not use as default when |
|---|---|---|
| GPT-5.6 Luna | Outcome is well specified, the diff is small, validation is automatic, and failure is cheap to retry. Best for batch search/classification and mechanical generation. | Requirements are ambiguous; more than three coupled files; security, auth, RLS, migration, payments, secrets, or production state. |
| GPT-5.6 Terra | Ordinary implementation needs repository understanding, tools, tests, and judgment. This is the default 7bam implementation model. | A wrong decision can cause data/security loss, requirements conflict, or the same failure survived two sound attempts. |
| GPT-5.6 Sol | Highest rework/risk tasks, cross-cutting architecture, difficult debugging, security and authorization, final adversarial review. | Exact search, bulk classification, boilerplate, or any task whose oracle makes Luna/Terra equally reliable. |

## Reasoning levels

| Level | Use | Promotion trigger |
|---|---|---|
| `none` | Exact extraction, classification, deterministic transformation. No architectural judgment. | Any nontrivial ambiguity, inference, or failed validation. |
| `low` | Clear routine work with direct tests and ≤3 coupled files. | Failure needs causal diagnosis or requirements interact. |
| `medium` | Default for implementation and repository analysis. | Multiple plausible root causes, 4–8 coupled files, or incomplete tests. |
| `high` | Hard multi-step diagnosis, design trade-offs, security/data work. | Only promote if a representative evaluation or failed attempt shows remaining quality risk. |
| `xhigh` | Exceptional quality-first work with a clear oracle and high rework cost. | Promote to `max` only after measured incremental gain justifies latency/token growth. |
| `max` | Hardest, pre-approved, quality-first case. Never routine. | Stop or redesign context if `max` still fails; do not loop indefinitely. |
| `ultra` (Codex) | Decomposable work with independent parallel streams and a synthesis step. | Requires a pre-approved credit/token envelope; avoid when subtasks share mutable state or cannot be independently verified. |

API `reasoning.effort` supports `none / low / medium / high / xhigh / max`. Codex may additionally expose `ultra`; official launch notes that benchmark Ultra used four agents and totals all agent tokens, so it is a system mode rather than a free reasoning increment. Pro mode is separate from effort and should be evaluated like another configuration, not assumed better value.

## Objective promotion rules

Promote exactly one tier (`Luna → Terra → Sol`) when **any** applicable rule is true:

- The same validated error remains after two attempts with unchanged requirements.
- The change grows beyond 3 coupled files for Luna, or beyond 8 coupled files for Terra.
- The task touches DB schema/migration, authentication, RLS/authorization, payments, secrets, destructive operations, production state, or security boundaries. Route directly to Sol; do not wait for failure.
- Requirements contain an unresolved contradiction, or two canonical documents imply different behavior. Model promotion may analyze the conflict, but implementation stops until the canonical decision is available.
- Tests fail but the causal layer cannot be localized after one structured diagnostic pass.
- More than one external service or consistency boundary must be reconciled.
- Required evidence exceeds 80K input after deduplication, or the model repeatedly misses cross-file constraints. Promote once, then split/retrieve; do not jump to a >272K dump.
- The answer contains a claim that cannot be tied to a file, command output, test, or cited primary source.
- Expected human correction/retry cost exceeds the incremental model cost inside the approved budget.

Increase only the **effort**, not the model, when the model understands the domain but needs deeper exploration of the same bounded problem. Increase the **model tier** when domain judgment, long-range consistency, or failure impact—not just search depth—is the issue.

## Decision flow

```text
START
  │
  ├─ Security/auth/RLS/migration/payment/secret/destructive/production? ─ yes → Sol high
  │
  ├─ Requirements conflict or important TBD? ─ yes → Sol analysis → STOP for canonical decision
  │
  ├─ Exact, deterministic, ≤3 coupled files, strong automatic oracle? ─ yes → Luna low
  │
  ├─ Normal repository work, ≤8 coupled files? ─ yes → Terra medium
  │
  └─ Broad/high-rework/cross-service? → Sol high
       │
       ├─ Validation passes and scope clean → finish
       ├─ First failure → diagnose context/oracle/prompt; retry once
       ├─ Same failure twice → promote one tier or one effort level, not both
       └─ Three loops / unresolved Critical-High / specification conflict → stop and report
```

## Task defaults

| Task | First choice | Effort | Input / output cap | Promote when |
|---|---|---:|---:|---|
| Requirements整理 | Terra | medium | 40K / 5K | conflict, high-impact TBD, cross-domain → Sol high |
| Architecture | Sol | high | 100K / 12K | unresolved system trade-off → xhigh; product principle change → stop |
| Technical selection | Terra | high | 60K / 8K | new paid service, security/data boundary → Sol high + human cost approval |
| Repository investigation | Terra | medium | 60K / 6K | >8 coupled files or unresolved architecture → Sol high |
| Exact file search | Luna | none/low | 12K / 1.5K | semantic ambiguity or repeated misses → Terra low |
| Boilerplate code | Luna | low | 20K / 4K | behavior spans >3 files or tests are unclear → Terra medium |
| Small feature | Terra | medium | 40K / 7K | auth/data/security or >4 coupled files → Sol high |
| Multi-file feature | Terra | high | 90K / 12K | >8 coupled files, multiple services, high rework → Sol high |
| Bug investigation | Terra | medium | 60K / 8K | same failure twice or root layer unknown → Sol high |
| Hard debugging | Sol | high | 120K / 16K | one complete evidence-based pass fails → xhigh |
| Refactor | Terra | medium | 70K / 10K | public API/data behavior or >8 files → Sol high |
| Test creation | Terra | medium | 45K / 8K | security invariant/concurrency/property oracle → Sol high |
| Documentation | Luna | low | 25K / 4K | multi-source synthesis or policy interpretation → Terra medium |
| Code review | Terra | medium | 60K / 8K | security/data/destructive path or large diff → Sol high |
| Security review | Sol | high | 100K / 16K | exploitable ambiguity or adversarial analysis → xhigh; `max` only measured |
| DB migration | Sol | high | 100K / 14K | rollback/data-loss uncertainty → xhigh and stop before apply |
| RLS / authorization | Sol | high | 100K / 14K | cross-tenant or policy conflict → xhigh and human review before production |
| CI failure repair | Terra | medium | 50K / 8K | same failure twice or environment ambiguity → Sol high |
| Bulk classify/summarize | Luna | none/low | 25K chunks / 2K | nuanced policy or inconsistent categories → Terra medium |
| Final quality gate | Sol | high | 120K / 16K | Critical/High uncertainty → xhigh; do not waive failed evidence |

## Retry, downgrade, and stop

### Retry

- Retry once only after changing one of: missing evidence, incorrect scope, bad tool result, or test oracle.
- Do not retry an identical prompt against identical evidence.
- Record model, effort, input/output/reasoning usage, elapsed time, validation result, and why retry was needed.

### Downgrade

For a task class with at least 20 internal-evaluation runs, lower the default one tier when all are true:

- First-pass success is at least 90%.
- No Critical/High security or scope violation occurred.
- Median human correction is under 5 minutes.
- The higher tier improves success by less than 2 percentage points or does not reduce total expected cost.

### Stop

Stop and report instead of spending more tokens when:

- The same correction loop reached three passes.
- A canonical requirement is missing or contradictory.
- Critical/High findings remain, or required tests cannot run.
- Context would exceed 272K without an explicit, measured justification.
- Completion requires a new dependency/service, external write, secret, production change, deployment, plan/credit purchase, or other human approval.
- Final visual/accessibility acceptance requires subjective human judgment.

## Token and cost controls

- Start with `rg`, file lists, symbols, diffs, and test failures; retrieve only relevant excerpts.
- Put stable instructions and canonical constraints first, volatile task data last, so exact-prefix caching can hit.
- Enable/retain cache writes only when at least one subsequent exact-prefix reuse is expected. For a fully reusable prefix, two calls cost 1.35× one uncached input (1.25× write + 0.10× read) instead of 2×: a calculated 32.5% input-cost reduction before output cost.
- Keep one goal per task and one small outcome per change. Summarize prior findings; do not replay duplicated logs.
- Ask for concise outcomes, evidence, changed files, and validation. Do not request a narrated chain of thought.
- Use structured outputs for machine-consumed results and cap list lengths.
- Use Batch/Flex (50% token-price tier) only for latency-tolerant API jobs; Priority doubles short-context token price and requires human approval if it changes spend.
- Track `cached_tokens`, `cache_write_tokens`, reasoning usage, retries, and human correction. Optimize **cost per accepted task**, not price per request.

## Change control

Re-evaluate this policy when a model snapshot, Codex harness, price, caching rule, or canonical 7bam workflow changes. Use the 30-task internal evaluation in the full report; update routing only from reproducible results, not anecdotes.
