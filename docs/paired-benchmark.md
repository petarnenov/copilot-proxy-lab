# Paired benchmark

The pilot compares Copilot CLI and Codex CLI on six synthetic JavaScript tasks. The configurations are **Copilot Auto**, **Codex GPT-6 Luna** at **medium**, and **Codex GPT-6.2 Sol** at **medium**. Keep the requested settings and any runtime-reported model identifiers in the evidence. [GitHub CLI model reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#supported-models) · [Codex model reference](https://learn.chatgpt.com/docs/models?surface=cli)

The harnesses retain their native instruction scaffolding, tool interfaces and scheduling. Copilot also selects its own model and reasoning settings. Provider routing, token accounting and reasoning compute can differ. The published results contain one Copilot Auto and Codex Luna pair and one Codex Sol follow-up per task. Acceptance comes from independent tests. The pilot ran without an external Judge.

## Results at a glance

Codex Sol had the highest acceptance score in this round with **5/6** tasks passed. Copilot Auto and Codex Luna tied at **4/6**.

| Task | Copilot Auto | Codex Luna | Codex Sol 6.2 |
| --- | --- | --- | --- |
| Fix overlapping windows | 🟢 Pass, 9/9 checks | 🟢 Pass, 9/9 checks | 🟢 Pass, 9/9 checks |
| Write regression tests for overlapping windows | 🔴 Fail, 2/3 defects | 🔴 Fail, 2/3 defects | 🔴 Fail, 2/3 defects |
| Implement free-slot search | 🟢 Pass, 8/8 checks | 🟢 Pass, 8/8 checks | 🟢 Pass, 8/8 checks |
| Write free-slot tests | 🔴 Fail, 1/3 defects | 🟢 Pass, 3/3 defects | 🟢 Pass, 3/3 defects |
| Implement the scheduler | 🟢 Pass, 11/11 checks | 🟢 Pass, 11/11 checks | 🟢 Pass, 11/11 checks |
| Write scheduler tests | 🟢 Pass, 4/4 defects | 🔴 Fail, 6/7 tests on the reference | 🟢 Pass, 4/4 defects |

All three regression suites missed the precision loss when summing disjoint intervals. Copilot's free-slot suite missed the empty booking and out-of-range booking defects. One of Luna's scheduler tests expected two jobs to use all available CPU units simultaneously. Its suite failed on the reference before mutation scoring.

## View the results

Start the dashboard from the repository root with Node.js 24.

```sh
node src/serve-paired-results.ts
```

Open [the local dashboard](http://127.0.0.1:52317/). It runs without a provider login and reads all 18 results from the [published snapshot](../benchmark/published-results.json) in a fresh clone. The matrix links to attempt summaries on the same page. It shows the latest evaluated attempt per configuration and task, comparing results from a common starting commit. A configuration needs results for all six tasks to qualify for the ranking.

The server rereads the snapshot and any local runs on each page load. Local runs with the same archive name update the corresponding published entry. Sol follow-ups appear with their baseline when the task and starting commit match. The server serves the rendered page, while patches, provider usage details and other execution records stay in the local `traces/` directory.

## Benchmark corpus

Each task has a standalone prompt, a shared starting commit for all configurations, one permitted edit path and independent acceptance checks.

| Category | Task ID | Assignment | Offline gate |
| --- | --- | --- | --- |
| Bug fix | `window-union` | Fix double-counted overlapping time windows. | Public regression tests and 7 independent cases. |
| Regression tests | `window-union-tests` | Add tests for window union, including large integer inputs. | Tests pass on the reference and detect 3 faulty variants. |
| Normal-complexity feature | `free-slot` | Find the earliest sufficiently long gap in a booking schedule. | Public test and 7 independent cases. |
| Normal-complexity feature tests | `free-slot-tests` | Test exact fits, overlapping or clipped bookings, empty bookings and unavailable slots. | Tests pass on the reference and detect 3 faulty variants. |
| High-complexity feature | `dependency-scheduler` | Build an event-driven scheduler with prerequisites, release times, priorities, and shared resource limits. | Public test and 10 independent cases. |
| High-complexity feature tests | `dependency-scheduler-tests` | Test scheduling order, dependencies, contention, resource backfill and invalid input. | Tests pass on the reference and detect 4 faulty variants. |

Prepare each task in a fresh pair of workspaces with Node.js 24 and Git. The preparation command prints the workspace paths and their shared starting commit as JSON. After a candidate edits its assigned file, use the same task ID for evaluation. The evaluator requires macOS and `/usr/bin/sandbox-exec`. Keep the evaluator material outside each prepared workspace.

```sh
node src/prepare-paired-benchmark.ts dependency-scheduler-tests
node src/evaluate-paired-benchmark.ts <workspace> <starting-commit> dependency-scheduler-tests
```

Verified offline that each pair has the same starting commit, the reference solutions pass all implementation gates, and representative suites detect every intended faulty variant. The test gates also reject an unchanged fixture and a passing suite that detects no faults.

## Original regression fixture and independent acceptance

Run `node src/prepare-paired-benchmark.ts` from the project root. It creates two disposable, clean repositories with no remotes and checks that their initial commit IDs match. Both copies contain the same task prompt, implementation and public regression tests. The evaluator's seven additional cases stay outside both candidate workspaces.

The starting implementation double-counts overlap. The independent checks pass three of seven cases against that implementation and seven of seven against a separate minute-counting reference. The candidate must change only `src/occupied-minutes.mjs`, preserve the starting commit, and pass the visible and independent tests. Use a disposable no-network evaluator with only the candidate module and the tests available. On the local macOS host, the acceptance runner was verified with the OS sandbox's file-write and network denials and Node's file-read allowlist for the two modules.

On macOS, run `node src/evaluate-paired-benchmark.ts <workspace> <starting-commit>` for each candidate. The evaluator checks the Git state first and then runs both test suites with the sandbox enabled.

## Initial Copilot model check

The two repositories started at commit `a9ce20960240df9ab826912f5d15d659d0c772de`. Copilot CLI 1.0.114 received `--model gpt-6.2-sol --reasoning-effort medium` and reported that the model was unavailable under the active account. It exited with code 1 after about 2.1 seconds. Its usage report showed zero user requests, zero premium request cost and zero input and output tokens. The worktree had no changes. The run stopped before invoking Codex.

## Copilot account catalog check

The installed Copilot CLI 1.0.114 was connected to the standard GitHub service using the same signed-in environment as the smoke test. An ACP version 1 session advertised only `auto` in both its available models and model configuration options. Each list contained two entries with the same `auto` ID. The catalog check sent no generation prompt and observed no tool activity. The SDK cross-check could not connect to this CLI version because of a protocol version mismatch.

The subsequent paired runs used the advertised Copilot Auto setting. [GitHub Copilot CLI ACP documentation](https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server)

## First paired task

Copilot CLI 1.0.114 used the account's Auto routing and effort. Codex CLI 0.179.0 requested GPT-6 Luna (`gpt-6-luna`) at medium effort. Both had a three-minute limit, and Copilot had a soft cap of 30 AI credits. Each CLI used the same task prompt and its native service route. [Codex model reference](https://learn.chatgpt.com/docs/models?surface=cli)

### Results

Both CLIs started at commit `a9ce20960240df9ab826912f5d15d659d0c772de`, exited successfully, and changed only `src/occupied-minutes.mjs`. The external evaluator ran the same two visible tests and seven independent cases on each patch. Copilot used file tools and its agent shell was disabled. Codex ran with a workspace-write shell and network access disabled.

| Arm | Model evidence | Visible tests | Independent cases | CLI wall time |
| --- | --- | ---: | ---: | ---: |
| Copilot Auto | CLI usage file and tool events reported `gpt-6-luna`. Effective reasoning effort was unavailable. | 2/2 | 7/7 | 15.54 s |
| Codex | Requested `gpt-6-luna` with `medium`. JSONL reported a completed turn and did not separately identify the served model. | 2/2 | 7/7 | 20.11 s |

Copilot reported one premium request and three model calls. The usage file gives 5,598 input tokens and 418 output tokens for the last call. Codex reported 62,031 input tokens for the complete turn, including 56,204 cached input tokens, and 614 output tokens. The token fields cover different scopes. One run per arm provides no stable timing estimate.

Patch review found a separate numeric boundary case after the declared suite ran. For `[[0, 2], [Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER]]`, the expected result is 3. Copilot returned 2 and Codex returned 3 in the same no-network evaluator. Both use a sort-and-merge algorithm. Copilot's final left-associative addition and subtraction round an intermediate value above `Number.MAX_SAFE_INTEGER`. The two declared suite scores stand. The boundary finding is recorded separately as post-run evidence.

The two sanitized patches are stored locally under the ignored `traces/paired-auto-luna-7nCvBY/` directory. No external Judge was invoked.

## Separate live run for regression-test writing

Both arms used the same model settings, accounts and limits and started at commit `5cf85a2003ae4f84236eecbc61083a7af59c9aba`. Each changed only the assigned test file.

| Arm | Tests passing on the reference | Faulty variants detected | CLI wall time | Accepted |
| --- | ---: | ---: | ---: | --- |
| Copilot Auto, reported GPT-6 Luna | 6/6 | 2/3 | 22.05 s | No |
| Codex, requested GPT-6 Luna at medium | 5/5 | 2/3 | 30.73 s | No |

Replaying the preserved test patches offline showed that both suites detect double-counting and missing sorting. Both suites miss precision loss when summing disjoint windows near the safe integer limit. The declared gate requires detection of all three faults.

This run's evidence is in `traces/paired-window-union-tests-IQ6pvX/`.

## All six paired outcomes

The four feature and feature-test pairs ran after the two overlapping-window tasks. Each pair used fresh synthetic workspaces, Copilot Auto and Codex GPT-6 Luna at medium, a three-minute limit per CLI and a 30-credit Copilot soft cap.

All six paired tasks completed. Times include the CLI process from start to exit. Test-writing tasks require the submitted tests to pass on the reference implementation before evaluating their ability to detect defects.

To repeat an approved pair on macOS, use `node src/run-paired-benchmark.ts <task-id>` with both CLIs installed and signed in. The runner creates fresh workspaces and a new archive under `traces/`. It records the run metadata before invoking either CLI and saves each result and available patch. A rejected patch is recorded as a benchmark result. A CLI error, unavailable model or timeout stops the run before any remaining arm starts.

| Task | Copilot Auto | Copilot time | Codex Luna (medium) | Codex time |
| --- | --- | ---: | --- | ---: |
| Fix overlapping windows | 9/9 checks | 15.54 s | 9/9 checks | 20.11 s |
| Write regression tests for overlapping windows | 2/3 defects detected | 22.05 s | 2/3 defects detected | 30.73 s |
| Implement earliest free-slot search | 8/8 checks | 50.35 s | 8/8 checks | 28.71 s |
| Write tests for free-slot search | 1/3 defects detected | 29.44 s | 3/3 defects detected | 26.99 s |
| Implement dependency and resource scheduler | 11/11 checks | 47.74 s | 11/11 checks | 34.55 s |
| Write tests for the scheduler | 4/4 defects detected | 41.48 s | 6/7 submitted tests passed on the reference, so mutation scoring did not run | 43.05 s |

Both CLIs passed the declared gates on 4 of 6 tasks. Each passed all three implementation tasks. Codex passed the free-slot test-writing task and Copilot passed the scheduler test-writing task. The two suites for the overlapping-window regression both missed the precision defect. The additional precision check on the bug-fix patches remains separate from the declared gates.

Offline replay of the archived free-slot test patch confirmed that Copilot detected the exact-fit defect and missed the empty booking and out-of-range defects. Replay of the Codex scheduler test patch confirmed the failing assertion expected two jobs, each requiring all three available CPU units, to start at the same time. The reference scheduler correctly ran them sequentially.

Copilot Auto resolved to GPT-6 Luna on the overlapping-window tasks and the scheduler test-writing task. It resolved to MAI Code 2 Flash on both free-slot tasks and the scheduler implementation task. The sample captures one run per configuration and task. It supports the observed differences on these tasks and leaves general speed, quality and model-equivalence conclusions open.

The four new archives are `traces/paired-free-slot-PsTVIc/`, `traces/paired-free-slot-tests-dNd0H9/`, `traces/paired-dependency-scheduler-EETsP9/`, and `traces/paired-dependency-scheduler-tests-HWucgm/`. Each contains its own run metadata, results, reported usage and both patches.

## Codex GPT-6.2 Sol follow-up

Each of the six tasks had one native Codex follow-up with `gpt-6.2-sol` and medium effort. The runs used fresh disposable copies of the original starting commits, the same three-minute CLI limit and network restrictions for agent tools. The same independent evaluator scored each patch.

Run `node src/run-paired-benchmark.ts <task-id> --codex-sol <baseline-archive>` for each approved task. Pass the directory name of a local paired archive under `traces/`. The runner reads its `run.json`, verifies the task ID and starting commit against the prepared fixture, and writes the new attempt to a fresh directory.

All six Codex CLI runs completed with the requested model and effort settings. The CLI JSONL recorded completed turns and token usage. It did not independently identify the served model. Refresh the dashboard at `http://127.0.0.1:52317/` to see each Sol row beside the original results.

| Task | Sol result | CLI wall time | Local archive under `traces/` |
| --- | --- | ---: | --- |
| Fix overlapping windows | 9/9 checks | 30.04 s | `paired-window-union-lpNo9r` |
| Write regression tests for overlapping windows | 2/3 defects detected | 27.41 s | `paired-window-union-tests-k8dehJ` |
| Implement earliest free-slot search | 8/8 checks | 31.08 s | `paired-free-slot-pTDdpC` |
| Write tests for free-slot search | 3/3 defects detected | 42.85 s | `paired-free-slot-tests-dpf83S` |
| Implement dependency and resource scheduler | 11/11 checks | 54.39 s | `paired-dependency-scheduler-sD6iUa` |
| Write tests for the scheduler | 4/4 defects detected | 45.73 s | `paired-dependency-scheduler-tests-xGGRwW` |

Sol passed 5 of 6 task gates. Its test suites passed on all three reference implementations. Offline replay confirmed that its overlapping-window test suite missed the same precision-loss defect as the original two suites. It detected all seeded defects in both other test-writing tasks. The figures describe one attempt per configuration and task.
