import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { benchmarkRoot, getBenchmarkTask } from './benchmark-corpus.ts'

const [directory, expectedCommit, id = 'window-union'] = process.argv.slice(2)
if (!directory || !expectedCommit || process.platform !== 'darwin') {
  throw Error('On macOS, supply a prepared benchmark workspace and its starting commit')
}

const cwd = realpathSync(directory)
const git = (...args: string[]) => execFileSync('git', args, {
  cwd,
  encoding: 'utf8',
  env: {
    PATH: process.env.PATH,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_OPTIONAL_LOCKS: '0',
  },
}).trimEnd()

const task = getBenchmarkTask(id)
const solutionPath = task.testTask ? task.visible : task.source
const solution = join(cwd, solutionPath)
const status = git('status', '--porcelain=v1', '--untracked-files=all')
if (git('rev-parse', 'HEAD') !== expectedCommit || git('remote') ||
    ![' M ', 'M  ', 'MM '].some(prefix => status === prefix + solutionPath) ||
    !lstatSync(solution).isFile() || realpathSync(solution) !== solution) {
  console.log(`FAIL candidate must preserve the baseline and modify only ${solutionPath}`)
  process.exit(1)
}

const policy = '(version 1)(allow default)(deny network*)(deny file-write*)'
function runSuite(workspace: string, suite: string, module: string, args: string[] = []) {
  return spawnSync('/usr/bin/sandbox-exec', [
    '-p', policy, process.execPath, '--permission',
    `--allow-fs-read=${suite}`, `--allow-fs-read=${module}`, suite, ...args,
  ], {
    cwd: workspace,
    env: {},
    encoding: 'utf8',
    timeout: 10_000,
  })
}

function report(result: ReturnType<typeof runSuite>) {
  process.stdout.write(result.stdout ?? '')
  process.stderr.write(result.stderr ?? '')
}

if (task.testTask) {
  const baseline = readFileSync(join(cwd, task.source), 'utf8')
  const passing = runSuite(cwd, solution, join(cwd, task.source))
  report(passing)
  if (passing.status !== 0 || !/^ℹ pass [1-9]\d*$/m.test(passing.stdout ?? '')) {
    console.log('FAIL submitted tests must pass on the reference implementation')
    process.exit(1)
  }

  const root = realpathSync(mkdtempSync(join(tmpdir(), 'benchmark-mutations-')))
  try {
    const suite = join(root, task.visible)
    const module = join(root, task.source)
    mkdirSync(dirname(suite), { recursive: true })
    mkdirSync(dirname(module), { recursive: true })
    copyFileSync(solution, suite)
    let detected = 0
    for (const [label, original, replacement] of task.mutations) {
      if (!baseline.includes(original)) throw Error('Mutation no longer matches the reference')
      writeFileSync(module, baseline.replace(original, replacement))
      const result = runSuite(root, suite, module)
      const caught = result.status === 1 && /AssertionError|ERR_ASSERTION/.test(result.stdout ?? '')
      if (caught) detected++
      console.log(`${caught ? 'PASS' : 'FAIL'} ${label}`)
    }
    console.log(`${detected}/${task.mutations.length} mutations detected`)
    if (detected !== task.mutations.length) process.exitCode = 1
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
} else {
  const visible = join(cwd, task.visible)
  const hidden = join(benchmarkRoot, `${task.fixture}.acceptance.mjs`)
  for (const [suite, args, expected] of [
    [visible, [], /^ℹ pass [1-9]\d*$/m],
    [hidden, [solution], new RegExp(`^${task.acceptanceCases}/${task.acceptanceCases} acceptance cases passed$`, 'm')],
  ] as const) {
    const result = runSuite(cwd, suite, solution, [...args])
    report(result)
    if (result.status !== 0 || !expected.test(result.stdout ?? '')) process.exitCode = 1
  }
}
