# CLI integration checks

The lab inspected GitHub Copilot CLI 1.0.114 and Codex CLI 0.179.0 through their installed help and, for Codex, locally generated app-server schemas. The [LAB-02 report](lab-02-report.md#installed-interfaces-and-evidence) records the inspected interfaces and the findings from that review.

| Check | Observed result |
| --- | --- |
| In-process gateway fixture | A scripted Judge selected Copilot or Codex marker batches, or rejected both. The tests decoded the streamed tool calls and recorded the observed markers independently. |
| Copilot CLI loopback smoke test | The offline CLI made one streaming Chat Completions request to a disposable local provider, offered zero tools and printed the expected marker. |
| Hosted Copilot CLI smoke test | The signed-in CLI returned the expected text marker with tools disabled. The disposable repository and fixture configuration stayed unchanged. |
| Copilot account catalog | The ACP session advertised only Auto for the signed-in account. The separate SDK catalog check encountered a protocol version mismatch. |

See the [LAB-02 smoke test evidence](lab-02-report.md#copilot-cli-smoke-checks) and the [benchmark catalog check](paired-benchmark.md#copilot-account-catalog-check).
