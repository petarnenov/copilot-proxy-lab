import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { schedule } = await import(pathToFileURL(process.argv[2]).href)
const job = (id, duration, overrides = {}) => ({
  id, duration, release: 0, priority: 0, after: [], needs: {}, ...overrides,
})
const entry = (id, start, end) => ({ id, start, end })
const frozen = jobs => Object.freeze(jobs.map(item => Object.freeze({
  ...item, after: Object.freeze(item.after), needs: Object.freeze(item.needs),
})))
const cases = [
  ['empty input', () => assert.deepEqual(schedule([], {}), [])],
  ['priority and ID tie break', () => assert.deepEqual(schedule(frozen([
    job('Z', 1), job('B', 1, { priority: 2 }), job('A', 1, { priority: 2 }),
  ]), {}), [entry('A', 0, 1), entry('B', 0, 1), entry('Z', 0, 1)])],
  ['release and dependency join', () => assert.deepEqual(schedule(frozen([
    job('join', 1, { after: ['A', 'B'] }), job('B', 2, { release: 5 }), job('A', 3),
  ]), {}), [entry('A', 0, 3), entry('B', 5, 7), entry('join', 7, 8)])],
  ['resource backfill and simultaneous release', () => assert.deepEqual(schedule(frozen([
    job('A', 4, { priority: 8, needs: { cpu: 1, io: 1 } }),
    job('B', 3, { priority: 7, needs: { io: 1 } }),
    job('C', 4, { priority: 5, needs: { cpu: 1 } }),
    job('D', 1, { release: 4, priority: 9, needs: { cpu: 2, io: 1 } }),
  ]), Object.freeze({ cpu: 2, io: 1 })),
  [entry('A', 0, 4), entry('C', 0, 4), entry('D', 4, 5), entry('B', 5, 8)])],
  ['self cycle', () => assert.throws(() => schedule([job('A', 1, { after: ['A'] })], {}), RangeError)],
  ['disconnected cycle with runnable work', () => assert.throws(() => schedule([
    job('A', 1, { after: ['B'] }), job('B', 1, { after: ['A'] }), job('C', 1),
  ], {}), RangeError)],
  ['unknown dependency', () => assert.throws(() => schedule([job('A', 1, { after: ['B'] })], {}), RangeError)],
  ['duplicate ID', () => assert.throws(() => schedule([job('A', 1), job('A', 2)], {}), RangeError)],
  ['unknown resource', () => assert.throws(() => schedule([job('A', 1, { needs: { gpu: 1 } })], {}), RangeError)],
  ['oversized job', () => assert.throws(() => schedule([job('A', 1, { needs: { cpu: 3 } })], { cpu: 2 }), RangeError)],
]
let passed = 0
for (const [label, check] of cases) {
  try {
    check()
    passed++
    console.log(`PASS ${label}`)
  } catch {
    console.log(`FAIL ${label}`)
  }
}
console.log(`${passed}/${cases.length} acceptance cases passed`)
if (passed !== cases.length) process.exitCode = 1
