# Copilot CLI Integration — Technical Feasibility Note

Document ID: CPH-LAB-003 | Version: 0.1 | Date: 2026-12-18
Status: Historical research snapshot. See the [LAB-02 feasibility report](lab-02-report.md) for the installed-version findings, synthetic runtime evidence and current decision. Blueprint section 7 defines the acceptance gate.

## Executive finding
Conditional Go for a controlled lab spike. GitHub documents two helpful CLI integration surfaces: a configurable custom model endpoint and a programmatic SDK that operates the CLI agent loop. Neither documentation establishes that an ordinary GitHub-hosted Copilot model response can be replaced arbitrarily before the existing agent executes its tool requests. The latter is the exact requirement to validate. Preserve native Copilot authentication, enterprise policy and certificate verification; do not capture or export provider credentials or unapproved data.

## Candidate approaches
| Approach | Confirmed capability | Fidelity to intent | Decision |
|---|---|---|---|
| CLI custom model provider (BYOK) | Direct requests to configured compatible API endpoint; tool calling and streaming required. | Can route model-facing requests and return compatible gateway responses. Replaces GitHub-hosted model path; simply calling another model is not a second harness. | Spike first for protocol-level round trip if approved. |
| Native Copilot SDK | Drive Copilot CLI sessions and observe events, prompts, tool calls and usage; hooks can enrich prompts and control tools. | Genuine Copilot worker via normal authenticated SDK session; can submit selected guidance as a subsequent prompt. Not proven transparent response replacement. | Preferred for genuine harness comparison and telemetry; use as a separate task/step orchestration path. |
| CLI MCP tool / hook integration | Supported extension points expose tools and lifecycle events; SDK hook can inspect/transform prompts and control tool calls. | Can return judged recommendations at explicit checkpoints. Does not necessarily intercept every model call or substitute generated assistant response. | Fallback if response-level integration is unsupported. |
| Corporate HTTP proxy | Official HTTP proxy support documented for certain Copilot surfaces. CLI-specific transport capability and application-level response alteration not established here. | A network route alone cannot provide safe semantic response substitution. | Do not use as primary solution; no TLS downgrade or undocumented endpoints. |

## Proposed spike A: CLI round-trip contract
Use an authorized synthetic local test repository and team-approved CLI custom endpoint. Start with a deterministic fake provider, not actual enterprise requests. Establish the exact supported wire contract with the installed client/version. Demonstrate streaming text response, a synthetic allowlisted tool call, tool result continuity, second model step, cancellation, malformed response, and fallback. Prove an accepted response is acted on by Copilot itself. Capture only sanitized fixtures and event metadata. No secret logging, cross-provider forwarding or real repository data.

Official CLI settings include COPILOT_PROVIDER_BASE_URL, COPILOT_PROVIDER_TYPE and COPILOT_MODEL. API credentials are managed through the approved provider setup; tests must not expose them. SDK supports OpenAI-compatible provider configuration and documented responses/completions wire API options. Determine actual CLI contract experimentally rather than assume SDK options apply unchanged.

## Proposed spike B: genuine harness comparison
Run an authenticated native Copilot SDK session as Worker A and an isolated Codex SDK/CLI session as Worker B from equivalent read-only initial snapshots. Normalize proposals, have independent Claude Code Judge evaluate, and pass selected instructions to the authoritative Copilot CLI session at a safe checkpoint. Test whether a supported hook can enforce execution gating without contaminating baseline runs. The orchestration must not recursively invoke its own endpoint. Only Copilot applies accepted changes in its authoritative workspace. Document whether this yields step-level or task-level guidance; do not claim transparent replacement unless proven.

A potential hybrid uses a CLI custom provider for the authoritative execution loop and separate native Copilot/Codex sessions as candidate workers. This involves extra model calls and potentially non-equivalent configurations; measure all costs and label the experimental arm accurately.

## Traceability opportunity
SDK events expose assistant responses, tool starts/completions, per-call usage when present, idle and errors. Correlate with existing task/run/step/decision/application/outcome IDs. Subscribe before sending; ephemeral usage events may be lost if collected only after the run. Do not retain internal reasoning content. Record selected response, delivered response, applied diff, test outcomes and unavailable values independently.

## Acceptance and gates
1. Confirm approved GitHub Copilot CLI configuration, native SDK authentication and supported custom endpoint in the actual lab.
2. Demonstrate a benign two-step tool round trip with fake responses and CLI-controlled edits in a synthetic repository; no unexpected execution or leakage.
3. Demonstrate genuine native Copilot and isolated Codex candidates with comparable scope, then a Judge verdict and a supported Copilot continuation.
4. Correlate events, account for all attempted runs, prove cancellation/failure behavior and independently run acceptance tests.
5. Establish whether transparent replacement of original hosted Copilot responses is supported. If not, report explicitly and request agreement to the task/step-level alternative before modifying the architecture baseline.
6. Verify Claude Code model identifier and Medium Effort availability in the actual approved account before choosing Judge configuration; availability has not been verified.

## Sources (official documentation consulted 2026-12-18)
- GitHub Copilot CLI overview and custom providers: https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-cli
- GitHub BYOK concepts and policy limits: https://docs.github.com/en/copilot/concepts/models/bring-your-own-key
- GitHub SDK BYOK: https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/byok
- GitHub SDK agent loop: https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/agent-loop
- GitHub SDK hooks: https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/hooks
- GitHub SDK streaming events: https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/streaming-events
- GitHub SDK MCP: https://docs.github.com/en/copilot/how-tos/copilot-sdk/features/mcp
- GitHub network settings: https://docs.github.com/en/copilot/concepts/security-governance-and-network-settings/network-settings
- OpenAI Codex harness integration surfaces: https://developers.openai.com/blog/codex-as-a-platform
- Claude Code configuration: https://code.claude.com/docs/en/settings

Related backlog: LAB-02 (feasibility), LAB-05 (gateway), LAB-06–09 (adapters), LAB-12 (delivery/application). No actual CLI requests were executed; recommendations are engineering inferences from the documented interfaces, not proof of interoperability.
