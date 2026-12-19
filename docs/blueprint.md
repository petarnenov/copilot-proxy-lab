# Copilot Proxy to Other Harness — Lab Project Blueprint

Document ID: CPH-LAB-001 | Version: 0.5 | Date: 2026-12-19
Status: Section 9 defines the current benchmark direction. The native integration design in section 7 is paused and records the existing LAB-02 acceptance gate.

## 1. Intent and hypothesis
Determine whether a second coding harness and an independent judge improve end-to-end software delivery compared with Copilot alone, with measurable quality, latency and resource trade-offs. Use authorized test environments and approved test repositories only.

## 1.1 Business decision criteria
Support an evidence-based choice of individual harnesses and combined configurations in the company's own engineering environment. Provide category-level recommendations only where sufficient comparable evidence exists; report inconclusive results when sample sizes or telemetry are inadequate. A high selection share alone is not proof of superior delivery outcomes.

## 2. Scope
- Worker A: GitHub Copilot, also the initial client interface.
- Worker B: OpenAI Codex initially; additional worker harness adapters later, including Claude Code.
- Judge: configurable independent provider, subject to availability.
- Configurable routing, parallel candidate generation, blind evaluation, winner delivery, full task traceability and dashboard.
- No production interception, credential collection, confidential code export or bypass of enterprise policies. Provider-specific authentication stays within approved boundaries.

## 3. Architecture proposal
Copilot client → authorized gateway → session/step orchestrator → parallel Worker A/B adapters → independent Judge adapter → response serializer → Copilot client. Trace events feed a persistent event store, outcome evaluator and dashboard. Runtime model, effort and adapter identity are versioned for each execution.

A key feasibility question remains: does the supported Copilot integration expose the required request/response contract? A model-level stream is not necessarily a harness-level task: tool calls, edits and workspace state must be reconciled. The first spike must validate the integration boundary before selecting the implementation path. If unavailable, demonstrate an explicit task-level wrapper in the lab rather than claim transparent compatibility. Buffer candidate streams until a decision; do not emit losing candidate edits. Preserve cancellation and timeout semantics; fail open to the original approved Copilot response if configured and safe.

Use isolated candidate workspaces on the same initial commit and context snapshot. No candidate may mutate the accepted workspace before selection. Record selected versus actually applied changes separately. Candidate evaluation requires comparable scope and test evidence. Judge gets sanitized, anonymized candidates in randomized order and returns structured verdict, rubric scores, evidence, uncertainty and rationale. Abstain if candidates are invalid or insufficient; do not silently fabricate selection.

### 3.1 Authoritative execution and iteration
Copilot is the sole executor of accepted changes in its active workspace and continues its task loop using the returned selected response. Codex may analyze and generate candidate artifacts in isolation, but cannot apply edits to Copilot's workspace directly. The Judge selects rather than executes. A task may contain many request/response cycles. For each cycle, capture the context snapshot, candidate responses, decision, serialized response delivered to Copilot, actual subsequent Copilot actions and observed result. A delivered response is not proof that Copilot applied it. If the response requires tool mapping, validate it against the current allowed tool schema; never replay an arbitrary external harness tool call blindly. For an incompatible response, record the reason, abstain or return the original approved response according to the configured fallback.

## 4. Trace contract
Task → run → step → candidate → judge decision → delivered response → applied patch/tool action → quality gate → final outcome.
Identifiers: task_id, run_id, step_id, candidate_id, decision_id, application_id, outcome_id. Propagate correlation IDs. Store timestamps, configuration/version, input snapshot hash, sanitized artifact references, response status, latency, usage (unknown when unavailable), decision reason, actual applied diff hash, test results and final status. Redact secrets; apply role-based access, retention and deletion policies. Record unavailable measurements explicitly. Avoid duplicate counts and preserve immutable audit events.

## 5. Evaluation and dashboard
- Overview: completed/failed runs, per-worker candidate and selection counts, judge abstentions, timeouts, missing metrics.
- Task drill-down: ordered steps, candidate outputs, rubric scores, winner rationale, delivered vs applied status, patch and test evidence.
- Quality: acceptance criteria, build/typecheck/lint, unit/integration tests, regressions, review defects and rework cycles; distinguish AI scores from observed evidence.
- Efficiency: time to candidate, judge latency, total time to accepted outcome, token usage and cost where reported, cost per accepted task.
- Experimental comparison: paired tasks with identical initial snapshot, constraints, rubric and test harness; baseline Copilot-only vs Copilot+Codex+Judge. Independent clean workspaces; randomized order and repeated runs where practical. Report sample size, paired differences and failures; no causal claims from selection rate alone.
- Judge reliability: agreement with independent evidence/human review, false selections and abstentions. Do not equate winner share with correctness.

## 5.1 Confirmed benchmark coverage
The user requires representative bug fixes (potentially multiple bugs), normal-complexity features, high/very-high-complexity features, and explicit test tasks covering each: bug regression tests, normal-feature tests and high-complexity-feature tests. Define expected behavior and independent acceptance criteria before execution. Report each category separately rather than hiding specialization behind an aggregate.

## 5.2 Proposed measurement improvements (for discussion)
- Add a Codex-only experimental arm where a comparable standalone execution is feasible. Compare Copilot alone, Codex alone, and judged combination; optionally compare the combination against a fixed/simple selection policy to estimate Judge value.
- Use held-out independent acceptance and regression tests beyond the tests authored by workers; prevent workers and Judge from seeing hidden solutions or acceptance-test implementation.
- Repeat identical task variants with independent clean snapshots, randomize evaluation order and record configuration, time/token limits, tool permissions and environmental differences. Disclose unavoidable asymmetries rather than claim identical harness capabilities.
- Record functional pass rate, regression rate, independent review findings, completion time, human interventions, total cost/token usage (when reported), and reproducibility. Report distributions and paired differences by task category; distinguish exact facts from Judge scores.
- Test judge consistency with reversed candidate ordering on a sample and compare decisions against independent quality evidence or blinded human review. Keep raw scores, ties, abstentions, and invalid candidates.
- Compare outcomes at matched resource budgets and at natural execution budgets when practical; show quality-cost-latency trade-offs. Report failures as failures, not missing successes.

## 5.3 Cost per Accepted Task (approved business metric)
For a benchmark arm and category: total measured cost across all attempts (including failures, retries, both workers, Judge, infrastructure, and measured human effort when included in the agreed costing scope) / number of tasks passing all independent acceptance gates. If no task is accepted, report undefined alongside total cost and zero accepted tasks. Do not mix provider tokens or convert subscription entitlements into monetary estimates without an explicit allocation model. Report known direct charges, allocated subscription cost, and human effort separately; document assumptions and missing values. Use the same accounting scope across arms. Report task acceptance rate, total wall-clock latency and cost alongside this figure to avoid rewarding cheap but low-quality execution.

Proposed decision report: compare each arm and task stratum using acceptance rate, regression rate, paired completion-time differences, cost per accepted task, test evidence, and human intervention counts. Treat higher cost as justified only when the observed quality or delivery improvement meets a stakeholder-approved threshold. Thresholds, task counts, budget limits and weights remain to be approved.

## 6. MVP demo acceptance
Run a representative task in both experimental arms, show candidate outputs and rationale, deliver the selected compatible response, record actual edits and objective quality gate results, and compare the final outcomes in the dashboard. Show failure case and missing usage data. Demonstrate extension through adapter contracts without requiring a second worker integration in the first demo.

## 7. Approved design decisions, 19 December 2026

These decisions supersede conflicting initial proposals. Runtime feasibility remains unverified.

### Session lifecycle
Use a TypeScript modular monolith on Node.js with Fastify, Zod, SQLite for local session state, decisions and metrics, and Vitest. Separate Copilot, Codex and Judge adapters. The proposed command `copilot-proxy start` starts the local server, checks model availability, applies session-only integration settings and launches Copilot CLI. Release resources and persist metrics on exit. Leave global Copilot configuration unchanged.

### Per-request gate
Send identical instructions, history and tool results to native Copilot and Codex in parallel. Buffer complete responses. Report generation, evaluation and retry progress separately. Only stream the approved candidate to Copilot CLI, the sole executor. An independent third model evaluates anonymous candidates in randomized order and selects A, B or neither. No rewriting or merging.

Use a configurable, versioned rubric with 35% correctness, 25% task and instruction compliance, 20% security, 10% maintainability and code quality, and 10% efficiency. Require at least 80/100. Critical security violations or mandatory rule breaches disqualify a candidate. Break ties by correctness, security, then compliance. The proxy favors native Copilot only if still tied after blind scoring.

On rejection of both candidates, give feedback to both and retry for up to three rounds including the initial round. Stop and escalate after the third rejection. On one worker timeout, evaluate the complete remaining candidate against the same gates. Stop if the Judge is unavailable.

### Context and execution
Append only selected responses and actual tool results to shared history. Store rejected proposals separately for analysis under lab data controls. At 80% of the smaller worker context window (configurable), summarize older history once for both workers. Preserve system instructions, initial task, accepted decisions and recent exchanges verbatim.

Judge each tool batch as a whole. A mandatory violation invalidates the entire candidate. On partial failure stop pending actions, share successes and the error with both workers and judge fresh proposals. No automatic rollback or replay of successful actions. On cancellation abort active requests, discard undelivered output and log cancellation. Resume from confirmed state without replaying uncertain actions.

Apply separate configurable per-task caps on combined worker and Judge tokens, execution cycles and elapsed time. Stop, checkpoint and escalate on any cap. Calibrate values after initial experiments.

### LAB-02 and remaining decisions
Verify that native Copilot proposals can be evaluated and replaced before execution on every request. A synthetic custom endpoint alone cannot establish this. Test streaming, tool continuity, partial failure, cancellation, session isolation and telemetry in an approved isolated environment. Exclude credentials and production data from traces. Failure to enforce the gate fails LAB-02. Task-level orchestration requires a new decision.

### LAB-02 acceptance gate
Stage 1 uses deterministic simulated providers to exercise proxy behavior, streaming, judging and tool calls. Stage 2 uses real native Copilot and Codex to demonstrate selection and replacement before execution. Both stages must pass all three scenarios:

1. The Judge selects Copilot. Copilot CLI executes exactly the Copilot proposal.
2. The Judge selects Codex. Copilot CLI executes exactly the Codex proposal.
3. The Judge rejects both. No action from the rejected round executes, including during retries.

Trace each original request through candidate generation, decision and delivery to independently observed CLI actions or verified lack of execution. Compare tool names and arguments with the selected proposal and check for extra actions. Missing evidence cannot count as a pass. Require 100% success before further implementation. The [LAB-02 feasibility report](lab-02-report.md) records the current evidence for both stages.

### Independent Judge
Use a configurable Judge from a provider independent of both underlying worker models. Check the actual model behind each harness when selecting the provider. Claude is an initial candidate subject to independence, access and evaluation. Keep model and supported reasoning effort configurable for quality, cost and latency comparisons.

### LAB-14 local dashboard (MVP)
Build an English-language, dark-themed interface for large-screen demonstrations using React, TypeScript, Vite, Tailwind CSS and Recharts. Use Server-Sent Events for live updates from the proxy. Apply lab data controls to displayed and retained content.

- Live Session shows both proposals side by side, scores by criterion, the Judge's decision and concise justification, and observed CLI actions separately from proposed actions.
- Session Replay presents recorded events step by step without executing tools again.
- Analytics compares quality, token usage, costs, latency and win rates by model.

### Demo Mode (MVP, Session Replay)
Replay a locally recorded real lab session offline. Keep a visible Replay label throughout. Support pause, single-step navigation and adjustable playback speed. Highlight differences between proposals and show the recorded Judge justification. Use only recorded events with lab data controls applied. Never invoke models or execute tools during replay.

### Remaining decisions
Open items include integration protocol, environment and policies, models and effort, benchmark corpus and thresholds, deployment and licensing.

## 8. Native integration dependency map
The companion backlog JSON is the canonical issue seed. Stable IDs map to future GitHub issue numbers.

```mermaid
flowchart TD
 A[LAB-01 Scope and test policy] --> B[LAB-02 Integration feasibility]
 A --> C[LAB-03 Experiments and quality rubric]
 A --> D[LAB-04 Trace schema]
 B --> E[LAB-05 Gateway contract]
 B --> F[LAB-06 Worker adapter contract]
 F --> G[LAB-07 Copilot adapter]
 F --> H[LAB-08 Codex adapter]
 C --> I[LAB-09 Judge adapter]
 F --> I
 D --> J[LAB-10 Event store]
 E --> K[LAB-11 Parallel orchestration]
 G --> K
 H --> K
 I --> K
 J --> K
 K --> L[LAB-12 Delivery and application tracking]
 C --> M[LAB-13 Quality gates and baseline]
 L --> M
 J --> N[LAB-14 Dashboard]
 M --> N
 N --> O[LAB-15 End-to-end lab demo]
 F --> P[LAB-16 Claude Code worker adapter]
```
Critical path: 01 → 02 → 05/06 → worker adapters and judge → 11 → 12 → 13 → 14 → 15. Work on trace schema and experiment design can proceed in parallel. LAB-16 is post-MVP.

## 9. Current direction: paired benchmark

Native response replacement and its dependent proxy work are paused. LAB-02 remains open with the [existing feasibility evidence](lab-02-report.md). The benchmark compares completed work from Copilot CLI and Codex CLI.

1. Define each task and its acceptance criteria before execution. Give both harnesses the same task and starting commit in separate disposable workspaces. Record versions, model settings and budget limits, along with any differences in tool access.
2. Let each harness complete its own run and retain its final diff in its workspace. Apply the same independent acceptance checks to both outcomes. Record test results, elapsed time and reported usage or cost.
3. Give an independent Judge the completed diffs, task criteria and test evidence in randomized order with harness names removed. Evaluate correctness, task compliance, maintainability and security. Record the reasoning for each verdict and allow ties or two failed outcomes.
4. Report paired results by task category. Use the independent checks to establish acceptance and present Judge scores alongside them. The [initial corpus](paired-benchmark.md#benchmark-corpus) includes a regression fix, a normal-complexity feature and a high-complexity feature, each paired with a separate test-writing assignment.
