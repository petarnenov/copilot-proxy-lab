import assert from 'node:assert/strict'
import test from 'node:test'
import { firstFreeSlot } from '../src/first-free-slot.mjs'

test('finds an exact-fit gap', () => {
  assert.equal(firstFreeSlot([[0, 3], [6, 9]], 0, 9, 3), 3)
})
