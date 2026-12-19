import { randomInt } from 'node:crypto'

type Marker = Readonly<{ tool: 'mark'; value: string }>
type Proposal = readonly Marker[]
type Worker = (input: string, signal: AbortSignal) => AsyncIterable<string>
type Judge = (pair: readonly [Proposal, Proposal], signal: AbortSignal) => Promise<unknown>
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

// Synthetic only. No shell, filesystem, provider or native CLI integration.
export async function simulate(input: string, workers: readonly [Worker, Worker],
  judge: Judge, signal = new AbortController().signal, flip = () => randomInt(2) === 1) {
  const events: Event[] = [{ stage: 'request', round: 0, data: input }]
  const observed: string[] = []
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
      const pair = await Promise.race([interrupted, Promise.all(workers.map(w =>
        collect(w(prompt, controller.signal), controller.signal)))])
      signal.throwIfAborted()
      record('candidates', pair)
      const reversed = flip()
      const decision = await Promise.race([interrupted, judge(Object.freeze(reversed
        ? [pair[1], pair[0]] as const : [pair[0], pair[1]] as const), controller.signal)])
      signal.throwIfAborted()
      if (decision === 'reject') {
        record('rejected')
        if (round === 3) { record('escalated'); break }
        prompt = input + '\nBoth proposals rejected. Revise the marker batch.'
        continue
      }
      if (decision !== 'A' && decision !== 'B') throw Error('Invalid verdict')
      const order = reversed ? [1, 0] : [0, 1]
      const index = order[decision === 'A' ? 0 : 1]
      record('approved', { decision, reversed, worker: index ? 'Codex' : 'Copilot' })
      const wire = JSON.stringify(pair[index])
      record('delivered', wire)
      // Decode the delivered payload at the fake executor boundary.
      for (const action of JSON.parse(wire)) {
        observed.push(action.value)
        record('observed', action.value)
      }
      break
    }
  } catch {
    record(signal.aborted ? 'cancelled' : 'blocked')
  } finally {
    signal.removeEventListener('abort', abort)
    stop()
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
