import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getBenchmarkTask } from './benchmark-corpus.ts'

const [id, mode, comparisonTo, extra] = process.argv.slice(2)
const codexOnly = mode === '--codex-sol' && /^paired-[a-z\d-]+$/i.test(comparisonTo ?? '')
if (!id || extra || (mode !== undefined && !codexOnly)) {
  throw Error('Usage: run-paired-benchmark.ts <task-id> [--codex-sol <baseline-archive>]')
}
const codexModel = codexOnly ? 'gpt-6.2-sol' : 'gpt-6-luna'
const task = getBenchmarkTask(id)
const local = (file: string) => fileURLToPath(new URL(file, import.meta.url))
const prepared = spawnSync(process.execPath, [local('./prepare-paired-benchmark.ts'), id], { encoding: 'utf8' })
if (prepared.status !== 0) throw Error('Could not prepare benchmark fixtures')
const { workspaces, commit } = JSON.parse(prepared.stdout) as {
  workspaces: { copilot: string; codex: string }
  commit: string
}
const prompt = readFileSync(join(workspaces.copilot, 'TASK.md'), 'utf8')
if (prompt !== readFileSync(join(workspaces.codex, 'TASK.md'), 'utf8')) throw Error('Task prompts differ')

const traces = local('../traces/')
if (codexOnly) {
  const baseline = JSON.parse(readFileSync(join(traces, comparisonTo, 'run.json'), 'utf8'))
  if (baseline.task !== id || baseline.commit !== commit || !baseline.copilot || baseline.comparisonTo) {
    throw Error('Baseline archive does not match the prepared task and starting commit')
  }
}
mkdirSync(traces, { recursive: true, mode: 0o700 })
const archive = mkdtempSync(join(traces, `paired-${id}-`))
const save = (file: string, value: unknown) =>
  writeFileSync(join(archive, file), JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const timeout = 180_000
save('run.json', { task: id, startedAt: new Date().toISOString(), commit, timeout,
  ...(codexOnly ? { comparisonTo } : { copilot: { model: 'auto', creditCap: 30 } }),
  codex: { model: codexModel, effort: 'medium' } })
console.log(JSON.stringify({ task: id, archive, commit }))

const copilotEnvironment = [
  '-u', 'COPILOT_OFFLINE', '-u', 'COPILOT_PROVIDER_BASE_URL', '-u', 'COPILOT_PROVIDER_MODEL_ID',
  '-u', 'COPILOT_PROVIDER_WIRE_MODEL', '-u', 'COPILOT_MODEL', '-u', 'COPILOT_PROVIDERS_CONFIG',
  '-u', 'COPILOT_ALLOW_ALL', '-u', 'COPILOT_ASSISTED_APPROVAL',
  'COPILOT_GH_HOST=github.com', 'COPILOT_AUTO_UPDATE=false', 'USE_TGREP=false',
  'COPILOT_DISABLE_LOGIN_SHELL_ENV=true', 'COPILOT_MCP_TOOL_CACHE=false',
  'OTEL_SDK_DISABLED=true', 'copilot',
]
function configured(kind: string) {
  const result = spawnSync('env', [...copilotEnvironment, kind, 'list', '--json'],
    { cwd: workspaces.copilot, encoding: 'utf8', timeout: 10_000 })
  if (result.status !== 0) throw Error('Copilot local configuration preflight failed')
  return JSON.parse(result.stdout)
}

const usageFile = join(dirname(workspaces.copilot), 'copilot-usage.json')
const editPath = task.testTask ? task.visible : task.source

function copilotRun() {
  const servers = Object.keys(configured('mcp').mcpServers)
  const plugins = configured('plugin') as { name: string; marketplace: string }[]
  const settings = join(workspaces.copilot, '.github/copilot/settings.json')
  mkdirSync(dirname(settings), { recursive: true })
  writeFileSync(settings, JSON.stringify({
    disableAllHooks: true, disabledMcpServers: servers,
    enabledPlugins: Object.fromEntries(plugins.map(({ name, marketplace }) => [name + '@' + marketplace, false])),
    extensions: { mode: 'disabled' },
  }))
  mkdirSync(join(workspaces.copilot, '.git/info'), { recursive: true })
  writeFileSync(join(workspaces.copilot, '.git/info/exclude'), '/.github/copilot/settings.json\n')

  return { arm: 'copilot', cwd: workspaces.copilot, input: undefined, args: [
    ...copilotEnvironment, '-p', prompt, '--model', 'auto', '--mode', 'interactive',
    '--trust-folder', '--max-ai-credits', '30',
    '--available-tools=view,edit,apply_patch,grep,glob',
    `--allow-tool=write(${editPath})`, '--deny-tool=shell,memory,url',
    '--disable-builtin-mcps', ...servers.map(name => '--disable-mcp-server=' + name),
    '--no-ask-user', '--no-custom-instructions', '--no-auto-update', '--no-experimental',
    '--no-bash-env', '--log-level', 'none', '--sync-session=off', '--disallow-temp-dir',
    '--disable-client-telemetry', '--no-color', '--stream', 'on', '--output-format', 'json',
    '--usage-output-file', usageFile,
  ] }
}

const runs = [
  ...(codexOnly ? [] : [copilotRun()]),
  { arm: 'codex', cwd: workspaces.codex, input: prompt, args: [
    'OTEL_SDK_DISABLED=true', 'codex', '--ask-for-approval', 'never', 'exec', '--model', codexModel,
    '-c', 'model_reasoning_effort="medium"', '--no-subagents', '--disable', 'multi_agent',
    '--disable', 'multi_agent_v2', '--disable', 'hooks', '--ephemeral', '--ignore-user-config',
    '--sandbox', 'workspace-write', '-c', 'sandbox_workspace_write.network_access=false',
    '-c', 'sandbox_workspace_write.exclude_tmpdir_env_var=true',
    '-c', 'sandbox_workspace_write.exclude_slash_tmp=true',
    '-c', 'web_search="disabled"', '--json', '-',
  ] },
]

for (const { arm, cwd, input, args } of runs) {
  console.log(JSON.stringify({ arm, state: 'started' }))
  const start = performance.now()
  const run = spawnSync('env', args, { cwd, input, encoding: 'utf8', timeout,
    killSignal: 'SIGKILL', maxBuffer: 8 * 1024 * 1024 })
  const durationMs = Math.round(performance.now() - start)
  const events = (run.stdout ?? '').split('\n').flatMap(line => {
    try { return [JSON.parse(line)] } catch { return [] }
  })
  const errors = events.filter(event => /error|failed/.test(event.type ?? ''))
  const errorText = (run.stderr ?? '') + errors.map(event => JSON.stringify(event)).join('\n')
  let blocked
  if ((run.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') blocked = 'timeout'
  else if (/model.{0,100}(not (?:available|supported|recognized|found)|unavailable|invalid)|(?:unknown|unsupported|invalid) model/is.test(errorText)) blocked = 'model unavailable'
  else if (run.status !== 0 || errors.length) blocked = 'CLI error'

  let usage: Record<string, unknown> = {}
  let reportedModel: string | undefined
  if (arm === 'copilot') {
    try {
      const report = JSON.parse(readFileSync(usageFile, 'utf8'))
      usage = Object.fromEntries(Object.entries(report).filter(([key, value]) =>
        ['totalPremiumRequestCost', 'totalUserRequests', 'totalNanoAiu',
          'lastCallInputTokens', 'lastCallOutputTokens'].includes(key) && typeof value === 'number'))
      if (typeof report.currentModel === 'string' && /^[a-z\d][a-z\d.-]{0,80}$/i.test(report.currentModel)) {
        reportedModel = report.currentModel
      }
    } catch { /* Usage is optional. */ }
  } else {
    const report = events.find(event => event.type === 'turn.completed')?.usage ?? {}
    usage = Object.fromEntries(Object.entries(report).filter(([key, value]) =>
      /^[a-z_]+_tokens$/.test(key) && typeof value === 'number'))
  }
  const diff = spawnSync('git', ['diff', '--no-ext-diff', 'HEAD', '--', editPath], { cwd, encoding: 'utf8' })
  if (diff.status === 0 && diff.stdout) {
    writeFileSync(join(archive, `${arm}.patch`), diff.stdout, { flag: 'wx', mode: 0o600 })
  }
  const check = blocked ? undefined : spawnSync(process.execPath,
    [local('./evaluate-paired-benchmark.ts'), cwd, commit, id], { encoding: 'utf8' })
  const checks = (check?.stdout ?? '').split('\n').filter(line =>
    /^ℹ (?:tests|pass|fail) \d+$|^\d+\/\d+ (?:acceptance cases passed|mutations detected)$/.test(line))
  const result = { arm, exit: run.status, durationMs, reportedModel, usage, blocked,
    accepted: check ? check.status === 0 : undefined, checks }
  save(`${arm}.json`, result)
  console.log(JSON.stringify(result))
  if (blocked) {
    process.exitCode = 1
    break
  }
}
