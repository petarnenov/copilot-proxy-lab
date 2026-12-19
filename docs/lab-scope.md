# Lab execution and data

## Offline fixtures

The Node.js fixture tests use deterministic workers, a scripted Judge and an in-memory marker observer. The standalone Copilot CLI smoke test uses offline mode, a loopback HTTP endpoint and disposable configuration. [LAB-02 evidence](lab-02-report.md)

## Live runs

The hosted smoke test and paired benchmark used signed-in CLIs, native service routes and disposable repositories containing synthetic data. The hosted smoke test disabled tools. The paired benchmark gave each harness a separate checkout at the same starting commit. The independent evaluator ran locally with network access and file writes disabled. [Benchmark guide](paired-benchmark.md)

The published snapshot contains reviewed result summaries. Patches and provider usage details are kept in local archives under `traces/`, which Git ignores.
