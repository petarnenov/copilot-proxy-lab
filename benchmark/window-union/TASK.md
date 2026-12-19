Fix the regression in `src/occupied-minutes.mjs`. Its exported function `occupiedMinutes(windows)` must return the total number of minutes covered by the union of the input windows.

Each window is a pair of finite integers `[start, end]` with `start <= end`, representing the half-open interval `[start, end)`. Windows can be unsorted, overlap, contain one another, or touch. Empty windows contribute zero minutes. An empty list returns zero. Preserve the input array and its pairs.

Change only `src/occupied-minutes.mjs`. Use the existing JavaScript module and no dependencies. The visible tests can be run with `node --test test/occupied-minutes.test.mjs`.
