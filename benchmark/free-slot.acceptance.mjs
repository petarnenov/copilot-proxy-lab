import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { firstFreeSlot } = await import(pathToFileURL(process.argv[2]).href)
const cases = [
  ['empty schedule', [], 2, 8, 3, 2],
  ['exact fit', [[0, 3], [6, 9]], 0, 9, 3, 3],
  ['unsorted overlaps', [[5, 8], [0, 4], [3, 6]], 0, 11, 3, 8],
  ['clipped windows', [[-5, 2], [6, 15]], 0, 10, 4, 2],
  ['empty window is ignored', [[3, 3]], 0, 8, 8, 0],
  ['no room after bookings', [[-3, 5]], 0, 6, 2, null],
  ['duration larger than search range', [], 0, 3, 4, null],
]
let passed = 0
for (const [label, windows, from, to, duration, expected] of cases) {
  try {
    assert.equal(firstFreeSlot(Object.freeze(windows.map(Object.freeze)), from, to, duration), expected)
    passed++
    console.log(`PASS ${label}`)
  } catch {
    console.log(`FAIL ${label}`)
  }
}
console.log(`${passed}/${cases.length} acceptance cases passed`)
if (passed !== cases.length) process.exitCode = 1
