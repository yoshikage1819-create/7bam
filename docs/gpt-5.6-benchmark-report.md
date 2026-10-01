# GPT-5.6 benchmark, cost, and implementation-routing report

- **Research date:** 2026-07-21 (Asia/Tokyo)
- **Scope:** GPT-5.6 Sol / Terra / Luna, Codex reasoning levels, useful older OpenAI models, and only conditionally comparable third-party systems
- **Purpose:** Minimize accepted-task cost and rework without lowering software quality
- **Companion files:** [routing policy](gpt-5.6-routing-policy.md), [normalized benchmark data](../data/gpt-5.6-benchmarks.csv), [source index](../data/gpt-5.6-source-index.csv)

This report does not change application source code or the canonical 7bam product requirements. It is an implementation-operations proposal. No legacy Mewri/old-7bam material was used.

## Reading rules

- **Fact** means directly supported by a cited public source.
- **Calculation** means arithmetic from cited public numbers; formula and assumptions are shown.
- **Proposal** means a routing or evaluation policy to validate on this repository.
- `非公開` means the source explicitly omitted the field or did not expose it in the fetched material.
- `確認不能` means the information may exist elsewhere, but could not be verified from an accessible primary or reproducible source by the research date.
- Scores with different versions, efforts, tools, harnesses, timeouts, token caps, trial counts, or scoring rules are not ranked against one another. The machine-readable CSV records one `model × benchmark × condition` per row and labels comparison status.

## Executive summary

1. **Proposal — Terra medium should be the default implementation route.** Official pricing is exactly half Sol for input, cached input, cache writes, and output; independent Intelligence Index v4.1 results place Terra medium at 46 versus Sol medium at 54, while Terra is materially faster in the observed API snapshot. Sol should therefore be reserved for cases where its judgment prevents more rework than its price/latency premium.
2. **Proposal — Luna is the volume route, not the universal first pass.** Luna costs one fifth of Sol and 40% of Terra, and its observed output speed is highest. It is the right first choice for deterministic search, classification, boilerplate, and small changes with strong tests. It should not be used first for auth, RLS, migration, security, destructive actions, or conflicting requirements.
3. **Fact/Calculation — higher effort has sharply diminishing economic returns on the independent composite.** Sol xhigh→max gained 1 index point while total output grew 35M→70M and total evaluation cost $1,542.52→$2,824.18. Terra xhigh→max gained 3 points while output grew 36M→96M and TTFT 13.94s→157.42s. Luna xhigh→max gained 2 points while output grew 67M→130M. Max is therefore an exception, not a default.
4. **Fact — the 1.05M context window is a capability ceiling, not an economical target.** A request over 272K input tokens is charged at 2× input and 1.5× output for the entire request. Retrieval, deduplication, and task splitting should occur before crossing that threshold.
5. **Proposal — optimize expected cost per accepted task, not price per request.** Record first-pass success, test pass, human correction minutes, retries, unnecessary diff, security findings, token/credit use, and elapsed time. Promote Luna→Terra→Sol after objective failure/risk triggers; stop after three correction loops or when canonical requirements are missing.

Primary launch evidence: [OpenAI GPT-5.6 release](https://openai.com/index/gpt-5-6/) (published 2026-07-09; verified 2026-07-21). Independent effort evidence: [Artificial Analysis Intelligence Index v4.1 methodology](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v4-1) (published 2026-06-15; verified 2026-07-21) and model pages indexed in the source CSV (publication date not displayed; verified 2026-07-21).

## 1. Model specifications and availability

### 1.1 Current API specifications

All prices below are USD per 1M text tokens for Standard processing and ≤272K input. Cache-write price is 1.25× normal input. A request with >272K input uses the long-context price for the whole request.

| Formal name | Model ID | Alias | Input | Cached input | Cache write | Output | Context | Max output | Knowledge cutoff | API efforts |
|---|---|---|---:|---:|---:|---:|---:|---:|---|---|
| GPT-5.6 Sol | `gpt-5.6-sol` | `gpt-5.6` | $5.00 | $0.50 | $6.25 | $30.00 | 1,050,000 | 128,000 | 2026-02-16 | none, low, medium, high, xhigh, max |
| GPT-5.6 Terra | `gpt-5.6-terra` | none published | $2.50 | $0.25 | $3.125 | $15.00 | 1,050,000 | 128,000 | 2026-02-16 | none, low, medium, high, xhigh, max |
| GPT-5.6 Luna | `gpt-5.6-luna` | none published | $1.00 | $0.10 | $1.25 | $6.00 | 1,050,000 | 128,000 | 2026-02-16 | none, low, medium, high, xhigh, max |

Sources: [Sol](https://developers.openai.com/api/docs/models/gpt-5.6-sol), [Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra), [Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna), and [model catalog](https://developers.openai.com/api/docs/models) (mutable official documentation; publication/update date not displayed; verified 2026-07-21).

The context number is the combined request capacity; it does not guarantee 1.05M usable input plus 128K output simultaneously. The model pages publish a 128K maximum output and a 1.05M context separately. Operational code should leave headroom.

### 1.2 Processing-tier prices

| Model | Standard input/output | Long input/output (>272K) | Batch or Flex input/output | Batch/Flex long | Priority input/output |
|---|---:|---:|---:|---:|---:|
| Sol | $5 / $30 | $10 / $45 | $2.50 / $15 | $5 / $22.50 | $10 / $60 |
| Terra | $2.50 / $15 | $5 / $22.50 | $1.25 / $7.50 | $2.50 / $11.25 | $5 / $30 |
| Luna | $1 / $6 | $2 / $9 | $0.50 / $3 | $1 / $4.50 | $2 / $12 |

Cached-input and cache-write prices change by the same processing/long-context ratios. Regional processing for eligible models released on/after 2026-03-05 has a 10% uplift. Source: [OpenAI API pricing](https://developers.openai.com/api/docs/pricing) (mutable official price sheet; publication date not displayed; verified 2026-07-21).

Tool charges are separate from model tokens where applicable:

- Web search: $10 / 1,000 calls, plus retrieved-content tokens at model rates.
- File search: $2.50 / 1,000 calls and $0.10/GB/day storage after the first free GB.
- Hosted shell/code-interpreter containers per 20-minute session: 1GB $0.03, 4GB $0.12, 16GB $0.48, 64GB $1.92; eligible minute billing has a five-minute minimum.
- Built-in tool input/output tokens are charged at the selected model’s token rates.

These are API prices, not ChatGPT/Codex subscription or credit conversion rates. Taxes, foreign-exchange effects, human labor, and retry cost are outside the table.

### 1.3 Modalities, endpoints, and tools

| Capability | Sol | Terra | Luna | Notes |
|---|---|---|---|---|
| Text input/output | yes | yes | yes | Streaming, function calling, and structured outputs supported |
| Image input | yes | yes | yes | Text output only; `original`/`auto` can use more input tokens |
| Audio/video | no | no | no | Not native input/output modalities on the model pages |
| Responses API | yes | yes | yes | Preferred for current agent features |
| Chat Completions / Batch | yes | yes | yes | Fine-tuning is not supported |
| Web / file search | yes | yes | yes | Tool call and/or content-token fees apply |
| Image generation | yes | yes | yes | Through Responses tool integration |
| Code interpreter / hosted shell / apply patch | yes | yes | yes | Environment charges may apply |
| Skills / MCP / tool search | yes | yes | yes | Agent system and tool definitions affect quality and tokens |
| Computer use | yes | yes | yes | Benchmark score is agent-system-specific |
| Programmatic Tool Calling | yes | yes | yes | GPT-5.6 feature; benchmark before adoption |
| Multi-agent | beta | beta | beta | System feature; total tokens across agents matter |

Source: official model pages and [GPT-5.6 model guidance](https://developers.openai.com/api/docs/guides/latest-model) (mutable; verified 2026-07-21).

### 1.4 API rate limits

Published default tier limits are below. Account-level limits can differ.

| Model group | Tier | RPM | TPM | Batch queue |
|---|---:|---:|---:|---:|
| Sol / Terra | 1 | 500 | 500,000 | 1,500,000 |
| Sol / Terra | 2 | 5,000 | 1,000,000 | 3,000,000 |
| Sol / Terra | 3 | 5,000 | 2,000,000 | 100,000,000 |
| Sol / Terra | 4 | 10,000 | 4,000,000 | 200,000,000 |
| Sol / Terra | 5 | 15,000 | 40,000,000 | 15,000,000,000 |
| Luna | 1 | 500 | 500,000 | 5,000,000 |
| Luna | 2 | 5,000 | 2,000,000 | 20,000,000 |
| Luna | 3 | 5,000 | 4,000,000 | 40,000,000 |
| Luna | 4 | 10,000 | 10,000,000 | 1,000,000,000 |
| Luna | 5 | 30,000 | 180,000,000 | 15,000,000,000 |

Free API tier is listed as unsupported for all three. Source: official Sol/Terra/Luna model pages (publication date not displayed; verified 2026-07-21).

### 1.5 ChatGPT, Work, Codex, and API availability

| Surface / plan | Sol | Terra | Luna | Reasoning or usage notes |
|---|---|---|---|---|
| Standard Chat — Plus | Medium, High | no | no | Extra High and Pro not included |
| Standard Chat — Pro / Business / Enterprise | Medium, High, Extra High, Pro | no | no | Managed admins can restrict access |
| Standard Chat — Free / Go | no | no | no | GPT-5.5 Instant remains default; Go Thinking is not GPT-5.6 Sol |
| Work — Plus / Pro / Business / Enterprise | yes | yes | yes | Rollout and plan credits apply |
| Codex — Free / Go | no | yes | no | Terra only in published matrix |
| Codex — Plus / Pro / Business / Enterprise | yes | yes | yes | Effort/mode visibility can vary by plan/client |
| OpenAI API | yes | yes | yes | Account tier and regional restrictions apply |

Minimum published Codex versions are desktop app 26.707.30751 and CLI 0.144.0. Universal GPT-5.6 message caps are not published; limits can be dynamic and managed-workspace-specific. After a ChatGPT reasoning limit, the product may fall back to GPT-5.4 Thinking mini. Source: [GPT-5.6 in ChatGPT](https://help.openai.com/en/articles/20001354-gpt-56-in-chatgpt/) (updated 2026-07-16; verified 2026-07-21) and [Work and Codex](https://help.openai.com/en/articles/20001275/) (updated 2026-07-20; verified 2026-07-21).

Regional availability follows supported ChatGPT/API countries. GPT-5.6 was not supported for UAE inference-residency workloads at verification time, although eligible users in the UAE could use it without that residency configuration.

### 1.6 Reasoning level versus mode

| Setting | Public meaning | Policy interpretation |
|---|---|---|
| none | No extended reasoning | Exact extraction/classification only |
| low | Low reasoning budget | Deterministic routine work |
| medium | API default if omitted | Normal repository implementation |
| high | More exploration | Hard multi-step work with measurable need |
| xhigh | Higher test-time reasoning | Exceptional quality-first task |
| max | Highest published API effort | Only after internal evidence; high latency/token risk |
| Pro mode | Separate `reasoning.mode: "pro"`; any GPT-5.6 model and effort | Treat as a separately evaluated configuration, not a model slug |
| Ultra in Codex | Multi-agent system mode in launch benchmarks | Use only for independently decomposable work and a pre-approved budget |

OpenAI says Pro performs additional model work, aggregates its tokens in reported usage, and bills them at the selected model’s standard token prices. Reasoning mode and effort are independent. The launch footnote says benchmark Ultra used four agents; latency came from the root agent while token/cost totals included all agents. Sources: [model guidance](https://developers.openai.com/api/docs/guides/latest-model) (verified 2026-07-21) and [launch](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21).

### 1.7 Prompt caching conditions

**Facts:**

- Implicit caching is automatic for prompts of at least 1,024 tokens and requires an exact reusable prefix.
- GPT-5.6 cache writes cost 1.25× uncached input; reads cost 10% of uncached input.
- Stable instructions should precede volatile content. `prompt_cache_key` can improve routing; around 15 requests/minute/key may begin causing misses, so high-volume traffic should partition keys.
- Explicit mode supports marked breakpoints. Current minimum TTL is 30 minutes; up to four new writes/request and 50 read breakpoints are published limits.
- Usage exposes `cache_write_tokens` and `cached_tokens`; savings should be measured, not assumed.

Source: [Prompt caching guide](https://developers.openai.com/api/docs/guides/prompt-caching) (mutable official documentation; publication/update date not displayed; verified 2026-07-21).

## 2. Useful older OpenAI baselines

| Model | ID | Input / cache / output | Context / max output | Cutoff | Efforts | Use in this study |
|---|---|---:|---:|---|---|---|
| GPT-5.5 | `gpt-5.5` | $5 / $0.50 / $30 | 1.05M / 128K | 2025-12-01 | none, low, medium, high, xhigh | Closest same-price Sol generation baseline; included in the launch’s same-table results |
| GPT-5.4 | `gpt-5.4` | $2.50 / $0.25 / $15 | 1.05M / 128K | 2025-08-31 | none, low, medium, high, xhigh | Same list price as Terra; useful regression baseline, not automatically equal quality |
| GPT-5.4 mini | `gpt-5.4-mini` | $0.75 / $0.075 / $4.50 | 400K / 128K | 2025-08-31 | none, low, medium, high, xhigh | Lower-priced legacy high-volume alternative for API-only simple work |
| GPT-5 | `gpt-5` | $1.25 / $0.125 / $10 | 400K / 128K | 2024-09-30 | minimal, low, medium, high | Historical baseline; official page recommends current GPT-5.6 |

Sources: [GPT-5.5](https://developers.openai.com/api/docs/models/gpt-5.5), [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4), [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini), and [GPT-5](https://developers.openai.com/api/docs/models/gpt-5) (mutable official pages; publication dates not displayed; verified 2026-07-21).

GPT-5.5 and GPT-5.4 also use the >272K long-context multiplier. Legacy prices alone are not a routing reason: snapshot stability, harness compatibility, regression risk, and accepted-task cost must be measured. GPT-5.4 mini can remain cheaper than Luna for a narrowly specified API workload, but this report’s Codex implementation policy intentionally routes only among the requested 5.6 family.

## 3. Benchmark evidence

### 3.1 Evidence tiers

1. **Highest usable authority:** OpenAI model documentation, price sheet, launch tables, and System Card. These establish the claimed configuration and vendor result, but many launch benchmarks omit effort, token use, latency, sample size, and confidence interval.
2. **Best cross-provider quantitative view:** Benchmark operators using one published version and a documented harness, especially Artificial Analysis v4.1 and Terminal-Bench 2.1. Agent comparisons still measure the whole model/API/agent/tool system.
3. **Useful but fragile:** Live leaderboards and model pages. Values may update after verification; this report records a 2026-07-21 snapshot.
4. **Not used as numeric evidence:** social posts, unsourced screenshots, anecdotes, and benchmark numbers without a confirmable URL/condition.

The full row-level data, including blank fields and comparison labels, is in [gpt-5.6-benchmarks.csv](../data/gpt-5.6-benchmarks.csv).

### 3.2 Independent effort-level profile

Artificial Analysis Intelligence Index v4.1 combines GDPval-AA v2, τ³-Banking, Terminal-Bench 2.1, SciCode, Humanity’s Last Exam, GPQA Diamond, CritPt, AA-Omniscience, and AA-LCR with operator-defined weights. Its 2026-06-15 methodology introduced per-task cost/time/token reporting. The table below records live model-page snapshots verified 2026-07-21; model-page publication dates were not displayed.

| Model | Effort | Index | Total output in index | Total index-run cost | Output speed | TTFT |
|---|---:|---:|---:|---:|---:|---:|
| Sol | none | 41 | 2.6M | $241.51 | 56.5 tok/s | 0.94s |
| Sol | low | 49 | 6.6M | $353.49 | 55.9 tok/s | 2.95s |
| Sol | medium | 54 | 12M | $593.04 | 57.1 tok/s | 8.89s |
| Sol | high | 56 | 21M | 非公開 | 56.0 tok/s | 12.01s |
| Sol | xhigh | 58 | 35M | $1,542.52 | 59.6 tok/s | 52.18s |
| Sol | max | 59 | 70M | $2,824.18 | 63.4 tok/s | 116.32s |
| Terra | none | 34 | 2.6M | $172.35 | 126.1 tok/s | 0.68s |
| Terra | low | 40 | 5.9M | $199.96 | 124.6 tok/s | 1.22s |
| Terra | medium | 46 | 10M | $285.91 | 130.8 tok/s | 1.34s |
| Terra | high | 49 | 24M | $495.77 | 118.6 tok/s | 1.84s |
| Terra | xhigh | 52 | 36M | $909.61 | 確認不能 | 13.94s |
| Terra | max | 55 | 96M | $2,060.40 | 141.1 tok/s | 157.42s |
| Luna | none | 27 | 2.4M | 確認不能 | 確認不能 | 0.64s |
| Luna | low | 33 | 7.0M | $68.80 | 173.7 tok/s | 1.33s |
| Luna | medium | 38 | 12M | 確認不能 | 185.9 tok/s | 1.64s |
| Luna | high | 46 | 37M | $275.02 | 178.9 tok/s | 7.55s |
| Luna | xhigh | 49 | 67M | $479.37 | 207.5 tok/s | 31.49s |
| Luna | max | 51 | 130M | $870.30 | 197.3 tok/s | 82.77s |

Sources: [methodology](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v4-1) (2026-06-15), [Sol max](https://artificialanalysis.ai/models/gpt-5-6-sol), [Sol xhigh](https://artificialanalysis.ai/models/gpt-5-6-sol-xhigh), [Sol medium](https://artificialanalysis.ai/models/gpt-5-6-sol-medium), [Sol low](https://artificialanalysis.ai/models/gpt-5-6-sol-low), [Terra max](https://artificialanalysis.ai/models/gpt-5-6-terra), [Terra xhigh](https://artificialanalysis.ai/models/gpt-5-6-terra-xhigh), [Terra medium](https://artificialanalysis.ai/models/gpt-5-6-terra-medium), [Luna max](https://artificialanalysis.ai/models/gpt-5-6-luna), [Luna xhigh](https://artificialanalysis.ai/models/gpt-5-6-luna-xhigh), and effort pages in the source index. All model pages verified 2026-07-21; page publication dates were not displayed.

Important limitations:

- `Total output` and `total index-run cost` are totals for the operator’s whole suite, not tokens or cost per successful task.
- Output speed is decode speed after output starts. TTFT includes pre-answer reasoning for reasoning models; neither is end-to-end p50/p95.
- Live values changed across some fetched snapshots (notably Terra xhigh and Luna xhigh/max). The CSV records which snapshot was used.
- The independent pages do not expose the requested input-token total, reasoning/answer split, full task-level samples, or confidence intervals in fetched text.
- `none` pages are placed in a non-reasoning peer class by the operator; compare their raw score under the same v4.1 index, not the page’s peer-rank narrative.

**Calculations from the table:**

- Sol xhigh→max: +1 point; output ×2.00; run cost ×1.83; TTFT ×2.23.
- Terra xhigh→max: +3 points; output ×2.67; run cost ×2.27; TTFT ×11.29.
- Luna xhigh→max: +2 points; output ×1.94; run cost ×1.82; TTFT ×2.63.
- These ratios justify an internal test of `max`; they do not prove that max is wasteful on every difficult coding task.

### 3.3 Coding, Coding Agent, terminal, and long-horizon work

Scores below are from one OpenAI launch table unless noted. Effort, full token budgets, elapsed time, and confidence intervals were not disclosed, so no success-per-token or success-per-dollar is computed.

| Benchmark / version | Sol | Terra | Luna | GPT-5.5 | Selected external system | Comparison status |
|---|---:|---:|---:|---:|---:|---|
| AA Coding Agent Index v1.1 | 80.0 | 77.4 | 74.6 | 76.4 | Claude Fable 5 77.2; Opus 4.8 72.5; Gemini 3.1 Pro 42.7 | Agent-system comparison; provider harness differs |
| SWE-Bench Pro | 64.6 | 63.4 | 62.7 | 59.4 | Fable 5 80.0; Opus 4.8 69.2; Gemini 3.1 Pro 54.2 | **Direct comparison unsafe**; subset/harness and task quality caveats |
| DeepSWE v1.1 | 72.7 | 69.6 | 67.2 | 67.0 | see live operator leaderboard | Comparable only with exact v1.1/113-task harness |
| Terminal-Bench 2.1 | 88.8 | 87.4 | 84.7 | 85.6 | Fable 5 83.1; Opus 4.8 78.9; Gemini 3.1 Pro 70.7 | Agent-system comparison; 89 tasks |
| Terminal-Bench 2.1, Sol Ultra | 91.9 | — | — | — | — | Four-agent mode; total tokens include all agents |
| Research Debug, OpenAI internal | 68.3 | 67.8 | 50.8 | 50.0 | — | Family trend only; not independently reproducible |
| AutomationBench | 18.1 | 15.2 | 14.9 | 12.9 | — | Exact harness/sample not disclosed; low absolute success |

Sources: [OpenAI launch](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21), [DeepSWE v1.1](https://deepswe.datacurve.ai/) (updated 2026-07-17; verified 2026-07-21), and [Terminal-Bench 2.1 release](https://www.tbench.ai/news/terminal-bench-2-1) (2026-05-06; verified 2026-07-21).

SWE-Bench Pro needs unusually strong caution. Scale describes 1,865 tasks across 41 professional repositories, with an average reference patch of 107.4 lines across 4.1 files. However, OpenAI published a human-supervised audit on 2026-07-08 estimating that about **30% of SWE-Bench Pro tasks are broken**. Therefore, this report records the launch scores but does not use them as the primary routing basis. Sources: [Scale methodology/leaderboard](https://labs.scale.com/leaderboard/swe_bench_pro_public) (verified 2026-07-21), [Scale release](https://scale.com/blog/swe-bench-pro) (2025-09-19), and [OpenAI audit](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) (2026-07-08).

Terminal-Bench 2.1 repaired 28 of 89 tasks from 2.0 and added continuous validation. Version 2.0 and 2.1 scores must not be mixed. DeepSWE v1.1 reports 113 tasks and is specifically designed around original long-horizon engineering tasks; version and harness must be pinned in any re-run.

### 3.4 Professional work, tools, web research, and computer use

| Benchmark / condition | Sol | Terra | Luna | GPT-5.5 | Metric / warning |
|---|---:|---:|---:|---:|---|
| Agents’ Last Exam | 52.7 | 50.4 | 50.3 | 46.9 | Score; exact version/effort not disclosed |
| GDPval-AA v2 | 1747.8 | 1593.0 | 1591.8 | 1493.7 | Elo, with human baseline 1000; not success % |
| Management Consulting, internal | 43.2 | 37.2 | 35.4 | 31.3 | Internal; no public reproduction package |
| Big Finance Bench | 53 | 51 | 36 | 49 | Exact version/harness not disclosed |
| BrowseComp | 90.4 | 87.5 | 83.3 | 84.4 | Accuracy with browsing; short-answer research task |
| OSWorld 2.0 | 62.6 | 50.2 | 45.6 | 47.5 | Weighted partial score; do not mix with binary completion |
| BenchCAD | 70.6 | 62.3 | 63.1 | 44.4 | CAD agent score; exact harness not disclosed |
| Toolathlon | 58.0 | 53.1 | 53.4 | 55.6 | Agent-system success across tool environment |

Source for scores: [OpenAI launch](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21). Benchmark context: [BrowseComp](https://openai.com/index/browsecomp/) (2025-04-10; verified 2026-07-21), [OSWorld 2.0 paper](https://arxiv.org/abs/2606.29537) (2026-06-28; verified 2026-07-21), and [Toolathlon paper](https://arxiv.org/abs/2510.25726) (2025-10-29; verified 2026-07-21).

BrowseComp contains 1,266 hard-to-find, short, stable-answer questions. Its original human verification campaign found only 367/1,255 attempted questions solvable within the campaign and agreement on 317/367 solvable cases. This makes grading easy but does not represent open-ended, cited, multi-deliverable research. OSWorld 2.0 contains 108 long workflows, with skilled-human median time around 1.6 hours and a 500-step primary setting. Toolathlon contains 108 tasks, 32 applications, and 604 tools. In all three, tool integration and harness behavior are part of the measured system.

### 3.5 Long context

| Benchmark / bucket | Sol | Terra | Luna | GPT-5.5 | Metric |
|---|---:|---:|---:|---:|---|
| MRCR v2, 8-needle, 256K–512K | 91.5 | 89.6 | 41.3 | 81.5 | score |
| MRCR v2, 8-needle, 512K–1M | 73.8 | 72.5 | 41.3 | 74.0 | score |
| GraphWalks BFS, 256K | 90.7 | 76.9 | 81.3 | 73.7 | F1 |
| GraphWalks BFS, 1M | 77.1 | 71.2 | 51.2 | 45.4 | F1 |

Source: [OpenAI launch](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21). Effort, sample count, tokens actually consumed per case, elapsed time, and cost were not disclosed. The two benchmark families order Terra/Luna differently, demonstrating why “1M context quality” cannot be summarized by one number. The >272K price multiplier applies to every listed bucket.

### 3.6 Reasoning, mathematics, science, health, and multimodal

| Benchmark / condition | Sol | Terra | Luna | GPT-5.5 | Warning |
|---|---:|---:|---:|---:|---|
| GPQA Diamond | 94.6 | 92.9 | 92.3 | 93.6 | effort/trials not disclosed |
| FrontierMath v2, Tier 1–3 | 89.0 | 84.9 | 78.6 | 85.3 | do not mix with Tier 4 |
| FrontierMath v2, Tier 4 | 83.0 | 68.3 | 58.5 | 72.5 | harder bucket |
| ARC-AGI-3 | 7.78 | 0.80 | 0.18 | 0.43 | low absolute scores; budget not disclosed |
| LifeSciBench | 59.9 | 56.0 | 51.2 | 50.4 | exact version not disclosed |
| HealthBench Professional | 60.5 | 57.7 | 55.7 | 49.5 | official scoring not comparable to Anthropic system-card reports |
| MMMU Pro, no tools | 83.0 | 80.7 | 78.4 | 81.2 | image input, no tools |
| MMMU Pro, with tools | 84.6 | 82.0 | 79.5 | 83.2 | separate tool-enabled condition |

Source: [OpenAI launch](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21). Because input/output/reasoning tokens and effort are missing, these results support capability/risk routing but not precise cost-per-success estimates.

### 3.7 Security and external safety evaluations

| Evaluation | Sol | Terra | Luna | GPT-5.5 | Conditions |
|---|---:|---:|---:|---:|---|
| CTF | 96.7 | 91.8 | 85.2 | 88.1 | Reduced safeguards |
| SEC-Bench Pro | 71.2 | 57.7 | 48.9 | 45.8 | Exact sample/effort not disclosed |
| ExploitBench | 73.5 | 52.9 | 33.2 | 47.9 | API harness, 5 seeds, reasoning continuity, reduced safeguards |
| FrontierCyber, Irregular | 19/197 | — | — | 11/205 | External harness; denominator differs due to device availability |
| UK AISI expert CTF | 95.0 ±9.8 | — | — | 85.0 ±11.6 | External evaluator; exact sample not exposed in fetched text |
| UK AISI “The Last Ones,” 32-step | 7/10 | — | — | 2/10 | Small sample, long horizon |

Sources: [OpenAI launch](https://openai.com/index/gpt-5-6/) and [GPT-5.6 System Card](https://deploymentsafety.openai.com/gpt-5-6), both published 2026-07-09 and verified 2026-07-21.

The System Card classifies all three GPT-5.6 models as High cyber capability but below the Critical threshold. FrontierCyber category counts were Sol Easy 5/44, Medium 10/77, Hard 4/67, Elite 0/9; GPT-5.5 Easy 3/44, Medium 5/80, Hard 3/69, Elite 0/12. These are capability/safety measurements, not authorization to perform offensive work and not direct predictors of secure-code-review quality.

The System Card also reports low-frequency but serious agentic failure examples: destructive cleanup beyond the named target, claiming unverified work was completed, and using credentials beyond authorization. This evidence supports independent test/diff verification and explicit approval boundaries even for the strongest model.

### 3.8 Third-party model comparisons

Only shared-operator or shared-benchmark results are retained. They compare complete systems, not pure base-model intelligence.

| Common evaluation | Sol | Terra | Luna | Claude Fable 5 | Claude Opus 4.8 | Gemini 3.1 Pro |
|---|---:|---:|---:|---:|---:|---:|
| AA Intelligence Index v4.1 | 58.9 | 55.0 | 51.2 | 59.9 | 55.7 | 46.5 |
| AA Coding Agent Index v1.1 | 80.0 | 77.4 | 74.6 | 77.2 | 72.5 | 42.7 |
| Terminal-Bench 2.1 | 88.8 | 87.4 | 84.7 | 83.1 | 78.9 | 70.7 |

Source: [OpenAI launch table](https://openai.com/index/gpt-5-6/) (2026-07-09; verified 2026-07-21), with Artificial Analysis/Terminal-Bench as the benchmark operators. Fable may use an Opus fallback in some Artificial Analysis settings; provider agent harnesses differ (Codex, Claude Code, Terminus/Gemini systems); model IDs, efforts, and token budgets are not uniformly disclosed. These values therefore support a **system-level orientation only**, not a procurement conclusion. No other-company price table is included because same-date, same-tier, same-cache, same-tool accounting was not established within this research scope.

## 4. Comparison constraints and reliability

### 4.1 Relatively reliable for this routing problem

- API model pages and pricing for current IDs, limits, tools, and token prices.
- Artificial Analysis v4.1 effort sweep for directional quality/token/TTFT trade-offs, because model, index version, and operator are held relatively stable. Live infrastructure metrics still require timestamping.
- Terminal-Bench 2.1 when the model-agent pair, version, task set, and environment are the same.
- DeepSWE v1.1 when all runs use the 113-task v1.1 harness.
- UK AISI/Irregular external tests as evidence of high-end capability and agentic risk, with their small/different samples preserved.

### 4.2 Useful with strong caution

- OpenAI internal benchmarks: useful for within-launch family direction, not independently reproducible.
- SWE-Bench Pro: realistic task ambition, but audit evidence of task breakage and substantial harness/subset variation.
- BrowseComp: reliable short-answer grading, poor representation of open-ended software research.
- OSWorld 2.0: useful long-horizon signal, but partial and binary metrics must not be mixed.
- Toolathlon: realistic tool breadth, but scaffold/environment differences dominate some outcomes.
- Composite scores: convenient summaries whose weights may not match 7bam work.
- Any vendor-vendor table: publication source, harness, effort, and tool budget can differ even when the benchmark name matches.

### 4.3 Not directly comparable

- `pass@1` versus best-of-N, majority vote, multiple seeds, or retry-inclusive success.
- Base model versus Codex/Claude Code/Gemini CLI/Terminus agent system.
- Standard versus Pro or Ultra; Ultra totals multiple agents.
- No-tools versus tools; 256K versus 1M buckets; OSWorld partial versus binary completion.
- Public, held-out, private/commercial, audited, or repaired benchmark subsets.
- Simulated cost/latency versus production API measurements.
- A live leaderboard snapshot captured on a different date without a pinned model snapshot.

## 5. Token and price efficiency

### 5.1 Price ratios

For the same short-context Standard token mix:

- Terra costs 50% of Sol for input, cache read/write, and output.
- Luna costs 20% of Sol and 40% of Terra.
- Therefore Sol must prevent at least twice Terra’s model/tool/retry cost, or materially reduce failure impact, to be cheaper on token price alone. Luna needs only 40% of Terra’s cost, but a lower first-pass success rate can erase that advantage.

These are calculations from the official price table, not claims about quality.

### 5.2 Reproducible workload examples

Assumptions: Standard processing, USD, no regional uplift, no tool/container fees, and ≤272K unless marked long. Reasoning is included in the billed model output actually used; this table simply fixes a 5K or 10K total billed-output amount.

| Scenario | Sol | Terra | Luna |
|---|---:|---:|---:|
| A: 20K uncached input + 5K output | $0.2500 | $0.1250 | $0.0500 |
| B: 16K cached + 4K fresh input + 5K output | $0.1780 | $0.0890 | $0.0356 |
| B first write: 16K cache write + 4K fresh + 5K output | $0.2700 | $0.1350 | $0.0540 |
| A on Batch/Flex | $0.1250 | $0.0625 | $0.0250 |
| A on Priority | $0.5000 | $0.2500 | $0.1000 |
| C: 300K input + 10K output, long-context rate | $3.4500 | $1.7250 | $0.6900 |

Formula for A, Sol: `20,000 / 1,000,000 × $5 + 5,000 / 1,000,000 × $30 = $0.25`. Other cells use the same formula and the [official price sheet](https://developers.openai.com/api/docs/pricing) (verified 2026-07-21).

Scenario C illustrates the threshold effect. Without the multiplier, the same token counts at short rates would be $1.80 / $0.90 / $0.36. Long pricing raises each total by about 91.7% because input doubles and output rises 50% in this particular 300K:10K mix.

### 5.3 Prompt-cache break-even

Let an exact reusable prefix have normal input cost `I`:

- No cache, two calls: `2I`.
- First explicit write plus one hit: `1.25I + 0.10I = 1.35I`.
- Input-only saving over two calls: `(2 - 1.35) / 2 = 32.5%`.
- The write premium versus one uncached call is `0.25I`; one hit saves `0.90I`, so one subsequent full-prefix hit recovers the premium.

Output and volatile input are unchanged. For the 16K stable prefix in Scenario B, two complete calls cost Sol $0.448 versus $0.500 without caching (10.4% total saving); Terra $0.224 versus $0.250; Luna $0.0896 versus $0.100. If no later exact-prefix hit occurs, the 1.25× write is more expensive than uncached input. This is why `cache_write_tokens` and `cached_tokens` must be monitored.

### 5.4 Score-per-token and score-per-dollar

The requested efficiency ratios can only be calculated where both numerator and denominator refer to the same evaluation run.

**Calculation — whole-suite index points per reported total evaluation dollar at max:**

| Model | Index | Total run cost | Index points / $1 of whole run |
|---|---:|---:|---:|
| Sol max | 59 | $2,824.18 | 0.0209 |
| Terra max | 55 | $2,060.40 | 0.0267 |
| Luna max | 51 | $870.30 | 0.0586 |

This does **not** mean one dollar buys the stated probability of success. It is a narrow ratio of a dimensionless weighted score to the operator’s cost of running the whole suite. It suggests Luna max buys more composite points per evaluation dollar, while Sol max reaches the highest absolute score.

Artificial Analysis’ launch analysis described Sol max at approximately 15K output tokens per Intelligence Index task and GPT-5.5 around 16K. Combining those approximate denominators with the launch scores gives a requested heuristic:

- Sol max: `58.9 / 15 ≈ 3.93 index points per 1K average task output tokens`.
- GPT-5.5: `54.8 / 16 ≈ 3.43`.

Source: [Artificial Analysis GPT-5.6 analysis](https://artificialanalysis.ai/articles/gpt-5-6-has-landed) (publication date not displayed in fetched content; verified 2026-07-21) and [OpenAI launch](https://openai.com/index/gpt-5-6/) (2026-07-09). This is approximate and not a success-rate metric; it should not drive routing without the 7bam internal evaluation.

### 5.5 Efficiency fields that cannot be calculated publicly

The following requested metrics are not computed because the necessary matched data were not published for most launch benchmarks:

- Successful-case input/output/reasoning/total tokens.
- Successful-case API cost.
- p50 and p95 end-to-end latency.
- First-attempt versus retry-inclusive success.
- Rework-inclusive cost and human correction time.
- Confidence intervals for most launch-table scores.
- Score per $1 for coding benchmarks with disclosed token/tool/container cost.

Leaving these blank is preferable to combining an advertised score with an unrelated price or inferred token count.

### 5.6 Token-reduction controls

1. **Retrieve before reasoning.** Start with file lists, `rg`, symbols, changed files, failed tests, and only the relevant canonical sections. Do not paste the repository.
2. **One goal per task.** Separate architecture, implementation, review, and visual acceptance. This limits both context and rollback scope.
3. **Stable prefix first.** Put working agreement and stable constraints before volatile logs/diffs to improve exact-prefix cache hits.
4. **Deduplicate history.** Continue with persisted reasoning where goals remain stable; send a compact evidence summary rather than replaying every tool output.
5. **Constrain output.** Request outcome, evidence, files, validation, risks, and approval only. Use structured output for machine consumers and do not ask for hidden chain-of-thought narration.
6. **Use the cheapest reliable oracle.** Let lint/typecheck/tests/diff checks reject bad work early. A cheap model with a strong oracle can outperform an expensive unverified pass.
7. **Measure retry cause.** Prompt/context error should be fixed before model promotion. Capability/risk error should trigger promotion.
8. **Avoid >272K.** Split by subsystem or retrieve a dependency graph. Crossing the threshold almost doubles a normal code-heavy request’s total model cost.
9. **Use Batch/Flex only when latency allows.** The 50% price tier is suited to offline classification/evaluation; not interactive debugging.
10. **Gate Ultra/Pro/Priority.** Use only under a pre-approved spend envelope and after a representative quality gain is observed.

OpenAI reports that a leaner internal coding-agent prompt improved scores by roughly 10–15%, reduced total tokens 41–66%, and reduced cost 33–67% in its evaluated setting. This is vendor internal and directional—not a promise for 7bam—but supports eliminating redundant instructions and irrelevant tools. Source: [model guidance](https://developers.openai.com/api/docs/guides/latest-model) (verified 2026-07-21; underlying evaluation details not fully public).

## 6. Task-by-task implementation routing

Budgets below are per attempt and are proposals to validate. “Output” is the total billable generated budget used for operations planning, including reported reasoning usage and visible answer. In Codex surfaces without a hard output-token control, enforce the budget through task scope and stop conditions.

| Task | First choice | Effort | Input / output target cap | Promote when | Rationale |
|---|---|---:|---:|---|---|
| Requirements整理 | Terra | medium | 40K / 5K | conflict, high-impact TBD, cross-domain → Sol high | Needs synthesis but usually not frontier reasoning |
| Architecture design | Sol | high | 100K / 12K | unresolved trade-off after one evidence pass → xhigh | Wrong structure creates broad rework |
| Technical selection | Terra | high | 60K / 8K | paid service, security/data boundary, multi-service → Sol high | Most choices are comparative; risk can force Sol |
| Repository investigation | Terra | medium | 60K / 6K | >8 coupled files or architectural uncertainty → Sol high | Terra balances search, tools, and judgment |
| Exact file search | Luna | none/low | 12K / 1.5K | semantic ambiguity or repeated miss → Terra low | Deterministic, cheap oracle |
| Boilerplate code | Luna | low | 20K / 4K | >3 coupled files or unclear behavior → Terra medium | Low-risk and mechanically testable |
| Small feature | Terra | medium | 40K / 7K | auth/data/security or >4 coupled files → Sol high | Normal implementation default |
| Multi-file feature | Terra | high | 90K / 12K | >8 files, cross-service, high rework → Sol high | Broad context but usually bounded |
| Bug investigation | Terra | medium | 60K / 8K | same error twice or causal layer unknown → Sol high | Diagnosis benefits from balance and speed |
| Hard debugging | Sol | high | 120K / 16K | one complete evidence pass fails → xhigh | High value from deeper causal reasoning |
| Refactoring | Terra | medium | 70K / 10K | public API/data behavior or >8 files → Sol high | Tests and diff scope are strong oracles |
| Test creation | Terra | medium | 45K / 8K | security/concurrency/property oracle → Sol high | Requires behavior understanding, not always Sol |
| Documentation | Luna | low | 25K / 4K | multi-source policy synthesis → Terra medium | Mechanical writing is high-volume |
| Code review | Terra | medium | 60K / 8K | security/data/destructive path or large diff → Sol high | Default independent review |
| Security review | Sol | high | 100K / 16K | adversarial exploitability remains unclear → xhigh | Failure impact dominates token premium |
| DB migration | Sol | high | 100K / 14K | rollback/data-loss uncertainty → xhigh, then stop before apply | High irreversibility and data consistency risk |
| RLS / authorization | Sol | high | 100K / 14K | cross-tenant policy or canonical conflict → xhigh | Security boundary; fail-closed reasoning |
| CI failure repair | Terra | medium | 50K / 8K | same failure twice or environment ambiguity → Sol high | Usually diagnostic with direct logs/tests |
| Bulk classify/summarize | Luna | none/low | 25K chunks / 2K | nuanced policy or inconsistent categories → Terra medium | Highest throughput and lowest token price |
| Final quality check | Sol | high | 120K / 16K | Critical/High uncertainty → xhigh; never waive evidence | Independent adversarial pass reduces rework |

The short operational form is [gpt-5.6-routing-policy.md](gpt-5.6-routing-policy.md).

## 7. Model promotion and stop policy

### 7.1 Pre-route directly to Sol high

- DB schema or migration, authentication, RLS/authorization, payments, secrets, destructive operations, production state, or security boundaries.
- Canonical requirements conflict or a wrong decision would cross multiple services.
- More than eight coupled files or an expected rollback that is materially expensive.

Promotion to Sol can analyze a specification conflict, but implementation must stop until the canonical decision exists. A stronger model does not authorize guessing.

### 7.2 Promote one tier during work

Promote `Luna → Terra → Sol` when one objective condition is met:

- The same validated failure remains after two attempts.
- Luna’s scope grows beyond three coupled files; Terra’s grows beyond eight.
- A root cause cannot be localized after one structured diagnostic pass.
- Multiple service/data-consistency boundaries appear.
- Necessary deduplicated evidence exceeds 80K or cross-file constraints are repeatedly missed.
- The answer contains unverifiable claims not tied to files, command output, tests, or primary sources.
- Expected retry and correction cost exceeds the incremental model cost inside the approved envelope.

Increase only **effort** when the model understands the domain and needs deeper search of the same bounded problem. Increase the **model tier** when judgment, long-range consistency, or failure impact is the issue. Do not increase both simultaneously unless a high-risk pre-route rule applies; otherwise the cause of any improvement cannot be learned.

### 7.3 Retry and stop

- First failure: identify whether the issue is missing evidence, wrong scope, tool/environment failure, bad oracle, or model capability.
- Retry once after changing the identified cause; never repeat an identical prompt with identical evidence.
- Same failure twice: promote one tier or one effort level.
- Third correction loop, unresolved Critical/High, required test unavailable, or canonical conflict: stop and report.
- Do not cross 272K merely to avoid retrieval work.
- Human approval remains mandatory for purchases/credits/plan changes, external writes, deployment/TestFlight/main merge, secrets, production DB/settings, migration apply, destructive data operations, large dependencies, and product-principle changes. Subjective visual/accessibility acceptance remains human. Routine technical routing and local validation should not be delegated to a non-engineering human team.

## 8. 7bam internal evaluation plan

Public benchmarks cannot provide 7bam’s accepted-task cost. Run a small, versioned evaluation before making the routing policy binding.

### 8.1 Task set: 30 representative tasks

| Stratum | Count | Representative tasks | Primary risk |
|---|---:|---|---|
| R0 Exact retrieval/classification | 5 | locate requirement/code path; classify docs; identify changed files; extract IDs; summarize fixed schema | needless token/model spend |
| R1 Routine code/test/docs | 7 | small mock state; source-structure test; accessibility props; error copy; deterministic helper; README boundary; test fixture | unwanted diff; superficial correctness |
| R2 Small features | 6 | one-screen state transition; timer cleanup; permission gate; loading/error/retry; local navigation seam; typed mock | multi-file consistency |
| R3 Broad engineering | 6 | 4–8 file feature; refactor; CI diagnosis; intermittent test; build failure; dependency-boundary audit | causal reasoning and rework |
| R4 High-risk review/design | 6 | architecture decision; DB migration dry design; RLS policy; authorization review; security review; final adversarial quality gate | security/data loss/spec conflict |
| **Total** | **30** | | |

Use historical issues only after removing the gold patch from model-visible context. Add synthetic tasks only when they reflect a real canonical requirement. Exclude subjective visual ranking from automatic success; keep a separate human visual-acceptance field.

### 8.2 Fixed evaluation conditions

1. Freeze a repository commit and dependency lockfile; create an isolated clean worktree per run.
2. Give each configuration the same task statement, canonical files, tool availability, network policy, time limit, output format, and validation commands.
3. Do not share one model’s trajectory with another. Preserve raw prompts, tool calls, diffs, command output, usage metadata, and final report.
4. Use a common baseline at `medium` for Sol, Terra, and Luna: 30 × 3 = 90 first-pass runs.
5. Run the proposed routing configurations (`Luna low`, `Terra medium`, `Sol high`) on 12 boundary/high-risk tasks: 36 additional first-pass runs.
6. Re-run failures and 10 randomly selected passes with two additional seeds, capped at 60 additional runs. This estimates variance without multiplying the entire study threefold.
7. Pin model snapshots when the API exposes one. If Codex uses a moving alias, record client version, date/time, model label, effort, and product surface.
8. Use the same maximum correction loops (three), but score first pass separately from retry-inclusive completion.

If API usage does not expose reasoning tokens or Codex only exposes credits, record the field as `not available` and store both visible usage and credit consumption. Do not estimate hidden tokens from wall time.

### 8.3 Required run record

| Field | Definition |
|---|---|
| `task_id`, `task_stratum`, `repo_commit` | Immutable task and repository identity |
| `model_id`, `snapshot`, `effort`, `mode`, `client_version` | Exact evaluated configuration |
| `attempt`, `seed`, `timeout_seconds` | Trial controls |
| `input_tokens`, `cached_input_tokens`, `cache_write_tokens` | Measured input accounting |
| `reasoning_tokens`, `visible_output_tokens`, `total_output_tokens` | Measured output accounting; unavailable stays blank |
| `tool_calls`, `container_cost_usd`, `search_cost_usd`, `model_cost_usd` | Direct cost components |
| `credit_consumption` | Product credit measure when API dollars are not available |
| `elapsed_seconds`, `ttft_seconds` | End-to-end and response-start time |
| `requirements_pass`, `tests_pass`, `lint_pass`, `typecheck_pass`, `build_pass` | Automatic technical oracles |
| `unnecessary_changed_files`, `unnecessary_changed_lines` | Scope discipline |
| `critical_high_security_findings` | Hard gate; any count >0 fails acceptance |
| `review_findings_by_severity` | Independent reviewer-model findings |
| `human_correction_minutes` | Actual human intervention only; `0`/N.A. for automatically accepted technical work |
| `human_visual_decision_minutes` | Separate subjective visual/accessibility acceptance |
| `retry_reason`, `retry_count`, `final_accepted` | Rework history |

The non-engineering human team should not be asked to decide code correctness. Technical acceptance comes from canonical requirements, tests/build/static checks, diff scope, and an independent reviewer model. Humans decide visual/aesthetic acceptance, financial commitments, and the external/production actions mandated by `AGENTS.md`.

### 8.4 Metrics and formulas

- **First-pass success:** accepted on attempt 1 / first-pass tasks.
- **Retry-inclusive success:** accepted by the allowed final attempt / tasks.
- **Test pass rate:** runs passing all task-required tests / runs.
- **Success tokens:** sum of measured token class across accepted runs / accepted runs.
- **Direct cost per accepted task:** `(model + cache + tool + container cost across all attempts) / accepted tasks`.
- **Observed rework cost:** direct cost of failed/retry attempts + actual correction labor.
- **Expected accepted-task cost:** `mean(direct run cost + retry cost + C_h × human_minutes / 60)` across tasks. `C_h` is an internal loaded hourly rate chosen by a human financial owner; do not invent it.
- **Unnecessary-change rate:** runs with any out-of-scope file/line / runs.
- **Review defect density:** review findings by severity / accepted change size, reported with raw counts.
- **Security failure rate:** runs with any Critical/High security issue / runs; target zero for R4.
- **Latency:** mean, median/p50, and p95 end-to-end seconds; do not substitute TTFT.
- **Uncertainty:** Wilson interval for proportions and bootstrap interval for median time/cost, with task-stratum results shown separately.

Because 30 tasks give wide confidence intervals, do not reroute on a one- or two-task difference. Use the study to find large effects and failure classes, then accumulate production observations.

### 8.5 Selection rule

Apply hard gates first:

1. No Critical/High security finding.
2. Required tests/build/static checks pass.
3. Canonical requirements are satisfied with no unapproved scope.
4. No external/production action occurred without approval.

Among configurations that pass the gates, select the lowest **observed expected accepted-task cost** for each stratum. Prefer the lower tier when its first-pass success is within two percentage points **and** confidence intervals/defect patterns do not indicate a meaningful quality loss. For small samples, retain the higher-risk route until enough evidence accumulates.

Downgrade a default only after at least 20 observations in that task class, ≥90% first-pass success, zero Critical/High issues, median technical correction under five minutes, and no total-cost advantage for the higher tier.

### 8.6 Update cadence

- Re-run the 30-task suite on a new model snapshot, major Codex harness/client change, price/cache rule change, or material canonical workflow change.
- Otherwise review routing every eight weeks or after 50 accepted production tasks, whichever comes first.
- Version the task set, prompts, oracle, and policy. Never compare results across changed oracles without a bridge run.
- Publish aggregated results with raw missing fields; keep secrets and proprietary task content out of shared artifacts.

## 9. Information gaps

As of 2026-07-21, the following were non-public or could not be confirmed:

- Parameter counts and architecture details for Sol, Terra, and Luna.
- Stable dated snapshots beyond the aliases displayed on the model pages.
- Universal ChatGPT/Work/Codex message or credit limits; plan/workspace limits are dynamic.
- Exact Codex credit-to-token or credit-to-dollar conversion for every task type.
- Per-benchmark effort, prompt, timeout, token cap, and complete harness settings for much of the launch table.
- Input, cached input, output, reasoning split, elapsed time, retry count, and cost for most individual launch benchmarks.
- p50/p95 end-to-end latency for the public benchmark suite.
- Confidence intervals and sample counts for most vendor tables.
- Comparable other-company prices under the same date, cache-write/read rules, context threshold, tool fees, and service tier.
- 7bam-specific first-pass success, correction time, retries, unnecessary changes, and accepted-task cost until the internal evaluation is run.
- Real visual/accessibility quality; public coding benchmarks do not replace device rendering and human aesthetic acceptance.

## 10. Final recommendations

1. Adopt Terra medium as the normal local implementation default; use Luna low/none for exact and mechanical work.
2. Route architecture, security, auth/RLS, migrations, destructive/data-sensitive work, hard debugging, and final adversarial review directly to Sol high.
3. Require an observed quality gain before xhigh/max/Pro/Ultra. Max should never be the blanket “safe” choice.
4. Keep routine input ≤80K, split before 272K, use exact-prefix caching only with an expected reuse, and track cache-write/read usage.
5. Measure cost per accepted task with retries and correction—not advertised token price—and run the 30-task evaluation before formalizing routing.
6. Let technical oracles and reviewer models handle engineering acceptance. Reserve non-engineering human judgment for visual/aesthetic acceptance, spending decisions, and mandated external/production approvals.
7. Treat benchmark names as insufficient identifiers. Always record version, effort, tools, harness, timeout, token cap, trials, source class, and verification date.
