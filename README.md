# Copilot Proxy Lab

Compare Copilot CLI and Codex CLI on the same synthetic coding tasks using independent acceptance checks.

The [benchmark implementation](docs/blueprint.md#current-direction-paired-benchmark) runs each CLI in a separate disposable Git workspace from the same starting commit. It scores the completed edits, keeps local run archives and serves a results dashboard.

The [paired benchmark](docs/paired-benchmark.md) covers six synthetic JavaScript tasks, with three implementation tasks and three matching test-writing tasks. In the published round, Codex GPT-6.2 Sol passed 5/6 tasks, while Copilot Auto and Codex GPT-6 Luna each passed 4/6. Each configuration has one scored attempt per task.

Run `node src/serve-paired-results.ts` with Node.js 24 and open [the local dashboard](http://127.0.0.1:52317/) to see the 18 published results. The dashboard works directly from a fresh clone without a provider login. See the [benchmark guide](docs/paired-benchmark.md#view-the-results) for dashboard and archive details.

## Run the benchmark

Follow the [benchmark guide](docs/paired-benchmark.md#benchmark-corpus) to prepare a task and evaluate the edited file. To run an approved live comparison on macOS, install and sign in to both CLIs, then run `node src/run-paired-benchmark.ts <task-id>` with Node.js 24. See the [lab boundaries](docs/lab-scope.md) for what to record and publish.

## Offline feasibility checks

With Node.js 24, run `npm test` and `npm run demo` in the repository root. No install or login is required. The demo fixes candidate order for reproducible traces. Tests exercise both orders. The spike uses Node's built-in TypeScript stripping and test runner to avoid external dependencies.

Run `node --test test/fixture-gateway.test.ts` for the offline request, streaming, cancellation and tool-result fixtures. With Copilot CLI installed, run `node src/copilot-loopback.ts` for a loopback text-streaming smoke test using offline mode and disposable configuration.

The [LAB-02 report](docs/lab-02-report.md) records the fixture results, CLI interface inspection and Copilot smoke tests.
