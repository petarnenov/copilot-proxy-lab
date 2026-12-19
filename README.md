# Copilot Proxy Lab

Can an independent judge improve coding outcomes by comparing native Copilot and Codex proposals before execution?

**Status** Experimental. Native response replacement remains unverified. Only Copilot CLI may execute approved actions in the target workspace.

## Start here

1. Read the [project blueprint](docs/blueprint.md), particularly section 7 for the current decisions.
2. Review [CLI integration feasibility](docs/cli-feasibility.md) and [lab boundaries](docs/lab-scope.md).
3. Follow [LAB-01](https://github.com/petarnenov/copilot-proxy-lab/issues/1) and [the backlog](https://github.com/petarnenov/copilot-proxy-lab/issues).

## Acceptance gate

Both the simulated and live stages must demonstrate Copilot selection, Codex selection and rejection of both proposals. Record the observed actions independently. Stop on any mismatch. A synthetic pass alone cannot establish native CLI compatibility.

Keep credentials, proprietary code, real traces and personal data out of this public repository.
