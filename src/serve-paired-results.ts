import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

type Settings = { model: string; effort?: string }
type Metadata = {
  task: string
  startedAt?: string
  commit: string
  copilot?: Settings
  codex: Settings
  comparisonTo?: string
}
type Result = {
  durationMs: number
  reportedModel?: string
  accepted?: boolean
  blocked?: string
  checks?: string[]
}
type ArchivedRun = {
  name: string
  meta: Metadata
  copilot?: Result
  codex?: Result
  review?: { note: string }
}

const traces = fileURLToPath(new URL('../traces/', import.meta.url))
const publishedResults = fileURLToPath(new URL('../benchmark/', import.meta.url))
const names = new Map([
  ['window-union', 'Поправка на дефект в обединяването на интервали'],
  ['window-union-tests', 'Регресионни тестове за обединяване на интервали'],
  ['free-slot', 'Намиране на свободен слот'],
  ['free-slot-tests', 'Тестове за намиране на свободен слот'],
  ['dependency-scheduler', 'Планиране на задачи със зависимости'],
  ['dependency-scheduler-tests', 'Тестове за планиране на задачи със зависимости'],
])
const armLabels = { copilot: 'Copilot CLI', codex: 'Codex CLI' }
const precisionMiss = 'Пропусната загуба на точност при сумиране на интервали.'
const failureNotes = new Map([
  ['paired-window-union-tests-IQ6pvX/copilot', precisionMiss],
  ['paired-window-union-tests-IQ6pvX/codex', precisionMiss],
  ['paired-window-union-tests-k8dehJ/codex', precisionMiss],
  ['paired-free-slot-tests-dNd0H9/copilot', 'Пропуснати са дефектите при празна резервация и резервация извън диапазона.'],
  ['paired-dependency-scheduler-tests-HWucgm/codex', 'Един тест очаква две задачи да използват едновременно целия наличен ресурс.'],
])
const date = new Intl.DateTimeFormat('bg-BG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Sofia',
})
const seconds = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 2 })

async function json<T>(directory: string, file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(join(directory, file), 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function status(result?: Result) {
  if (result?.blocked) return { style: 'neutral', label: 'Прекъснат' }
  if (result?.accepted === true) return { style: 'pass', label: 'Покрит' }
  if (result?.accepted === false) return { style: 'fail', label: 'Непокрит' }
  return { style: 'neutral', label: 'Очаква резултат' }
}

function badge(result?: Result) {
  const { style, label } = status(result)
  return `<span class="badge ${style}">${label}</span>`
}

function score(result?: Result) {
  const checks = result?.checks ?? []
  const mutations = checks.find(check => check.endsWith(' mutations detected'))
  if (mutations) return mutations.replace(' mutations detected', ' открити дефекта')
  const readCount = (pattern: RegExp) => Number(checks.map(check => check.match(pattern)?.[1]).find(Boolean) ?? 0)
  const passed = readCount(/^ℹ pass (\d+)$/)
  const failed = readCount(/^ℹ fail (\d+)$/)
  const acceptance = checks.map(check => check.match(/^(\d+)\/(\d+) acceptance cases passed$/)).find(Boolean)
  if (acceptance) return `${passed + Number(acceptance[1])}/${passed + failed + Number(acceptance[2])} проверки`
  return passed + failed ? `${passed}/${passed + failed} теста` : ''
}

function row(arm: keyof typeof armLabels, settings: Settings, archive: string, result?: Result, showArchive = false) {
  const model = [settings.model, settings.effort].filter(Boolean).join(' · ')
  const resolved = result?.reportedModel && result.reportedModel !== settings.model
    ? `<small>Избран модел: ${escape(result.reportedModel)}</small>` : ''
  const detail = score(result)
  const note = failureNotes.get(`${archive}/${arm}`)
  const duration = result ? seconds.format(result.durationMs / 1000) + ' сек.' : '—'
  return `<tr><th scope="row">${armLabels[arm]}</th><td><code>${escape(model)}</code>${resolved}${showArchive ? `<small>${escape(archive)}</small>` : ''}</td>
<td>${badge(result)}${detail ? `<small>${escape(detail)}</small>` : ''}${note ? `<small>${escape(note)}</small>` : ''}</td>
<td>${duration}</td></tr>`
}

type Attempt = { result?: Result; archive: string; note?: string }
type Comparison = { label: string; tasks: Map<string, Attempt> }

function overview(comparisons: Comparison[]) {
  const rated = comparisons.map(({ label, tasks }) => {
    const results = [...tasks.values()].map(({ result }) => status(result).style)
    return { label, passed: results.filter(style => style === 'pass').length,
      completed: results.filter(style => style !== 'neutral').length }
  })
  const complete = rated.filter(entry => entry.completed === names.size)
  const best = Math.max(...complete.map(entry => entry.passed))
  const ranking = rated.sort((left, right) => Number(right.completed === names.size) -
    Number(left.completed === names.size) || right.passed - left.passed)
  return `<section aria-labelledby="overview"><h2 id="overview">Класиране по покрити задачи</h2>
<p class="meta">По един резултат от най-новия завършен опит за задача. За класиране са нужни резултати от всичките ${names.size} задачи.</p>
<ul class="ranking">${ranking.map(({ label, passed, completed }) => `<li><strong>${label}</strong>
<b>${passed}/${names.size}</b> покрити${completed === names.size && passed === best
    ? ' <span class="badge pass">Най-добър резултат</span>' : completed < names.size
      ? ` <small>${completed}/${names.size} оценени</small>` : ''}</li>`).join('')}</ul>
<div class="scroll"><table class="matrix">
<caption>Проверки по задачи</caption>
<thead><tr><th scope="col">Задача</th>${comparisons.map(({ label }) => `<th scope="col">${label}</th>`).join('')}</tr></thead>
<tbody>${[...names].map(([task, name]) => `<tr><th scope="row">${escape(name)}</th>${comparisons.map(({ tasks }) => {
    const attempt = tasks.get(task)
    if (!attempt) return '<td><span class="badge neutral">Няма опит</span></td>'
    const detail = score(attempt.result)
    return `<td><a href="#${escape(attempt.archive)}">${badge(attempt.result)}${detail ? `<small>${escape(detail)}</small>` : ''}</a>
    ${attempt.note ? `<small>${escape(attempt.note)}</small>` : ''}</td>`
  }).join('')}</tr>`).join('')}</tbody></table></div></section>`
}

async function render() {
  const [snapshot, entries] = await Promise.all([
    json<ArchivedRun[]>(publishedResults, 'published-results.json'),
    readdir(traces, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    }),
  ])
  const byName = new Map((snapshot ?? []).map(run => [run.name, run]))
  const runs = await Promise.all(entries.filter(entry => entry.isDirectory() && entry.name.startsWith('paired-'))
    .map(async ({ name }) => {
      const directory = join(traces, name)
      const meta = await json<Metadata>(directory, 'run.json')
      if (!meta) return undefined
      const [copilot, codex, review] = await Promise.all([
        json<Result>(directory, 'copilot.json'),
        json<Result>(directory, 'codex.json'),
        json<{ note: string }>(directory, 'review.json'),
      ])
      const published = byName.get(name)
      return { name, meta, copilot: copilot ?? published?.copilot,
        codex: codex ?? published?.codex, review: review ?? published?.review }
    }))
  for (const run of runs) {
    if (run) byName.set(run.name, run)
  }
  const archived = [...byName.values()]
    .sort((left, right) => (right.meta.startedAt ?? '').localeCompare(left.meta.startedAt ?? '') ||
      left.name.localeCompare(right.name))
  const baselines = new Map(archived.filter(run => !run.meta.comparisonTo).map(run => [run.name, run]))
  const followUps = new Map<string, typeof archived>()
  const visible = archived.filter(run => {
    const baseline = baselines.get(run.meta.comparisonTo ?? '')
    if (!baseline || baseline.meta.task !== run.meta.task || baseline.meta.commit !== run.meta.commit) return true
    const attempts = followUps.get(baseline.name) ?? []
    attempts.push(run)
    followUps.set(baseline.name, attempts)
    return false
  })
  const copilotAuto: Comparison = { label: 'Copilot Auto', tasks: new Map() }
  const codexLuna: Comparison = { label: 'Codex Luna · medium', tasks: new Map() }
  const codexSol: Comparison = { label: 'Codex Sol 6.2 · medium', tasks: new Map() }
  const comparisons = [copilotAuto, codexLuna, codexSol]
  function record(comparison: Comparison, task: string, archive: string, result?: Result, note?: string) {
    const current = comparison.tasks.get(task)
    if (names.has(task) && (!current || (status(current.result).style === 'neutral' &&
      status(result).style !== 'neutral'))) comparison.tasks.set(task, { result, archive, note })
  }
  const commits = new Map(visible.filter(run => !run.meta.comparisonTo && run.meta.copilot)
    .map(run => [run.meta.task, run.meta.commit]))
  for (const { name, meta, copilot, codex } of archived) {
    if (commits.get(meta.task) !== meta.commit) continue
    if (!meta.comparisonTo) {
      if (meta.copilot?.model === 'auto') {
        record(copilotAuto, meta.task, name, copilot, failureNotes.get(`${name}/copilot`))
      }
      if (meta.codex.model === 'gpt-6-luna' && meta.codex.effort === 'medium') {
        record(codexLuna, meta.task, name, codex, failureNotes.get(`${name}/codex`))
      }
    } else if (followUps.get(meta.comparisonTo)?.some(run => run.name === name) &&
      meta.codex.model === 'gpt-6.2-sol' && meta.codex.effort === 'medium') {
      record(codexSol, meta.task, meta.comparisonTo, codex, failureNotes.get(`${name}/codex`))
    }
  }
  const cards = visible.map(({ name, meta, copilot, codex, review }) => `
<section id="${escape(name)}">
  <h2>${escape(names.get(meta.task) ?? meta.task)}</h2>
  <p class="meta">${meta.startedAt ? date.format(new Date(meta.startedAt)) + ' · ' : ''}${escape(name)}</p>
  <div class="scroll"><table>
    <thead><tr><th scope="col">Харнес</th><th scope="col">Модел</th><th scope="col">Резултат</th><th scope="col">Време</th></tr></thead>
    <tbody>${meta.copilot ? row('copilot', meta.copilot, name, copilot) : ''}${row('codex', meta.codex, name, codex)}
    ${(followUps.get(name) ?? []).map(run => row('codex', run.meta.codex, run.name, run.codex, true)).join('')}</tbody>
  </table></div>
  ${review ? `<p class="note">${escape(review.note)}</p>` : ''}
</section>`).join('')

  return `<!doctype html>
<html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Copilot и Codex · резултати от сравненията</title>
<style>
:root{color-scheme:light}body{margin:0;background:#f4f6fb;color:#162338;font:16px/1.55 system-ui,sans-serif}
main{max-width:880px;margin:5vh auto;padding:0 20px}h1{font-size:clamp(2rem,5vw,3rem);line-height:1.05;letter-spacing:-.04em}
section{padding:24px;margin:20px 0;background:#fff;border:1px solid #dce4ef;border-radius:14px}
h2{font-size:1.25rem;line-height:1.25;margin:0 0 8px}.meta,small{color:#485872}.meta{font-size:.875rem;overflow-wrap:anywhere}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:10px;border-bottom:1px solid #dce4ef;vertical-align:top}
small{display:block;margin-top:3px;font-size:.825rem}.note{margin:16px 0 0}
.ranking{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;padding:0;list-style:none}
.ranking li{padding:10px 12px;border:1px solid #dce4ef;border-radius:8px}.ranking strong{display:block}
.ranking b{font-size:1.35rem}.badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:.82rem;font-weight:650}
.pass{background:#d9f4e3;color:#144d32}.fail{background:#fce2e5;color:#8b2033}.neutral{background:#e8edf5;color:#344562}
.matrix caption{text-align:left;font-weight:650;padding:8px 0}.matrix th:first-child{min-width:170px}
.matrix a{display:block;color:inherit;text-decoration:none}.matrix a:hover,.matrix a:focus-visible{text-decoration:underline}
section:target{outline:2px solid #48699c}
@media(max-width:600px){section{padding:16px}th,td{padding:7px}}
</style>
<main><h1>Copilot и Codex</h1>
${visible.length ? overview(comparisons) + '<h2>Подробности по опити</h2>' : ''}
${cards || '<p>Все още няма архивирани опити.</p>'}
</main></html>`
}

const port = Number(process.argv[2] ?? 52317)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port')

createServer(async (request, response) => {
  if (request.url !== '/' || (request.method !== 'GET' && request.method !== 'HEAD')) {
    response.writeHead(404).end()
    return
  }
  try {
    const page = await render()
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
    }).end(request.method === 'HEAD' ? undefined : page)
  } catch {
    response.writeHead(500).end('Архивът с резултати е недостъпен.')
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
