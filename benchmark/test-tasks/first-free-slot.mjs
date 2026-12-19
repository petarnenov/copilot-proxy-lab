export function firstFreeSlot(windows, from, to, duration) {
  let candidate = from
  const sorted = [...windows].sort(([left], [right]) => left - right)

  for (const [start, end] of sorted) {
    if (start === end || end <= candidate) continue
    if (candidate + duration <= Math.min(start, to)) return candidate
    candidate = Math.max(candidate, end)
    if (candidate + duration > to) return null
  }

  return candidate + duration <= to ? candidate : null
}
