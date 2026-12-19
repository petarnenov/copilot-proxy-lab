import assert from 'node:assert/strict'
import test from 'node:test'
import { createFixtureGateway, fixtureRequest } from '../src/fixture-gateway.ts'
import { fixture, type Judge, type Worker } from '../src/spike.ts'

const workers = [fixture('copilot-one', 'copilot-two'), fixture('codex-one')] as const

// Independent fixture client. It only acts on complete wire frames and records markers in memory.
async function observe(response: Response, markers: string[]) {
  if (!response.ok) return []
  assert.equal(response.headers.get('content-type'), 'text/event-stream')
  const calls: { id: string; type: string; function: { name: string; arguments: string } }[] = []
  let final = false
  let done = false
  for (const frame of (await response.text()).trimEnd().split('\n\n')) {
    assert.ok(frame.startsWith('data: '))
    assert.equal(done, false)
    if (frame === 'data: [DONE]') {
      assert.equal(final, true)
      done = true
      continue
    }
    assert.equal(final, false)
    const [choice] = JSON.parse(frame.slice(6)).choices
    assert.equal(choice.index, 0)
    for (const { index, id, type, function: fn } of choice.delta.tool_calls ?? []) {
      if (id) {
        assert.equal(index, calls.length)
        assert.equal(type, 'function')
        assert.equal(fn.name, 'mark')
        calls.push({ id, type, function: { name: fn.name, arguments: '' } })
      }
      calls[index].function.arguments += fn.arguments
    }
    if (choice.finish_reason !== null) {
      assert.equal(choice.finish_reason, 'tool_calls')
      final = true
    }
  }
  assert.ok(final && done && calls.length)
  assert.equal(new Set(calls.map(call => call.id)).size, calls.length)
  const results = calls.map(call => {
    const args = JSON.parse(call.function.arguments)
    assert.deepEqual(Object.keys(args), ['value'])
    assert.equal(typeof args.value, 'string')
    return { role: 'tool', tool_call_id: call.id, content: args.value }
  })
  markers.push(...results.map(result => result.content))
  return [{ role: 'assistant', tool_calls: calls }, ...results]
}

for (const { worker, verdict, reverse, expected } of [
  { worker: 'Copilot', verdict: 'A', reverse: false, expected: ['copilot-one', 'copilot-two'] },
  { worker: 'Codex', verdict: 'A', reverse: true, expected: ['codex-one'] },
]) {
  test(`synthetic ${worker} wins and only its wire tool calls are observed`, async () => {
    const handle = createFixtureGateway(workers, async () => verdict, () => reverse)
    const { response, events } = await handle(fixtureRequest())
    assert.equal(response.status, 200)
    assert.deepEqual(events.map(event => event.stage), ['request', 'candidates', 'approved'])
    assert.deepEqual(events.at(-1)?.data, { worker, decision: verdict, reversed: reverse })
    const markers: string[] = []
    await observe(response, markers)
    assert.deepEqual(markers, expected)
  })
}

test('three synthetic rejections produce no wire tool calls or observed actions', async () => {
  const handle = createFixtureGateway(workers, async () => 'reject')
  const { response, events } = await handle(fixtureRequest())
  assert.equal(response.status, 422)
  assert.equal(events.filter(event => event.stage === 'rejected').length, 3)
  assert.equal(events.at(-1)?.stage, 'escalated')
  assert.deepEqual(await response.clone().json(), { error: { code: 'rejected' } })
  const markers: string[] = []
  await observe(response, markers)
  assert.deepEqual(markers, [])
  assert.equal((await handle(fixtureRequest())).response.status, 409)
})

test('both workers receive the same approved calls and actual tool results on the next request', async () => {
  const inputs: string[][] = [[], []]
  const track = (index: number, marker: string): Worker => (input, signal) => {
    inputs[index].push(input)
    return fixture(marker + inputs[index].length)(input, signal)
  }
  let decisions = 0
  const handle = createFixtureGateway([track(0, 'copilot-'), track(1, 'codex-')],
    async () => ++decisions === 1 ? 'A' : 'B', () => false)
  const markers: string[] = []
  const history = await observe((await handle(fixtureRequest())).response, markers)
  const { response } = await handle(fixtureRequest(history))
  await observe(response, markers)
  assert.deepEqual(markers, ['copilot-1', 'codex-2'])
  assert.equal(decisions, 2)
  assert.deepEqual(inputs[0], inputs[1])
  assert.deepEqual(JSON.parse(inputs[1][1]).messages.slice(1), history)
  assert.ok(!inputs[1][1].includes('codex-1'))
})

test('a mismatched tool result ID blocks continuation before generation', async () => {
  let decisions = 0
  const handle = createFixtureGateway(workers, async () => { decisions++; return 'B' }, () => false)
  const history = await observe((await handle(fixtureRequest())).response, [])
  const result = history.at(-1)
  assert.equal(result?.role, 'tool')
  const altered = [...history.slice(0, -1), { ...result, tool_call_id: 'wrong-id' }]
  const { response } = await handle(fixtureRequest(altered))
  assert.equal(response.status, 400)
  assert.equal(decisions, 1)
  assert.equal((await handle(fixtureRequest(history))).response.status, 409)
})

test('no response becomes available before both streams complete and Judge approves', { timeout: 1000 }, async () => {
  const { promise: release, resolve: releaseCandidate } = Promise.withResolvers<void>()
  const { promise: generating, resolve: generationStarted } = Promise.withResolvers<void>()
  const { promise: judging, resolve: judgeStarted } = Promise.withResolvers<void>()
  const { promise: verdict, resolve: approve } = Promise.withResolvers<string>()
  const slow: Worker = async function* () {
    yield '[{"tool":"mark",'
    generationStarted()
    await release
    yield '"value":"late"}]'
  }
  let judgeCalled = false
  let responseAvailable = false
  const handle = createFixtureGateway([workers[0], slow], async () => {
    judgeCalled = true
    judgeStarted()
    return verdict
  }, () => false)
  const pending = handle(fixtureRequest()).then(result => {
    responseAvailable = true
    return result
  })
  await generating
  assert.equal(judgeCalled, false)
  assert.equal(responseAvailable, false)
  assert.equal((await handle(fixtureRequest())).response.status, 409)
  releaseCandidate()
  await judging
  assert.equal(responseAvailable, false)
  approve('B')
  const { response } = await pending
  assert.equal((await handle(fixtureRequest())).response.status, 409)
  const markers: string[] = []
  await observe(response, markers)
  assert.deepEqual(markers, ['late'])
})

test('malformed candidate, malformed verdict and unavailable Judge fail closed', async () => {
  const malformed: Worker = async function* () { yield '[{"tool":"mark",' }
  const unavailable: Judge = async () => { throw Error('fixture outage') }
  let judgedMalformed = false
  for (const handle of [
    createFixtureGateway([workers[0], malformed], async () => { judgedMalformed = true; return 'A' }),
    createFixtureGateway(workers, async () => 'unexpected'),
    createFixtureGateway(workers, unavailable),
  ]) {
    const { response, events } = await handle(fixtureRequest())
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { error: { code: 'blocked' } })
    assert.equal(events.at(-1)?.stage, 'blocked')
    assert.ok(!events.some(event => event.stage === 'approved'))
    assert.equal((await handle(fixtureRequest())).response.status, 409)
  }
  assert.equal(judgedMalformed, false)
})

test('cancellation stops delivery while a worker is still generating', { timeout: 1000 }, async () => {
  const controller = new AbortController()
  let workerSignal: AbortSignal | undefined
  let judged = false
  const slow: Worker = async function* (_, signal) {
    workerSignal = signal
    controller.abort()
    await new Promise(() => {})
  }
  const handle = createFixtureGateway([workers[0], slow], async () => { judged = true; return 'A' })
  const { response, events } = await handle(fixtureRequest([], controller.signal))
  assert.equal(response.status, 499)
  assert.deepEqual(await response.json(), { error: { code: 'cancelled' } })
  assert.equal(events.at(-1)?.stage, 'cancelled')
  assert.ok(workerSignal?.aborted)
  assert.equal(judged, false)
})

test('abort during SSE delivery closes the fixture session', async () => {
  const controller = new AbortController()
  const handle = createFixtureGateway(workers, async () => 'A', () => false)
  const { response } = await handle(fixtureRequest([], controller.signal))
  assert.equal(response.status, 200)
  const reader = response.body!.getReader()
  assert.equal((await reader.read()).done, false)
  controller.abort()
  await assert.rejects(reader.read(), /Fixture cancelled/)
  assert.equal((await handle(fixtureRequest())).response.status, 409)
})
