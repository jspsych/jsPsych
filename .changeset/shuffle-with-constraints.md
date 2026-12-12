---
"jspsych": minor
---

Add `jsPsych.randomization.shuffleWithConstraints()`, which shuffles an array while limiting how many items with the same value can follow each other (`max_run`) or how close together they can be (`min_distance`). Several constraints can be combined, and all valid orders are approximately equally likely. Timelines can use it with the new `shuffle-with-constraints` type of the `sample` parameter.
