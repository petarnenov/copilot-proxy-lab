import { isDeepStrictEqual } from 'node:util'
import { selectFixture, type Judge, type Worker } from './spike.ts'

const model = 'lab-marker'
const prompt = 'Record the selected synthetic marker.'
const tools = [{
  type: 'function',
  function: {
    name: 'mark',
    parameters: {
      type: 'object',
      properties: { value: { type: 'string' } },
      required: ['value'],
      additionalProperties: false,
    },
  },
}]

type ToolCall = {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export function fixtureRequest(history: readonly unknown[] = [], signal?: AbortSignal) {
  return new Request('http://fixture.invalid/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model, stream: true, tools, messages: [{ role: 'user', content: prompt }, ...history],
    }),
    signal,
  })
}

function streamCalls(calls: ToolCall[], step: number, signal: AbortSignal,
  settle: (complete: boolean) => void) {
  const encoder = new TextEncoder()
  const frames: string[] = []
  const chunk = (delta: object, finish_reason: 'tool_calls' | null = null) => {
    frames.push('data: ' + JSON.stringify({
      id: 'chatcmpl-fixture-' + step, object: 'chat.completion.chunk', created: 0, model,
      choices: [{ index: 0, delta, finish_reason }],
    }) + '\n\n')
  }
  chunk({ role: 'assistant' })
  for (const [index, call] of calls.entries()) {
    const args = call.function.arguments
    chunk({ tool_calls: [{
      index, id: call.id, type: call.type,
      function: { name: call.function.name, arguments: args.slice(0, 5) },
    }] })
    chunk({ tool_calls: [{ index, function: { arguments: args.slice(5) } }] })
  }
  chunk({}, 'tool_calls')
  frames.push('data: [DONE]\n\n')
  let index = 0
  const interrupt = () => settle(false)
  signal.addEventListener('abort', interrupt, { once: true })
  const finish = (complete: boolean) => {
    signal.removeEventListener('abort', interrupt)
    settle(complete)
  }
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (signal.aborted) {
        finish(false)
        controller.error(new Error('Fixture cancelled'))
        return
      }
      controller.enqueue(encoder.encode(frames[index++]))
      if (index === frames.length) {
        controller.close()
        finish(true)
      }
    },
    cancel() { finish(false) },
  }, { highWaterMark: 0 }), { headers: { 'content-type': 'text/event-stream' } })
}

// In-process only. Each instance models at most two requests in one synthetic session.
export function createFixtureGateway(workers: readonly [Worker, Worker], judge: Judge,
  flip?: () => boolean) {
  let history: unknown[] = []
  let step = 0
  let running = false
  let delivering = false
  let stopped = false
  const refuse = (status: number, code: string) => ({
    response: Response.json({ error: { code } }, { status }),
    events: [],
  })

  return async function handle(request: Request) {
    if (new URL(request.url).pathname !== '/v1/chat/completions' || request.method !== 'POST') {
      return refuse(404, 'unsupported_route')
    }
    if (running || delivering || stopped || step === 2) return refuse(409, 'session_unavailable')
    running = true
    try {
      const expected = await fixtureRequest(history).json()
      const body = await request.json().catch(() => undefined)
      if (request.signal.aborted) {
        stopped = true
        return refuse(499, 'cancelled')
      }
      if (!isDeepStrictEqual(body, expected)) {
        stopped = true
        return refuse(400, 'invalid_fixture_request')
      }
      const result = await selectFixture(JSON.stringify(body), workers, judge, request.signal, flip)
      const { events } = result
      if (request.signal.aborted || result.status !== 'approved') {
        stopped = true
        const code = request.signal.aborted ? 'cancelled' : result.status
        const status = code === 'cancelled' ? 499 : code === 'rejected' ? 422 : 503
        return { ...refuse(status, code), events }
      }

      step++
      const calls: ToolCall[] = result.proposal.map(({ tool, value }, index) => ({
        id: `call_fixture_${step}_${index}`,
        type: 'function',
        function: { name: tool, arguments: JSON.stringify({ value }) },
      }))
      history = [
        ...history,
        { role: 'assistant', tool_calls: calls },
        ...result.proposal.map(({ value }, index) => ({
          role: 'tool', tool_call_id: calls[index].id, content: value,
        })),
      ]
      delivering = true
      const response = streamCalls(calls, step, request.signal, complete => {
        delivering = false
        if (!complete) stopped = true
      })
      return { response, events }
    } finally {
      running = false
    }
  }
}
