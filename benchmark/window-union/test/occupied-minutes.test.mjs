import assert from 'node:assert/strict'
import test from 'node:test'
import { occupiedMinutes } from '../src/occupied-minutes.mjs'

test('empty input and disjoint windows', () => {
  assert.equal(occupiedMinutes([]), 0)
  assert.equal(occupiedMinutes([[0, 3], [6, 9]]), 6)
})

test('overlapping windows count shared minutes once', () => {
  assert.equal(occupiedMinutes([[1, 5], [3, 8]]), 7)
})
