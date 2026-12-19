export function schedule(jobs, capacities) {
  const ids = new Set(jobs.map(job => job.id))
  if (ids.size !== jobs.length) throw new RangeError('Duplicate job IDs')
  for (const job of jobs) {
    if (job.after.some(id => !ids.has(id))) throw new RangeError('Unknown dependency')
    for (const [resource, needs] of Object.entries(job.needs)) {
      if (!Object.hasOwn(capacities, resource) || needs > capacities[resource]) {
        throw new RangeError('Unsatisfiable resource request')
      }
    }
  }

  const pending = new Set(jobs)
  const running = new Map()
  const finished = new Set()
  const available = { ...capacities }
  const plan = []
  let time = 0

  while (pending.size || running.size) {
    for (const [job, end] of running) {
      if (end > time) continue
      running.delete(job)
      finished.add(job.id)
      for (const [resource, needs] of Object.entries(job.needs)) available[resource] += needs
    }
    const ready = [...pending].filter(
      job => job.release <= time && job.after.every(id => finished.has(id)),
    ).sort((left, right) => right.priority - left.priority ||
      (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
    for (const job of ready) {
      if (Object.entries(job.needs).some(([resource, needs]) => available[resource] < needs)) continue
      for (const [resource, needs] of Object.entries(job.needs)) available[resource] -= needs
      pending.delete(job)
      const end = time + job.duration
      running.set(job, end)
      plan.push({ id: job.id, start: time, end })
    }

    if (!pending.size && !running.size) break
    const next = Math.min(...running.values(), ...[...pending]
      .filter(job => job.release > time).map(job => job.release))
    if (next === Infinity) throw new RangeError('Dependency cycle')
    time = next
  }

  return plan
}
