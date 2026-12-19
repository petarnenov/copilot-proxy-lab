import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { benchmarkRoot, getBenchmarkTask } from './benchmark-corpus.ts'

const id = process.argv[2] ?? 'window-union'
const task = getBenchmarkTask(id)
const fixture = join(benchmarkRoot, task.fixture)
const root = await realpath(await mkdtemp(join(tmpdir(), 'copilot-codex-benchmark-')))
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, {
  cwd,
  encoding: 'utf8',
  env: {
    PATH: process.env.PATH,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Lab Fixture',
    GIT_AUTHOR_EMAIL: 'lab@example.invalid',
    GIT_AUTHOR_DATE: '2000-01-01T00:00:00Z',
    GIT_COMMITTER_NAME: 'Lab Fixture',
    GIT_COMMITTER_EMAIL: 'lab@example.invalid',
    GIT_COMMITTER_DATE: '2000-01-01T00:00:00Z',
  },
}).trim()

const workspaces = { copilot: join(root, 'copilot'), codex: join(root, 'codex') }
const commits = []
for (const workspace of Object.values(workspaces)) {
  await cp(fixture, workspace, { recursive: true })
  if (task.testTask) {
    await cp(join(benchmarkRoot, 'test-tasks', task.module + '.mjs'), join(workspace, task.source))
    const original = await readFile(join(workspace, 'TASK.md'), 'utf8')
    const contract = original.trim().split('\n\n').slice(1, -1).join('\n\n')
    await writeFile(join(workspace, 'TASK.md'),
      `Write tests for the existing module \`${task.source}\`. ${task.testGoal}\n\n${contract}\n\n` +
      `Change only \`${task.visible}\`. Use Node's built-in test runner and assertions. Run \`node --test ${task.visible}\`.\n`)
    await writeFile(join(workspace, task.visible), '// Add tests for the supplied implementation here.\n')
  }
  git(workspace, 'init', '--quiet', '--template=', '--initial-branch=main')
  git(workspace, 'add', '--', 'TASK.md', 'src', 'test')
  git(workspace, 'commit', '--quiet', '-m', 'Synthetic window union benchmark')
  if (git(workspace, 'status', '--porcelain') || git(workspace, 'remote')) {
    throw Error('Expected a clean workspace with no remote')
  }
  commits.push(git(workspace, 'rev-parse', 'HEAD'))
}
if (commits[0] !== commits[1]) throw Error('Benchmark commits differ')

console.log(JSON.stringify({ workspaces, commit: commits[0] }))
