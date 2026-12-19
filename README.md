# Copilot Proxy Lab

Can an independent judge improve coding outcomes by comparing native Copilot and Codex proposals before execution?

**Status** Native response replacement is paused. The active direction is a paired benchmark in which Copilot CLI and Codex CLI complete the same tasks in isolated workspaces and an independent Judge evaluates the finished results. See the [paired benchmark design](docs/blueprint.md#9-current-direction-paired-benchmark) and the [LAB-02 feasibility report](docs/lab-02-report.md).

The [paired benchmark](docs/paired-benchmark.md) has six prepared tasks covering bug fixes, normal- and high-complexity features, and test writing for all three categories. The first live comparison between Copilot Auto and Codex GPT-6 Luna covered the synthetic regression.

Run `node src/serve-paired-results.ts` with Node.js 24 and open [the local dashboard](http://127.0.0.1:52317/) to see all 18 published results. The dashboard works directly from a fresh clone using the bundled benchmark summaries.

## Offline smoke test

With Node.js 24, run `npm test` and `npm run demo` in the repository root. No install or login is required. The demo fixes candidate order for reproducible traces. Tests exercise both orders. The spike uses Node's built-in TypeScript stripping and test runner to avoid external dependencies.

Run `node --test test/fixture-gateway.test.ts` to exercise the in-process Chat Completions request, SSE tool calls, cancellation, and a second model request with correlated tool results. The Judge returns scripted verdicts. A separate fixture client decodes the wire response before recording markers in memory. LAB-02 stays open.

With Copilot CLI installed, run `node src/copilot-loopback.ts` to verify text streaming over loopback HTTP using Copilot's offline mode and a disposable configuration. Native tool execution and provider scoring remain unverified.

## Start here

1. Read the [project blueprint](docs/blueprint.md), particularly section 7 for the current decisions.
2. Review [CLI integration feasibility](docs/cli-feasibility.md) and [lab boundaries](docs/lab-scope.md).
3. Follow [LAB-01](https://github.com/petarnenov/copilot-proxy-lab/issues/1) and [the backlog](https://github.com/petarnenov/copilot-proxy-lab/issues).

## Native integration acceptance gate

Both the simulated and live stages must demonstrate Copilot selection, Codex selection and rejection of both proposals. Record the observed actions independently. Stop on any mismatch. A synthetic pass alone cannot establish native CLI compatibility.

Keep credentials, proprietary code, real traces and personal data out of this public repository.
