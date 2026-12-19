# Copilot and Codex benchmark blueprint

Document ID: CPH-LAB-001 | Version: 0.6 | Date: 2026-12-19

## Purpose

Compare how Copilot CLI and Codex CLI complete the same synthetic coding tasks. Measure acceptance against independent checks and record elapsed time and provider-reported usage when available. The [published pilot](paired-benchmark.md#results-at-a-glance) has one evaluated attempt per task for each configuration. Its results describe those attempts.

## Current direction: paired benchmark

The implementation consists of TypeScript scripts on Node.js 24 and uses Git for reproducible task snapshots. The runner and evaluator were used on macOS. The evaluator depends on `/usr/bin/sandbox-exec`.

| Component | Implemented behavior |
| --- | --- |
| [Task corpus](../src/benchmark-corpus.ts) | Defines a regression fix, a normal-complexity feature and a high-complexity feature, each with a matching test-writing task. It records allowed edit paths, independent case counts and seeded defects. |
| [Fixture preparation](../src/prepare-paired-benchmark.ts) | Creates two clean disposable repositories without remotes. Both start from the same commit with the same task prompt. |
| [Benchmark runner](../src/run-paired-benchmark.ts) | Runs Copilot Auto followed by Codex GPT-6 Luna at medium effort, with one attempt per CLI and a three-minute limit each. The Codex-only follow-up requests GPT-6.2 Sol at medium effort and checks the task and commit against an existing local paired archive. |
| [Independent evaluator](../src/evaluate-paired-benchmark.ts) | Checks the starting commit and assigned edit path. Implementation tasks must pass public tests and independent acceptance cases. Submitted test suites must pass on the reference implementation and catch every seeded defect. |
| [Results dashboard](../src/serve-paired-results.ts) | Serves a Bulgarian-language HTML page over loopback. It ranks the three configurations by accepted tasks and shows check counts, elapsed time and attempt details. It reads the published snapshot and local archives on page load. |

The harnesses run with their own tools and settings. Copilot Auto chooses the underlying model and effort. Codex receives an explicit model and effort request. The runner gives Copilot file tools with the shell disabled. Codex uses a workspace-write sandbox with agent network access disabled. The evaluator uses the same checks for both harnesses. [Benchmark guide](paired-benchmark.md#benchmark-corpus)

## Results and evidence

Each run has a directory under `traces/` with the task, starting commit, requested settings and per-CLI results. The runner saves an available patch and records elapsed time, acceptance checks, CLI errors and reported usage. The public [results snapshot](../benchmark/published-results.json) contains 18 reviewed summaries across six tasks. The dashboard can display those summaries from a fresh clone. Patches and provider usage details are kept in the local archives. [Lab boundaries](lab-scope.md)

Independent test results determine acceptance. The published review note records a precision error found after the original regression task was scored.

## Native integration feasibility

The feasibility work produced a deterministic in-process protocol fixture and a Copilot CLI loopback smoke test. The review reached a NO-GO for native response replacement through the interfaces inspected. The [LAB-02 report](lab-02-report.md) records the checks and observed results.
