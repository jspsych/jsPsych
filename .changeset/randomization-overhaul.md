---
"jspsych": minor
---

Overhaul `jsPsych.randomization`. **Seeded experiments that use `shuffleNoRepeats()` or `randomID()` will get different values than before for the same seed, and invalid arguments that used to produce wrong results now throw an error.**

- `shuffleNoRepeats()` no longer freezes the browser when an order without repeats is hard to find, which happened even for common designs, e.g., nearly always for two items that are repeated 10 times. All valid orders are now equally likely (approximately so if `equalityTest` isn't transitive, such as "same color or same word"). It throws if there is no valid order. For tests that aren't transitive, the new optional `max_attempts` parameter sets how many times it searches for one before giving up.
- `sampleWithReplacement()` (and `with-replacement` timeline sampling) throws if a weight is missing, negative, or not a number, if all weights are 0, or if the number of weights is wrong. Before, a missing weight silently made every draw the first item. It also can't return `undefined` through rounding errors anymore.
- `sampleWithoutReplacement()` throws if `size` is missing or larger than the array, and all sampling methods require sizes to be non-negative integers. This also applies to the timeline `sample` parameter, where a missing `size` silently skipped all trials.
- `repeat()` keeps items that are arrays, dates, DOM elements, etc. instead of turning them into plain objects. It throws if the number of `repetitions` doesn't match the number of items, where it used to return an empty array in some cases. With `unpack`, values of the same item stay at the same index if some items lack a property.
- `factorial()` throws if a factor has no levels or they aren't an array, `randomInt()` throws if a boundary isn't an integer, and the methods that sample from distributions throw if a parameter isn't valid.
- `sampleExponential()` and `sampleExGaussian()` can't return `Infinity` anymore, and `sampleBernoulli(0)` never returns 1. `sampleExGaussian()` with `positive` throws instead of freezing the browser if positive values are next to impossible.
- `randomID()` uses all letters, including the missing "i".
- `setSeed(null)` generates a random seed instead of using the same one for everybody.
- `randomWords()` throws if the number of words is missing, doesn't modify the options anymore, and the misspelled `separator` option is fixed in its type.
- Timelines with `alternate-groups` sampling ignore `randomize_order`, which undid the alternation, and log a warning if the groups have different lengths, in which case some trials are left out. The progress bar now accounts for these trials.
- Timelines throw a clear error if sampling selects a set of timeline variables that doesn't exist.
