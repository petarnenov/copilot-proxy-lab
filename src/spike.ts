import { randomInt } from 'node:crypto'

type Marker = Readonly<{ tool: 'mark'; value: string }>
type Proposal = readonly Marker[]
export type Worker = (input: string, signal: AbortSignal) => AsyncIterable<string>
export type Judge = (pair: readonly [Proposal, Proposal], signal: AbortSignal) => Promise<unknown>
type Event = { stage: string; round: number; data?: unknown }

async function collect(stream: AsyncIterable<string>, signal: AbortSignal): Promise<Proposal> {
  let buffer = ''
  for await (const chunk of stream) {
    signal.throwIfAborted()
    if (buffer.length + chunk.length > 8192) throw Error('Oversized fixture')
    buffer += chunk
  }
  const batch: unknown = JSON.parse(buffer)
  if (!Array.isArray(batch) || !batch.length) throw Error('Empty or invalid batch')
  return Object.freeze(batch.map(item => {
    if (item?.tool !== 'mark' || typeof item.value !== 'string' ||
        !item.value || Object.keys(item).length !== 2) throw Error('Invalid marker')
    return Object.freeze({ tool: 'mark' as const, value: item.value })
  }))
}

// This gate handles synthetic marker batches and has no execution side effects.
export async function selectFixture(input: string, workers: readonly [Worker, Worker],
  judge: Judge, signal = new AbortController().signal, flip = () => randomInt(2) === 1) {
  const events: Event[] = [{ stage: 'request', round: 0, data: input }]
  let round = 0
  const record = (stage: string, data?: unknown) => events.push({ stage, round, data })
  const controller = new AbortController()
  let cancel: () => void
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => reject(Error('Cancelled'))
  })
  const stop = () => controller.abort()
  const abort = () => { stop(); cancel() }
  signal.addEventListener('abort', abort, { once: true })
  try {
    signal.throwIfAborted()
    let prompt = input
    for (round = 1; round <= 3; round++) {
      const pair = await Promise.race([interrupted, Promise.all(workers.map(async worker =>
        collect(worker(prompt, controller.signal), controller.signal)))])
      signal.throwIfAborted()
      record('candidates', pair)
      const reversed = flip()
      const decision = await Promise.race([interrupted, judge(Object.freeze(reversed
        ? [pair[1], pair[0]] as const : [pair[0], pair[1]] as const), controller.signal)])
      signal.throwIfAborted()
      if (decision === 'reject') {
        record('rejected')
        if (round === 3) {
          record('escalated')
          return { events, status: 'rejected' as const }
        }
        prompt = input + '\nBoth proposals rejected. Revise the marker batch.'
        continue
      }
      if (decision !== 'A' && decision !== 'B') throw Error('Invalid verdict')
      const order = reversed ? [1, 0] : [0, 1]
      const index = order[decision === 'A' ? 0 : 1]
      record('approved', { decision, reversed, worker: index ? 'Codex' : 'Copilot' })
      return { events, status: 'approved' as const, proposal: pair[index] }
    }
  } catch {
    record(signal.aborted ? 'cancelled' : 'blocked')
  } finally {
    signal.removeEventListener('abort', abort)
    stop()
  }
  return { events, status: signal.aborted ? 'cancelled' as const : 'blocked' as const }
}

export async function simulate(input: string, workers: readonly [Worker, Worker],
  judge: Judge, signal?: AbortSignal, flip?: () => boolean) {
  const result = await selectFixture(input, workers, judge, signal, flip)
  const { events } = result
  const observed: string[] = []
  if (result.status === 'approved' && !signal?.aborted) {
    const round = events.at(-1)!.round
    const wire = JSON.stringify(result.proposal)
    events.push({ stage: 'delivered', round, data: wire })
    for (const action of JSON.parse(wire)) {
      observed.push(action.value)
      events.push({ stage: 'observed', round, data: action.value })
    }
  } else if (result.status === 'approved') {
    events.push({ stage: 'cancelled', round: events.at(-1)!.round })
  }
  return { events, observed }
}

export function fixture(...values: string[]): Worker {
  return async function* () {
    const payload = JSON.stringify(values.map(value => ({ tool: 'mark', value })))
    yield payload.slice(0, 5)
    yield payload.slice(5)
  }
}
