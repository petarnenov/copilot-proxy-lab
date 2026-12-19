export function occupiedMinutes(windows) {
  const sorted = [...windows].sort(([left], [right]) => left - right)
  let start
  let end
  let total = 0

  for (const [nextStart, nextEnd] of sorted) {
    if (start === undefined || nextStart > end) {
      if (start !== undefined) total += end - start
      start = nextStart
      end = nextEnd
    } else {
      end = Math.max(end, nextEnd)
    }
  }
  return start === undefined ? 0 : total + (end - start)
}
