---
"@jspsych/plugin-preload": patch
---

Fix the preload trial ending before all files have loaded when the `images`, `audio`, or `video` array is nested more than one level deep (#2727).
