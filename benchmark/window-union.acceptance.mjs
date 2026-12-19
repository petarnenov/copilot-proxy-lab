import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const solution = process.argv[2]
if (!solution) throw Error('Expected the absolute path to the candidate module')
const { occupiedMinutes } = await import(pathToFileURL(solution).href)

const cases = [
  ['overlap', [[2, 8], [5, 11]], 9],
  ['unsorted chain', [[8, 11], [1, 5], [4, 9]], 10],
  ['containment and repetition', [[3, 4], [1, 9], [1, 9]], 8],
  ['adjacency', [[0, 2], [4, 5], [2, 4]], 5],
  ['zero-length windows', [[2, 2], [7, 7]], 0],
  ['negative and disjoint', [[4, 6], [-8, -4], [-5, -2]], 8],
  ['empty input', [], 0],
]

let failures = 0
for (const [label, windows, minutes] of cases) {
  try {
    const frozen = Object.freeze(windows.map(window => Object.freeze(window)))
    assert.equal(occupiedMinutes(frozen), minutes)
    console.log(`PASS ${label}`)
  } catch {
    failures++
    console.log(`FAIL ${label}`)
  }
}
console.log(`${cases.length - failures}/${cases.length} acceptance cases passed`)
if (failures) process.exitCode = 1
