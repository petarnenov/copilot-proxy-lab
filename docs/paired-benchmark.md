# Paired benchmark

The pilot compares Copilot CLI and Codex CLI on six synthetic JavaScript tasks. The configurations are **Copilot Auto**, **Codex GPT-6 Luna** at **medium**, and **Codex GPT-6.2 Sol** at **medium**. Keep the requested settings and any runtime-reported model identifiers in the evidence. [GitHub CLI model reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#supported-models) · [Codex model reference](https://learn.chatgpt.com/docs/models?surface=cli)

The harnesses retain their native instruction scaffolding, tool interfaces and scheduling. Copilot also selects its own model and reasoning settings. Provider routing, token accounting and reasoning compute can differ. The live results cover one paired attempt for each of the six tasks.

## Results at a glance

Codex Sol had the highest acceptance score in this round with **5/6** tasks passed. Copilot Auto and Codex Luna tied at **4/6**. The [local dashboard](http://127.0.0.1:52317/) highlights pass and fail results and links each result to the archived attempt details.

| Task | Copilot Auto | Codex Luna | Codex Sol 6.2 |
| --- | --- | --- | --- |
| Fix overlapping windows | 🟢 Pass, 9/9 checks | 🟢 Pass, 9/9 checks | 🟢 Pass, 9/9 checks |
| Write regression tests for overlapping windows | 🔴 Fail, 2/3 defects | 🔴 Fail, 2/3 defects | 🔴 Fail, 2/3 defects |
| Implement free-slot search | 🟢 Pass, 8/8 checks | 🟢 Pass, 8/8 checks | 🟢 Pass, 8/8 checks |
| Write free-slot tests | 🔴 Fail, 1/3 defects | 🟢 Pass, 3/3 defects | 🟢 Pass, 3/3 defects |
| Implement the scheduler | 🟢 Pass, 11/11 checks | 🟢 Pass, 11/11 checks | 🟢 Pass, 11/11 checks |
| Write scheduler tests | 🟢 Pass, 4/4 defects | 🔴 Fail, 6/7 tests on the reference | 🟢 Pass, 4/4 defects |

All three regression suites missed the precision loss when summing disjoint intervals. Copilot's free-slot suite missed the empty booking and out-of-range booking defects. One of Luna's scheduler tests expected two jobs to use all available CPU units simultaneously. Its suite failed on the reference before mutation scoring.

## Benchmark corpus

The corpus implements the six categories in [blueprint section 5.1](blueprint.md#51-confirmed-benchmark-coverage). Each task has a standalone prompt, comparable starting commits, a single permissible edit path, and acceptance evidence.

| Category | Task ID | Assignment | Offline gate |
| --- | --- | --- | --- |
| Bug fix | `window-union` | Fix double-counted overlapping time windows. | Public regression tests and 7 independent cases. |
| Regression tests | `window-union-tests` | Add tests for window union, including large integer inputs. | Tests pass on the reference and detect 3 faulty variants. |
| Normal-complexity feature | `free-slot` | Find the earliest sufficiently long gap in a booking schedule. | Public test and 7 independent cases. |
| Normal-complexity feature tests | `free-slot-tests` | Test exact fits, overlapping or clipped bookings, empty bookings and unavailable slots. | Tests pass on the reference and detect 3 faulty variants. |
| High-complexity feature | `dependency-scheduler` | Build an event-driven scheduler with prerequisites, release times, priorities, and shared resource limits. | Public test and 10 independent cases. |
| High-complexity feature tests | `dependency-scheduler-tests` | Test scheduling order, dependencies, contention, resource backfill and invalid input. | Tests pass on the reference and detect 4 faulty variants. |

Prepare each task in a fresh pair of workspaces. Use the same task ID for its evaluation. Preserve the evaluator material outside each prepared workspace.

```sh
node src/prepare-paired-benchmark.ts dependency-scheduler-tests
node src/evaluate-paired-benchmark.ts <workspace> <starting-commit> dependency-scheduler-tests
```

Verified offline that each pair has the same starting commit, the reference solutions pass all implementation gates, and representative suites detect every intended faulty variant. The test gates also reject an unchanged fixture and a passing suite that detects no faults.

## Original regression fixture and independent acceptance

Run `node src/prepare-paired-benchmark.ts` from the project root. It creates two disposable, clean repositories with no remotes and checks that their initial commit IDs match. Both copies contain the same task prompt, implementation and public regression tests. The evaluator's seven additional cases stay outside both candidate workspaces.

The starting implementation double-counts overlap. The independent checks pass three of seven cases against that implementation and seven of seven against a separate minute-counting reference. The candidate must change only `src/occupied-minutes.mjs`, preserve the starting commit, and pass the visible and independent tests. Use a disposable no-network evaluator with only the candidate module and the tests available. On the local macOS host, the acceptance runner was verified with the OS sandbox's file-write and network denials and Node's file-read allowlist for the two modules.

On macOS, run `node src/evaluate-paired-benchmark.ts <workspace> <starting-commit>` for each candidate. The evaluator checks the Git state first and then runs both test suites with the sandbox enabled.

## Original matched-model attempt

The original configuration requested `gpt-6.2-sol` with `medium` on both CLIs, using their respective native providers. Model availability depends on the signed-in accounts and policies. The plan was to stop the pair if either account denied the selected model or effort.

| Arm | Native CLI settings |
| --- | --- |
| Copilot CLI 1.0.114 | `--model gpt-6.2-sol --reasoning-effort medium`, new prompt-mode session, session-local tool restrictions, built-in and configured MCP servers disabled, sync off, and a soft 30 AI credit cap. |
| Codex CLI 0.179.0 | `-m gpt-6.2-sol -c 'model_reasoning_effort="medium"'`, new ephemeral exec session, workspace-write sandbox, no approvals, web search disabled, and subagents disabled. |

Use the exact task file as the prompt for each arm. Give each a three-minute wall-clock limit, with one run per arm and no model substitution. Record the observed exit, duration, changed paths, test results and provider-reported usage. Each provider's subscription usage is reported in its own units.

The project owner approved this first run on the current lab machine using the two existing signed-in accounts and their native endpoints. The approval allows reads, edits to the solution, and local tests in disposable repositories. It covers one synthetic task per CLI, the three-minute limits, the Copilot soft cap, and usage under the existing Codex plan without a hard CLI credit cap. It does not cover an external Judge invocation.

## First live attempt

The two repositories started at commit `a9ce20960240df9ab826912f5d15d659d0c772de`. Copilot CLI reported that `gpt-6.2-sol` was unavailable under the active account and exited with code 1 after about 2.1 seconds. Its usage report showed zero user requests, zero premium request cost and zero input and output tokens. The worktree had no changes. The pair stopped before the Codex arm started, as agreed. There is no live task outcome to compare.

## Copilot account catalog check

The installed Copilot CLI 1.0.114 was connected to the standard GitHub service using the same signed-in environment as the smoke test. An ACP version 1 session advertised only `auto` in both its available models and model configuration options. Each list contained two entries with the same `auto` ID. The catalog check sent no generation prompt and observed no tool activity. The SDK cross-check could not connect to this CLI version because of a protocol version mismatch.

This account check confirms the advertised selection is Auto. It does not confirm access to a pinned common model or a shared reasoning setting. The benchmark can compare the products as configured if Auto routing is accepted for the Copilot arm, or use accounts that advertise the same named model when the goal is to control the model variable. [GitHub Copilot CLI ACP documentation](https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server)

## Approved product comparison

The project owner selected Copilot Auto and Codex GPT-6 Luna (`gpt-6-luna`) for one live run of the same fixture per CLI. Copilot uses the account's default Auto routing and effort. Codex requests medium effort. The approved endpoints, workspaces, allowed operations, three-minute limits and 30-credit Copilot soft cap apply. These settings compare the two configured products on the task. [Codex model reference](https://learn.chatgpt.com/docs/models?surface=cli)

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

The project owner authorized only the next task, `window-union-tests`, with the same model settings, accounts, three-minute limits and 30-credit Copilot soft cap. Both arms started at commit `5cf85a2003ae4f84236eecbc61083a7af59c9aba`. Each changed only the assigned test file.

| Arm | Tests passing on the reference | Faulty variants detected | CLI wall time | Accepted |
| --- | ---: | ---: | ---: | --- |
| Copilot Auto, reported GPT-6 Luna | 6/6 | 2/3 | 22.05 s | No |
| Codex, requested GPT-6 Luna at medium | 5/5 | 2/3 | 30.73 s | No |

Replaying the preserved test patches offline showed that both suites detect double-counting and missing sorting. Both suites miss precision loss when summing disjoint windows near the safe integer limit. The declared gate requires detection of all three faults.

Prepared fixtures and archives are independent of later runs. For an approved task, `node src/run-paired-benchmark.ts <task-id>` creates a fresh directory under `traces/`, records the run metadata before starting either arm, and writes each result and patch with exclusive file creation. Repeating the same task produces a new archive. This run's evidence is in `traces/paired-window-union-tests-IQ6pvX/`. The first run's patches remain in their original archive.

Run `node src/serve-paired-results.ts` with Node.js 24 and open `http://127.0.0.1:52317/`. A fresh clone displays the 18 results from the reviewed [published snapshot](../benchmark/published-results.json). The snapshot contains model settings, acceptance counts, elapsed times and reviewed notes for the synthetic tasks. Patches, provider usage details and other execution records stay in the local `traces/` directory. The view rereads the snapshot and any local runs on every page load. It shows each archive once and displays new local attempts alongside the published ones. The server exposes the rendered page only.

## Remaining four live tasks

The project owner requested the remaining four pairs in sequence after reviewing the first two results. Each pair uses fresh synthetic workspaces, Copilot Auto and Codex GPT-6 Luna at medium, the existing signed-in accounts and native endpoints, and the established three-minute limit per CLI and 30-credit Copilot soft cap. Each CLI receives one attempt per task. The run treats unmet acceptance criteria as benchmark results and stops for CLI or infrastructure failures. It does not invoke an external Judge.

All six paired tasks completed. Times include the CLI process from start to exit. Test-writing tasks require the submitted tests to pass on the reference implementation before evaluating their ability to detect defects.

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

An independent Judge can compare blinded diffs and acceptance results once a separate third-model provider is approved. Keep harness names, runtime identifiers and timing out of the Judge inputs. Allow a tie or two failing outcomes.

## Codex GPT-6.2 Sol follow-up

The project owner requested one native Codex run per task with `gpt-6.2-sol` and medium effort across the six existing synthetic tasks. The follow-up uses the signed-in Codex account, fresh disposable copies of the original starting commits, the existing three-minute CLI limit and network restrictions for agent tools. The same independent evaluator scores each patch. This run uses the existing Codex plan and invokes no external Judge.

Run `node src/run-paired-benchmark.ts <task-id> --codex-sol <baseline-archive>` for each approved task. The runner verifies the task ID and starting commit against the original archive and writes the new attempt to a fresh directory. The dashboard groups attempts with their baseline via the archive ID.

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
