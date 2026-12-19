# LAB-02 native CLI integration feasibility

**Decision — NO-GO for the mandatory native integration through the supported interfaces reviewed.** The offline protocol fixture passed 3/3 selection scenarios. No native acceptance scenario ran. The installed CLI help and current official documentation exposed no supported way to receive and replace the complete GitHub-hosted Copilot response before the same CLI session executes its tool batch. [LAB-01](https://github.com/petarnenov/copilot-proxy-lab/issues/1) and [LAB-02](https://github.com/petarnenov/copilot-proxy-lab/issues/2) are open.

The project owner paused native integration. The current [paired benchmark design](blueprint.md#9-current-direction-paired-benchmark) evaluates the final outcomes from separate Copilot and Codex runs.

## Installed interfaces and evidence

The local inspection used GitHub Copilot CLI **1.0.114**, Codex CLI **0.179.0**, and Node.js **24.22.1**. Evidence from executable versions, help, and schema generation establishes which interfaces were discoverable locally. The product behavior and limits below are based on the official documentation and installed help. See the smoke checks for separate runtime observations.

| Area | GitHub Copilot CLI | Codex CLI |
| --- | --- | --- |
| Endpoint and protocol | Installed `copilot help providers-env` advertises a process-specific BYOK endpoint/model, Chat Completions or Responses over HTTP, and OpenAI Responses over WebSocket. The SDK also documents a provider per session. A personal BYOK route sends model requests directly to that provider and uses its authentication. [CLI models](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models) · [SDK BYOK](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok) | The documented custom provider uses `model_providers`, a base URL, Responses wire format and provider-specific authentication. Codex-managed sign-in remains a separate path. Installed help advertises per-invocation model and sandbox settings, profiles, and `--ephemeral`. [Config reference](https://learn.chatgpt.com/docs/config-file/config-reference) · [App-server authentication](https://learn.chatgpt.com/docs/app-server#authentication) |
| SDK and streaming | The SDK drives CLI sessions over JSON-RPC, sends prompts and subscribes to assistant deltas, tool starts/completions, idle and errors. Installed help also lists prompt-mode JSONL and ACP over stdio. These expose session events. [Compatibility](https://docs.github.com/en/copilot/how-tos/copilot-sdk/troubleshooting/compatibility) · [Streaming events](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/streaming-events) | The TypeScript SDK wraps the CLI and exposes `runStreamed()` for structured thread events and thread resumption. Installed `codex exec --help` advertises JSONL. The installed app server exposes stdio and can generate its JSON-RPC schema locally. [SDK](https://github.com/openai/codex/tree/main/sdk/typescript) · [App server](https://learn.chatgpt.com/docs/app-server) |
| Tool continuity and control | The runtime owns its agent loop. Hooks can allow, deny, or modify individual tool calls and transform tool results. The transformed-prompt hook operates on prompt content. SDK `abort()` cancels in-flight work. None of the reviewed hooks exposes a transaction for replacing the complete hosted assistant response, including the full tool batch and its continuation. [Hooks](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/hooks) · [Agent loop](https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/agent-loop) | The app server exposes approvals, `turn/interrupt`, and experimental client-handled dynamic tool calls with results returned to the turn. The installed schema bundle contains `turn/interrupt` and `item/tool/call`. These interfaces manage Codex turns and tool results. They provide no mechanism for inserting a Codex response into a hosted Copilot turn. [App server](https://learn.chatgpt.com/docs/app-server) |

A Copilot BYOK gateway can own its custom route's response. For the proposed hybrid to satisfy the native gate, the separate authenticated workers would also need a supported model-level interface that consumes the same full request, history, tools and prior tool results and yields complete pre-execution candidates on every step. The reviewed prompt, event and per-tool interfaces do not establish that contract. A prompt submitted to a second agent starts its own agent loop. No task wrapper or per-tool substitution was implemented.

The linked issues contain no approval for the native acceptance suite. The lab owner separately approved one hosted Copilot smoke prompt from the current test machine using the existing authenticated CLI and the standard GitHub Copilot service, in a disposable repository with synthetic data, zero tools, a soft 30 AI credit session cap, and no manual retry. This approval covers only the Copilot smoke test. Worker model identities and the independence and availability of a third-model Judge remain unverified. [Lab boundaries](lab-scope.md)

## Reproducible offline evidence

Run from the repository root with Node.js 24.

```sh
npm test
npm run demo
node --test test/fixture-gateway.test.ts
```

The fixture gateway accepts an in-process streaming Chat Completions request and gives both workers the same model input. It buffers and validates both complete marker batches, sends the shuffled batches to a separate scripted Judge, and emits SSE tool-call frames for the approved batch only. The test client independently decodes the call names, arguments and IDs, waits for completion and records the markers. In the two-request fixture it sends back the observed result with the matching call ID. The gateway compares full continuation history before starting another generation. The fixture covers the Chat Completions wire shape only. It opens no sockets and uses no shell tools, file writes, or live sessions. [Chat Completions streaming events](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events/) · [Function calling](https://developers.openai.com/api/docs/guides/function-calling)

| Scenario | Offline response | Independently observed markers | Native stage |
| --- | --- | --- | --- |
| A. Copilot selected | 200, two `mark` calls | `copilot-one`, `copilot-two` in order | Unrun |
| B. Codex selected | 200, one `mark` call | `codex-one` | Unrun |
| C. Both rejected | Three rejected rounds, then a 422 JSON error | Empty marker log | Unrun |

The second request delivered `copilot-1` then `codex-2` across two judged cycles, and both workers received the same continuation containing the first winner's tool result. A mismatched tool call ID stopped the next generation. The remaining cases verify delayed generation and judgment, concurrent-request refusal, cancellation during generation, judgment and SSE delivery, invalid proposal or verdict data, and Judge unavailability. All 19 tests passed, including the 10 baseline tests.

The local interface checks can be repeated without starting an inference session.

```sh
node --version
copilot --version
copilot help providers-env
copilot help providers-local
copilot help extensions
copilot help acp
codex --version
codex exec --help
codex app-server --help
lab_schema_dir=$(mktemp -d)
codex app-server generate-json-schema --experimental --out "$lab_schema_dir"
rg -l 'turn/interrupt|item/tool/call' "$lab_schema_dir"
```

## Copilot CLI smoke checks

Run `node src/copilot-loopback.ts` with Copilot CLI installed. The real CLI ran in offline mode with fresh configuration and received a synthetic streaming text response over HTTP. The server independently observed one `POST /v1/chat/completions` with streaming enabled, zero advertised tools, and no authentication header. The CLI displayed `LAB02_COPILOT_LOOPBACK_OK`, exited 0, and produced no stderr. The standalone script starts a loopback-only server, never launches tools, and removes its temporary workspace and CLI state when done. This verifies the custom-provider text protocol for the installed CLI. The two-worker gate and tool continuity still have in-process evidence only.

The approved hosted smoke test used the standard GitHub Copilot route with native model selection and the existing signed-in account. The disposable repository had no remote or project source. The run used non-interactive JSONL output, a 30-credit soft cap, disabled tools and MCP servers, and no manual retry. It returned the requested `LAB02_COPILOT_HOSTED_OK` in one observed assistant turn and one assistant message. The CLI exited 0, reported zero tool starts and completions, and the repository status and fixture configuration hash were unchanged. The CLI usage file reported one user request, a premium request cost of 1, 3,299 last-call input tokens and 13 output tokens. These are CLI-reported measures. No raw session output, account identifier or credential is included in this report.

## Self-review and native acceptance

Reviewed the selection path for premature delivery, rejected-candidate leakage, incorrect mapping under reversed Judge order, retry limits, and cancellation between decisions and delivery. Reviewed stream termination and continuation for tool-call identity, extra actions, and partial delivery. The fixture stops the session after malformed input, rejection exhaustion, Judge failure, or interrupted delivery. The test client waits for a complete stream before recording a batch. Some approved bytes can already have been delivered when a stream is interrupted.

The synthetic Judge exercises the selection boundary. It uses no rubric model, production timeouts, or durable telemetry. The marker observer establishes the offline outcome. Actual Copilot tool execution, delivery of a Codex-generated native proposal, and prevention of all native execution after rejection remain unverified. The feature branch stays local. A supported complete-response replacement interface and documented lab approval are required before the native acceptance run.
