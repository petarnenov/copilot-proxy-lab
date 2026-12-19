import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, simulate } from '../src/spike.ts'

const workers = [fixture('one', 'next'), fixture('two')] as const
for (const flip of [false, true]) {
  for (const choice of ['A', 'B']) {
    test('dispatch ' + choice + ', reversed=' + flip, async () => {
      const { observed, events } = await simulate('test', workers, async pair => {
        assert.equal(pair[0][0].value, flip ? 'two' : 'one')
        return choice
      }, undefined, () => flip)
      const first = flip ? choice === 'B' : choice === 'A'
      assert.deepEqual(observed, first ? ['one', 'next'] : ['two'])
      assert.deepEqual(events.slice(0, 4).map(e => e.stage),
        ['request', 'candidates', 'approved', 'delivered'])
    })
  }
}
test('three rejections escalate without delivery', async () => {
  const r = await simulate('test', workers, async () => 'reject')
  assert.deepEqual(r.observed, [])
  assert.equal(r.events.filter(e => e.stage === 'rejected').length, 3)
  assert.equal(r.events.at(-1)?.stage, 'escalated')
  assert.ok(!r.events.some(e => e.stage === 'delivered'))
})
test('retry delivers only the approved batch once', async () => {
  let calls = 0
  const r = await simulate('test', workers, async () => ++calls === 1 ? 'reject' : 'B',
    undefined, () => false)
  assert.deepEqual(r.observed, ['two'])
  assert.equal(calls, 2)
})
test('judge outage or malformed verdict blocks delivery', async () => {
  for (const judge of [async () => { throw Error() }, async () => 'AB']) {
    const r = await simulate('test', workers, judge)
    assert.equal(r.events.at(-1)?.stage, 'blocked')
    assert.deepEqual(r.observed, [])
  }
})
test('invalid second tool blocks entire batch before judgment', async () => {
  let called = false
  const r = await simulate('test', [workers[0], async function* () {
    yield '[{"tool":"mark","value":"ok"},{"tool":"other","value":"no"}]'
  }], async () => { called = true; return 'A' })
  assert.equal(called, false)
  assert.equal(r.events.at(-1)?.stage, 'blocked')
  assert.deepEqual(r.observed, [])
})
test('cancel during judgment discards late approval', async () => {
  const c = new AbortController()
  const r = await simulate('test', workers, async () => { c.abort(); return 'A' }, c.signal)
  assert.deepEqual(r.observed, [])
  assert.equal(r.events.at(-1)?.stage, 'cancelled')
})
test('cancellation interrupts an unresponsive judge', { timeout: 1000 }, async () => {
  const c = new AbortController()
  const r = await simulate('test', workers, async () => {
    queueMicrotask(() => c.abort())
    return new Promise(() => {})
  }, c.signal)
  assert.equal(r.events.at(-1)?.stage, 'cancelled')
  assert.deepEqual(r.observed, [])
})
