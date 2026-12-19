import { fileURLToPath } from 'node:url'

export const benchmarkRoot = fileURLToPath(new URL('../benchmark/', import.meta.url))

type Mutation = readonly [description: string, original: string, replacement: string]
type Task = {
  fixture: string
  module: string
  acceptanceCases: number
  testGoal: string
  mutations: readonly Mutation[]
}

const fixtures: readonly Task[] = [
  {
    fixture: 'window-union',
    module: 'occupied-minutes',
    acceptanceCases: 7,
    testGoal: 'Return the total number of minutes covered by the union. Cover unordered overlaps, containment, adjacency, empty input, and small intervals near Number.MAX_SAFE_INTEGER.',
    mutations: [
      ['double-counts overlap', 'return start === undefined ? 0 : total + (end - start)',
        'return windows.reduce((sum, [left, right]) => sum + (right - left), 0)'],
      ['skips sorting', '[...windows].sort(([left], [right]) => left - right)', '[...windows]'],
      ['loses precision summing disjoint windows', 'total + (end - start)', 'total + end - start'],
    ],
  },
  {
    fixture: 'free-slot',
    module: 'first-free-slot',
    acceptanceCases: 7,
    testGoal: 'Cover exact fits, unordered overlaps, clipped bookings, empty bookings and cases with no available slot.',
    mutations: [
      ['rejects exact-fit gaps', 'candidate + duration <= Math.min(start, to)', 'candidate + duration < Math.min(start, to)'],
      ['treats an empty booking as occupied', 'start === end || end <= candidate', 'end <= candidate'],
      ['returns an out-of-range slot when no bookings block it', 'return candidate + duration <= to ? candidate : null', 'return candidate'],
    ],
  },
  {
    fixture: 'dependency-scheduler',
    module: 'schedule',
    acceptanceCases: 10,
    testGoal: 'Cover dependency joins, priority and ID ordering, resource contention with backfill, releases, and invalid cycles or requests.',
    mutations: [
      ['starts jobs before dependencies finish',
        'job.release <= time && job.after.every(id => finished.has(id))', 'job.release <= time'],
      ['breaks priority ties in reverse ID order', 'left.id < right.id ? -1 : left.id > right.id ? 1 : 0',
        'left.id < right.id ? 1 : left.id > right.id ? -1 : 0'],
      ['does not backfill when an eligible job cannot fit',
        'available[resource] < needs)) continue', 'available[resource] < needs)) break'],
      ['silently returns on a cycle', "if (next === Infinity) throw new RangeError('Dependency cycle')",
        'if (next === Infinity) return plan'],
    ],
  },
]

export function getBenchmarkTask(id: string) {
  const task = fixtures.find(({ fixture }) => id === fixture || id === fixture + '-tests')
  if (!task) throw Error('Unknown benchmark task')
  return {
    ...task,
    testTask: id.endsWith('-tests'),
    source: `src/${task.module}.mjs`,
    visible: `test/${task.module}.test.mjs`,
  }
}
