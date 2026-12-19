import assert from 'node:assert/strict'
import test from 'node:test'
import { schedule } from '../src/schedule.mjs'

test('starts a dependent job only when its prerequisite finishes', () => {
  const jobs = [
    { id: 'B', duration: 2, release: 0, priority: 2, after: ['A'], needs: { cpu: 1 } },
    { id: 'A', duration: 3, release: 0, priority: 1, after: [], needs: { cpu: 1 } },
  ]
  assert.deepEqual(schedule(jobs, { cpu: 1 }), [
    { id: 'A', start: 0, end: 3 },
    { id: 'B', start: 3, end: 5 },
  ])
})
