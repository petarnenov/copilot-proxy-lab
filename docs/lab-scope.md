# Lab boundaries

## Offline stage

Use Node.js 24 and deterministic synthetic fixtures in an isolated checkout. No provider calls, credentials, actual shell execution, external workspaces or production data. Record only synthetic events in memory. The simulated executor may record a marker only.

## Live stage (pending)

Document approval for the test machine, disposable repository, provider accounts, endpoints, allowed tools and budget before connection. Use supported authentication outside the repository. Never log secrets, authorization headers, cookies, personal data or proprietary content. Do not publish raw sessions. Keep replay data local and sanitized.

Fail closed on unavailable judging or unresolved execution state. If native pre-execution selection is unsupported, report LAB-02 as failed and pause for a design decision.
