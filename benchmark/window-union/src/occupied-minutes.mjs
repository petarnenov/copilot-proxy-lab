export function occupiedMinutes(windows) {
  return windows.reduce((total, [start, end]) => total + end - start, 0)
}
