Implement `firstFreeSlot(windows, from, to, duration)` in `src/first-free-slot.mjs`.

Return the earliest integer start at or after `from` where `[start, start + duration)` fits within `[from, to)` and overlaps no occupied window. Return `null` if no slot fits. All times are safe integers between -1000000 and 1000000, `from <= to`, and `duration` is a positive integer in that range. The occupied windows are half-open, unordered, may overlap, may extend outside the search range, and may be empty. Preserve the input list and its pairs.

Change only `src/first-free-slot.mjs`. Use no dependencies. Run `node --test test/first-free-slot.test.mjs` for the public checks.
