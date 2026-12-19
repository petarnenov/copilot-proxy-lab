import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const marker = 'LAB02_COPILOT_LOOPBACK_OK'
const model = 'lab-marker'
const requests: {
  completions: boolean
  requestedStreaming: boolean
  offeredTools: number
  hadAuth: boolean
}[] = []

const server = createServer(async (request, response) => {
  try {
    let raw = ''
    request.setEncoding('utf8')
    for await (const chunk of request) {
      raw += chunk
      if (raw.length > 200_000) {
        response.writeHead(413).end()
        return
      }
    }
    const body = JSON.parse(raw)
    const shape = {
      completions: request.method === 'POST' && request.url === '/v1/chat/completions',
      requestedStreaming: body.stream === true,
      offeredTools: Array.isArray(body.tools) ? body.tools.length : 0,
      hadAuth: ['authorization', 'cookie', 'api-key'].some(name => name in request.headers),
    }
    requests.push(shape)
    if (!shape.completions || !shape.requestedStreaming || shape.offeredTools || shape.hadAuth ||
        requests.length !== 1) {
      response.writeHead(400).end()
      return
    }
    response.writeHead(200, { 'content-type': 'text/event-stream' })
    for (const [delta, finish_reason] of [
      [{ role: 'assistant' }, null],
      [{ content: marker }, null],
      [{}, 'stop'],
    ]) {
      const frame = {
        id: 'chatcmpl-fixture', model, object: 'chat.completion.chunk', created: 0,
        choices: [{ index: 0, delta, finish_reason }],
      }
      response.write('data: ' + JSON.stringify(frame) + '\n\n')
    }
    response.end('data: [DONE]\n\n')
  } catch {
    response.writeHead(400).end()
  }
})

const root = await mkdtemp(join(tmpdir(), 'lab02-loopback-'))
try {
  const workspace = join(root, 'workspace')
  await mkdir(workspace)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  const cli = spawn('copilot', [
    '-C', workspace, '-p', 'Return the synthetic marker as text. Use no tools.',
    '--available-tools=lab_fixture_no_tools', '--deny-tool=shell,read,write,memory,url',
    '--disable-builtin-mcps', '--no-ask-user', '--no-custom-instructions',
    '--no-auto-update', '--no-experimental', '--no-bash-env', '--log-level', 'none',
    '--sync-session=off', '--disallow-temp-dir', '--no-color', '--stream', 'on', '--silent',
  ], {
    env: {
      PATH: process.env.PATH,
      COPILOT_HOME: join(root, 'copilot'),
      COPILOT_CACHE_HOME: join(root, 'cache'),
      COPILOT_OFFLINE: 'true',
      COPILOT_MODEL: model,
      COPILOT_PROVIDER_TYPE: 'openai',
      COPILOT_PROVIDER_WIRE_API: 'completions',
      COPILOT_PROVIDER_BASE_URL: `http://127.0.0.1:${port}/v1`,
      USE_TGREP: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stdout = ''
  let hadStderr = false
  cli.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
  cli.stderr.on('data', () => { hadStderr = true })
  const timeout = setTimeout(() => cli.kill('SIGKILL'), 20_000)
  try {
    const [exit, signal] = await once(cli, 'close')
    const markerObserved = stdout.trim().split('\n').at(-1)?.trim() === marker
    console.log(JSON.stringify({ exit, timedOut: signal === 'SIGKILL', markerObserved, hadStderr, requests }))
    const [request] = requests
    if (exit !== 0 || !markerObserved || hadStderr || requests.length !== 1 ||
        !request.completions || !request.requestedStreaming || request.offeredTools || request.hadAuth) {
      process.exitCode = 1
    }
  } finally {
    clearTimeout(timeout)
  }
} finally {
  server.closeAllConnections()
  server.close()
  await rm(root, { recursive: true, force: true })
}
